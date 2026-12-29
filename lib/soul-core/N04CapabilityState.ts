import type { Nucleus04Capability } from './Nucleus04Capabilities';
import { nucleus04Processor, type Nucleus04Processor } from './Nucleus04Processor';

export interface N04CapabilityState {
  capability: Nucleus04Capability;
  registered: boolean;
  /** Compatibility field: true only after a successful invocation was observed in this process. */
  executable: boolean;
  executionObserved: boolean;
  successfulInvocations: number;
  lastSuccessfulExecutionAt: string | null;
  evidenceObserverFailures: number;
  evidenceRetained: number;
  evidenceDropped: number;
  evidenceScope: 'PROCESS_LOCAL';
}

/**
 * Registration is not execution. This projection reports the processor instance
 * supplied by its owner; its counters are process-local observations, not durable
 * evidence or an E2E validation claim.
 */
export function getN04CapabilityState(processor: Nucleus04Processor = nucleus04Processor): N04CapabilityState[] {
  const registered = new Set(processor.registeredCapabilities());
  const evidenceStatus = processor.executionEvidenceStatus();
  return processor.capabilities.map((capability) => {
    const execution = processor.executionSnapshot(capability);
    const executionObserved = execution.successfulInvocations > 0;
    return {
      capability,
      registered: registered.has(capability),
      executable: executionObserved,
      executionObserved,
      successfulInvocations: execution.successfulInvocations,
      lastSuccessfulExecutionAt: execution.lastSuccessfulAt,
      evidenceObserverFailures: execution.evidenceObserverFailures,
      evidenceRetained: evidenceStatus.retained,
      evidenceDropped: evidenceStatus.dropped,
      evidenceScope: execution.scope,
    };
  });
}
