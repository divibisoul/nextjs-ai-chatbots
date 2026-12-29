import assert from 'node:assert/strict';
import test from 'node:test';
import { Nucleus04Processor } from './Nucleus04Processor';
import { getN04CapabilityState } from './N04CapabilityState';

test('N04 registration is not reported as executable before a successful invocation', async () => {
  const processor = new Nucleus04Processor();
  processor.registerHandler('tool-execution', async () => ({ ok: true }));
  const before = getN04CapabilityState(processor).find(entry => entry.capability === 'tool-execution');
  assert.equal(before?.registered, true);
  assert.equal(before?.executable, false);
  assert.equal(before?.executionObserved, false);
  assert.equal(before?.successfulInvocations, 0);

  await processor.execute({ capability: 'tool-execution', input: {} });

  const after = getN04CapabilityState(processor).find(entry => entry.capability === 'tool-execution');
  assert.equal(after?.registered, true);
  assert.equal(after?.executable, true);
  assert.equal(after?.executionObserved, true);
  assert.equal(after?.successfulInvocations, 1);
  assert.equal(after?.evidenceScope, 'PROCESS_LOCAL');
});
