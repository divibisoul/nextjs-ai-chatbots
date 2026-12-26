import type { Nucleus04Processor } from './Nucleus04Processor';
import type { N04ToolExecutionObservation, Nucleus04ToolContext, Nucleus04ToolId } from './Nucleus04ToolRegistry';

type ToolExecutor = (input: unknown, options?: unknown) => unknown | Promise<unknown>;

function metadataString(metadata: Record<string, unknown> | undefined, key: string): string | undefined {
  const value = metadata?.[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function artifactReference(input: unknown): N04ToolExecutionObservation['artifact'] {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  const value = input as Record<string, unknown>;
  const id = [value.artifactId, value.documentId].find(candidate => typeof candidate === 'string' && candidate.trim());
  if (typeof id !== 'string') return undefined;
  return {
    id: id.trim(),
    ...(typeof value.version === 'string' && value.version.trim() ? { version: value.version.trim() } : {}),
  };
}

/**
 * Additive wrapper over the existing native tool executor. It never replaces
 * the tool registry or changes the returned result. Observations are explicitly
 * process-local unless an injected observer persists them elsewhere.
 */
export function withN04ToolExecutionEvidence(
  toolId: Nucleus04ToolId,
  execute: ToolExecutor,
  context: Nucleus04ToolContext,
  processor: Nucleus04Processor,
): (input: unknown, options?: unknown) => Promise<unknown> {
  return async (input, options) => {
    const started = Date.now();
    const correlationId = metadataString(context.metadata, 'correlationId') ?? crypto.randomUUID();
    const traceId = metadataString(context.metadata, 'traceId') ?? correlationId;
    const base = {
      execution_id: crypto.randomUUID(),
      nucleus: 'N04' as const,
      capability: 'tool-execution' as const,
      tool_id: toolId,
      correlation_id: correlationId,
      trace_id: traceId,
      source: { system: 'N04' as const, module: 'Nucleus04Runtime' as const, version: '1.0.0' as const },
      authorization: { context: 'CHAT_SESSION' as const, session_present: Boolean(context.session?.user), tool_policy_decision: 'NOT_EVALUATED_BY_N04_WRAPPER' as const },
      artifact: artifactReference(input),
      started_at: new Date(started).toISOString(),
      evidence_scope: 'PROCESS_LOCAL' as const,
    };

    const notify = async (observation: N04ToolExecutionObservation) => {
      if (!context.onToolExecutionEvidence) return;
      try {
        await context.onToolExecutionEvidence(observation);
      } catch {
        processor.recordEvidenceObserverFailure();
      }
    };

    try {
      const result = await execute(input, options);
      processor.recordSuccessfulInvocation('tool-execution');
      const evidence: N04ToolExecutionObservation = {
        ...base,
        completed_at: new Date().toISOString(),
        duration_ms: Date.now() - started,
        outcome: 'SUCCEEDED',
        result_type: result === null ? 'null' : Array.isArray(result) ? 'array' : typeof result,
      };
      processor.recordExecutionEvidence(evidence as unknown as Record<string, unknown>);
      await notify({ ...evidence, result });
      return result;
    } catch (error) {
      const evidence: N04ToolExecutionObservation = {
        ...base,
        completed_at: new Date().toISOString(),
        duration_ms: Date.now() - started,
        outcome: 'FAILED',
        error: {
          name: error instanceof Error ? error.name : 'UnknownError',
          message: error instanceof Error ? error.message : 'Unknown tool execution error',
        },
      };
      processor.recordExecutionEvidence(evidence as unknown as Record<string, unknown>);
      await notify(evidence);
      throw error;
    }
  };
}
