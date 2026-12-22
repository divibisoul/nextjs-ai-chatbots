import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createSoulMeshNonce,
  signSoulMeshRequest,
  signSoulMeshResponse,
  signCanonicalSoulMeshResponse,
  verifySoulMeshRequest,
  verifySoulMeshResponse,
} from './SoulMeshHmac';
import type { SoulMeshMessage } from './SoulMeshProtocol';

const secret = '0123456789abcdef0123456789abcdef';

function request(): SoulMeshMessage {
  return {
    protocol: 'soul-mesh/1',
    contractVersion: '1.1.0',
    id: 'request-1',
    correlationId: 'corr-1',
    source: 'N07',
    target: 'N04',
    kind: 'request',
    capability: 'mesh.describe',
    payload: { from: 'N07' },
    timestamp: Date.now(),
    meta: {
      runtime: 'n07',
      transport: 'HTTP',
      encoding: 'json',
      version: '1.1.0',
      traceId: 'corr-1',
    },
  };
}

test('N04 verifies a canonical Mesh request signed with the shared secret', () => {
  const message = request();
  const nonce = createSoulMeshNonce();
  const signature = signSoulMeshRequest(message, secret, nonce);
  assert.equal(verifySoulMeshRequest(message, secret, nonce, signature), true);
  assert.equal(verifySoulMeshRequest(message, secret, nonce, signature + '00'), false);
});

test('N04 response signature round-trips against its originating request', () => {
  const message = request();
  const payload = { nucleus: 'N04', status: 'online' };
  const signed = signSoulMeshResponse(message, payload, 'response', secret);
  assert.equal(
    verifySoulMeshResponse(message, signed.message, secret, signed.nonce, signed.hmac),
    true,
  );
  assert.notEqual(signed.message.id, message.id);
});

test('request signature changes with payload', () => {
  const first = request();
  const second = { ...first, payload: { from: 'N07', probe: 'different' } };
  const nonce = createSoulMeshNonce();
  assert.notEqual(
    signSoulMeshRequest(first, secret, nonce),
    signSoulMeshRequest(second, secret, nonce),
  );
});
test('N04 rejects HMAC keys shorter than the shared 32-byte minimum', () => {
  const message = request();
  const weak = 'short-n04-secret';
  assert.throws(
    () => signSoulMeshRequest(message, weak, createSoulMeshNonce()),
    /SOUL_MESH_HMAC_SECRET_TOO_SHORT/,
  );
  assert.equal(
    verifySoulMeshRequest(message, weak, createSoulMeshNonce(), '0'.repeat(64)),
    false,
  );
});

test('N04 modern HMAC matches the N07 Go canonicalWire golden vector', () => {
  const message: SoulMeshMessage = {
    protocol: 'soul-mesh/1',
    contractVersion: '1.1.0',
    id: 'modern-vector-1',
    correlationId: 'modern-correlation',
    source: 'N04',
    target: 'N07',
    kind: 'request',
    capability: 'mesh.ping',
    payload: {
      z: '<tag>&',
      a: { '10': 'ten', '2': 'two', line: '\u2028' },
      floatLarge: 1e6,
      floatSmall: 1e-6,
      floatNegative: -1e-5,
    },
    timestamp: 1790000000000,
    meta: { runtime: 'nextjs-ai-chatbots', transport: 'HTTP', encoding: 'json', version: '1.1.0', nonce: 'modern-vector-nonce' },
  };
  const vectorSecret = '01234567890123456789012345678901';
  const signature = signSoulMeshRequest(message, vectorSecret, 'modern-vector-nonce');
  assert.equal(signature, '9908190dfafe13e022361feb38c8cd97dc6b148ca6765d1ae76cb44bb0ba6866');
});

test('N04 verifies the N07 Go-signed legacy response golden vector', () => {
  const vectorSecret = '01234567890123456789012345678901';
  const request: SoulMeshMessage = {
    protocol: 'soul-mesh/1',
    contractVersion: '1.1.0',
    id: 'request-vector',
    correlationId: 'modern-correlation',
    source: 'N04',
    target: 'N07',
    kind: 'request',
    capability: 'mesh.ping',
    payload: {},
    timestamp: 1790000000000,
  };
  const nonce = 'legacy-vector-nonce';
  const response: SoulMeshMessage & { nonce: string; hmac: string } = {
    protocol: 'soul-mesh/1',
    contractVersion: '1.1.0',
    id: 'legacy-vector-response',
    correlationId: 'modern-correlation',
    source: 'N07',
    target: 'N04',
    kind: 'response',
    capability: 'mesh.ping',
    payload: {
      z: '<tag>&',
      a: { '10': 'ten', '2': 'two', line: '\u2028' },
      floatLarge: 1e6,
      floatSmall: 1e-6,
      floatNegative: -1e-5,
    },
    timestamp: 1790000000000,
    nonce,
    hmac: '5707129adddb6dc2a873e589158374a032688a765cbc4e105d9f7e8182bc1dbb',
  };
  assert.equal(verifySoulMeshResponse(request, response, vectorSecret, nonce, response.hmac, 1790000000000), true);
});

test('N04 modern peer response uses the shared canonical Mesh response envelope', () => {
  const message = request();
  const payload = { nucleus: 'N04', status: 'online' };
  const signed = signCanonicalSoulMeshResponse(message, payload, 'response', secret);
  assert.equal(
    verifySoulMeshRequest(signed.message, secret, signed.nonce, signed.hmac),
    true,
  );
  assert.equal(signed.message.source, 'N04');
  assert.equal(signed.message.target, 'N07');
  assert.equal(signed.message.meta?.nonce, signed.nonce);
});
