import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';

const n04Root = process.env.SOUL_N04_WORKDIR || process.cwd();
const n05Root = process.env.SOUL_N05_WORKDIR;
if (!existsSync(resolve(n04Root, 'node_modules/next/dist/bin/next')) ||
    !existsSync(resolve(n04Root, '.next/BUILD_ID'))) {
  throw new Error('N04 dependencies and production build are required before the live peer E2E.');
}
if (!n05Root || !existsSync(resolve(n05Root, 'node_modules/next/dist/bin/next')) ||
    !existsSync(resolve(n05Root, '.next/BUILD_ID'))) {
  throw new Error('SOUL_N05_WORKDIR must identify the built N05 production runtime.');
}

const n04Port = Number(process.env.SOUL_TEST_N04_PORT || 18504);
const n05Port = Number(process.env.SOUL_TEST_N05_PORT || 18505);
const n04Url = `http://127.0.0.1:${n04Port}`;
const n05Url = `http://127.0.0.1:${n05Port}`;
const secret = process.env.SOUL_MESH_HMAC_SECRET || randomBytes(48).toString('hex');
const token = process.env.SOUL_MESH_TOKEN || randomBytes(32).toString('hex');
const baseEnv = {
  ...process.env,
  NODE_ENV: 'production',
  AUTH_SECRET: process.env.AUTH_SECRET || randomBytes(32).toString('hex'),
  AUTH_TRUST_HOST: 'true',
  POSTGRES_URL: process.env.POSTGRES_URL || 'postgresql://soulmesh:soulmesh@127.0.0.1:5432/soulmesh',
  SOUL_MESH_HMAC_SECRET: secret,
  SOUL_MESH_TOKEN: token,
  SOUL_MESH_N04_URL: n04Url,
  SOUL_MESH_N05_URL: n05Url,
};
const children = [];
const output = new Map();

function start(name, cwd, port, env) {
  const child = spawn(process.execPath, [
    resolve(cwd, 'node_modules/next/dist/bin/next'),
    'start',
    '--hostname', '127.0.0.1',
    '--port', String(port),
  ], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(child);
  output.set(name, '');
  const collect = chunk => output.set(name, (output.get(name) + String(chunk)).slice(-20000));
  child.stdout.on('data', collect);
  child.stderr.on('data', collect);
  child.on('error', error => collect(String(error)));
  return child;
}

function assertRunning(name, child) {
  if (child.exitCode !== null || child.signalCode !== null) {
    throw new Error(name + ' exited before E2E completion.\n' + output.get(name));
  }
}

async function getJson(url, headers = {}) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(10000), cache: 'no-store' });
  const body = await response.json().catch(() => null);
  return { response, body };
}

async function waitFor(name, child, probe) {
  let last = 'no response';
  for (let i = 0; i < 80; i += 1) {
    assertRunning(name, child);
    try {
      const result = await probe();
      if (result) return;
      last = 'probe returned an unexpected response';
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
    await new Promise(resolveDelay => setTimeout(resolveDelay, 250));
  }
  throw new Error(name + ' did not become ready: ' + last + '\n' + output.get(name));
}

function runClient(name, cwd, driver) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', driver], {
      cwd,
      env: baseEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let captured = '';
    const collect = chunk => { captured = (captured + String(chunk)).slice(-20000); };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.on('error', error => rejectPromise(new Error(name + ' could not start: ' + error.message)));
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      rejectPromise(new Error(name + ' timed out.\n' + captured));
    }, 25000);
    child.on('exit', code => {
      clearTimeout(timer);
      if (code === 0) resolvePromise(captured);
      else rejectPromise(new Error(name + ' exited with ' + code + '.\n' + captured));
    });
  });
}

async function stop(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  child.kill('SIGTERM');
  await Promise.race([
    new Promise(resolveExit => child.once('exit', resolveExit)),
    new Promise(resolveDelay => setTimeout(resolveDelay, 4000)),
  ]);
  if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
}

try {
  const n05 = start('N05 real Next.js runtime', n05Root, n05Port, {
    ...baseEnv,
    PORT: String(n05Port),
    HOSTNAME: '127.0.0.1',
  });
  const n04 = start('N04 real Next.js runtime', n04Root, n04Port, {
    ...baseEnv,
    PORT: String(n04Port),
    HOSTNAME: '127.0.0.1',
  });

  await waitFor('N04', n04, async () => {
    const health = await getJson(n04Url + '/api/soul-mesh/health');
    return health.response.ok && health.body?.nucleus === 'N04'
      && health.body?.protocol === 'soul-mesh/1'
      && health.body?.contractVersion === '1.1.0'
      && health.body?.status === 'ready';
  });

  await waitFor('N05', n05, async () => {
    const health = await getJson(n05Url + '/api/soul-mesh', {
      authorization: `Bearer ${token}`,
    });
    return health.response.ok && health.body?.nucleus === 'N05'
      && health.body?.protocol === 'soul-mesh/1'
      && health.body?.contractVersion === '1.1.0'
      && health.body?.status === 'online';
  });

  const bearerOnlyMessage = {
    protocol: 'soul-mesh/1',
    contractVersion: '1.1.0',
    id: 'n04-n05-bearer-only-must-fail',
    correlationId: 'n04-n05-bearer-only-correlation',
    source: 'N04',
    target: 'N05',
    kind: 'request',
    capability: 'mesh.ping',
    payload: { probe: 'bearer-only-rejection' },
    timestamp: Date.now(),
    meta: { runtime: 'nextjs-ai-chatbots', transport: 'HTTP', encoding: 'json', version: '1.1.0' },
  };
  const bearerOnly = await fetch(n05Url + '/api/soul-mesh', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify(bearerOnlyMessage),
    signal: AbortSignal.timeout(7000),
  });
  const bearerOnlyBody = await bearerOnly.json().catch(() => null);
  if (bearerOnly.status !== 401 || bearerOnlyBody?.error !== 'INVALID_MESH_SIGNATURE') {
    throw new Error('N05_BEARER_ONLY_PRODUCTION_REQUEST_WAS_NOT_REJECTED: ' +
      bearerOnly.status + ':' + JSON.stringify(bearerOnlyBody));
  }

  const n04Driver = [
    "const peerClientModule = await import('./lib/soul-mesh/peer-client.ts');",
    "const sendTo = peerClientModule.sendTo ?? peerClientModule.default?.sendTo;",
    "if (typeof sendTo !== 'function') throw new Error('N04_PEER_CLIENT_SEND_TO_EXPORT_MISSING: ' + Object.keys(peerClientModule).join(','));",
    "const result = await sendTo('N05', 'mesh.ping', { probe: 'N04_N05_REAL_PROCESS_PAIR' }, 8000, 1);",
    "if (result.kind !== 'response' || result.source !== 'N05' || result.target !== 'N04' || result.payload?.ok !== true || result.payload?.nucleus !== 'N05') throw new Error('N04_TO_N05_CONTRACT_OR_HMAC_FAILED: ' + JSON.stringify(result));",
    "console.log('N04_TO_N05_REAL_PROCESS_E2E_PASS ' + JSON.stringify({source:result.source,target:result.target,capability:result.capability,requestAuthentication:'HMAC-SHA256',responseAuthentication:'HMAC-SHA256',payload:result.payload}));",
  ].join('\n');
  const n04Evidence = await runClient('N04 active peer client → N05 actual Next.js server', n04Root, n04Driver);
  if (!n04Evidence.includes('N04_TO_N05_REAL_PROCESS_E2E_PASS')) {
    throw new Error('N04 peer client did not produce the N04→N05 real-process pass marker.\n' + n04Evidence);
  }

  const n05Driver = [
    "const peerClientModule = await import('./lib/soul-mesh/peer-client.ts');",
    "const sendTo = peerClientModule.sendTo ?? peerClientModule.default?.sendTo;",
    "if (typeof sendTo !== 'function') throw new Error('N05_PEER_CLIENT_SEND_TO_EXPORT_MISSING: ' + Object.keys(peerClientModule).join(','));",
    "const result = await sendTo('N04', 'mesh.ping', { probe: 'N05_N04_REAL_PROCESS_PAIR' }, 8000, 1);",
    "if (result.kind !== 'response' || result.source !== 'N04' || result.target !== 'N05' || result.payload?.ok !== true || result.payload?.nucleus !== 'N04') throw new Error('N05_TO_N04_CONTRACT_OR_HMAC_FAILED: ' + JSON.stringify(result));",
    "console.log('N05_TO_N04_REAL_PROCESS_E2E_PASS ' + JSON.stringify({source:result.source,target:result.target,capability:result.capability,requestAuthentication:'HMAC-SHA256',responseAuthentication:'HMAC-SHA256',payload:result.payload}));",
  ].join('\n');
  const n05Evidence = await runClient('N05 active peer client → N04 actual Next.js server', n05Root, n05Driver);
  if (!n05Evidence.includes('N05_TO_N04_REAL_PROCESS_E2E_PASS')) {
    throw new Error('N05 peer client did not produce the N05→N04 real-process pass marker.\n' + n05Evidence);
  }

  console.log(JSON.stringify({
    system: 'SOUL',
    stage: 'N04_N05_REAL_PROCESS_PAIR_E2E',
    status: 'PASS',
    evidence: {
      independentN04Server: 'N04 actual Next.js production HTTP process',
      independentN05Server: 'N05 actual Next.js production HTTP process',
      n04ClientToN05Server: n04Evidence.trim(),
      n05ClientToN04Server: n05Evidence.trim(),
      bearerOnlyProductionRequest: 'rejected with 401 INVALID_MESH_SIGNATURE',
      requestAuthentication: 'HMAC-SHA256',
      responseAuthentication: 'HMAC-SHA256',
      secret: 'ephemeral process environment; never persisted',
    },
    checkedAt: new Date().toISOString(),
  }, null, 2));
} catch (error) {
  console.error(JSON.stringify({
    system: 'SOUL',
    stage: 'N04_N05_REAL_PROCESS_PAIR_E2E',
    status: 'FAILED',
    error: error instanceof Error ? error.message : String(error),
    serverLogs: Object.fromEntries(output),
  }, null, 2));
  process.exitCode = 1;
} finally {
  await Promise.all(children.reverse().map(stop));
}
