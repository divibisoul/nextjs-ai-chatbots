import assert from 'node:assert/strict';
import test from 'node:test';
import { Nucleus04Processor } from './Nucleus04Processor';
import { withN04ToolExecutionEvidence } from './N04ToolExecutionEvidence';
import type { Nucleus04ToolContext } from './Nucleus04ToolRegistry';

function context(onToolExecutionEvidence?: Nucleus04ToolContext['onToolExecutionEvidence']): Nucleus04ToolContext {
  return {
    session: { user: { id: 'test-user' } } as never,
    dataStream: {} as never,
    metadata: { source: 'N04_TEST', correlationId: 'corr-1', traceId: 'trace-1' },
    onToolExecutionEvidence,
  };
}

test('N04 wraps the real tool executor without changing its result and emits provenance', async () => {
  const processor = new Nucleus04Processor();
  const observations: unknown[] = [];
  const wrapped = withN04ToolExecutionEvidence(
    'createDocument',
    async input => ({ saved: true, input }),
    context(async observation => { observations.push(observation); }),
    processor,
  );

  const result = await wrapped({ documentId: 'doc-7', version: 'v2' });
  assert.deepEqual(result, { saved: true, input: { documentId: 'doc-7', version: 'v2' } });
  assert.equal(observations.length, 1);

  const event = observations[0] as Record<string, any>;
  assert.equal(event.nucleus, 'N04');
  assert.equal(event.capability, 'tool-execution');
  assert.equal(event.tool_id, 'createDocument');
  assert.equal(event.correlation_id, 'corr-1');
  assert.equal(event.trace_id, 'trace-1');
  assert.equal(event.source.module, 'Nucleus04Runtime');
  assert.equal(event.authorization.context, 'CHAT_SESSION');
  assert.equal(event.authorization.session_present, true);
  assert.equal(event.authorization.tool_policy_decision, 'NOT_EVALUATED_BY_N04_WRAPPER');
  assert.deepEqual(event.artifact, { id: 'doc-7', version: 'v2' });
  assert.equal(event.outcome, 'SUCCEEDED');
  assert.deepEqual(event.result, result);
  assert.equal(event.evidence_scope, 'PROCESS_LOCAL');
  assert.equal(processor.executionSnapshot('tool-execution').successfulInvocations, 1);
  const stored = processor.executionEvidenceSnapshot()[0];
  assert.equal(stored.tool_id, 'createDocument');
  assert.equal(stored.correlation_id, 'corr-1');
  assert.equal(stored.trace_id, 'trace-1');
  assert.equal(stored.outcome, 'SUCCEEDED');
  assert.equal(stored.evidence_scope, 'PROCESS_LOCAL');
  assert.deepEqual(processor.executionEvidenceStatus(), { retained: 1, dropped: 0, scope: 'PROCESS_LOCAL' });
});

test('N04 records failure provenance and preserves the original tool error', async () => {
  const processor = new Nucleus04Processor();
  const observations: unknown[] = [];
  const wrapped = withN04ToolExecutionEvidence(
    'browserUse',
    async () => { throw new Error('browser denied'); },
    context(async observation => { observations.push(observation); }),
    processor,
  );

  await assert.rejects(wrapped({}), /browser denied/);
  const event = observations[0] as Record<string, any>;
  assert.equal(event.outcome, 'FAILED');
  assert.equal(event.error.message, 'browser denied');
  assert.equal(processor.executionSnapshot('tool-execution').successfulInvocations, 0);
});

test('N04 surfaces observer delivery failures without rewriting a successful tool result', async () => {
  const processor = new Nucleus04Processor();
  const wrapped = withN04ToolExecutionEvidence(
    'getWeather',
    async () => ({ temperature: 22 }),
    context(async () => { throw new Error('observer unavailable'); }),
    processor,
  );

  assert.deepEqual(await wrapped({}), { temperature: 22 });
  assert.equal(processor.executionSnapshot('tool-execution').successfulInvocations, 1);
  assert.equal(processor.executionSnapshot('tool-execution').evidenceObserverFailures, 1);
});
