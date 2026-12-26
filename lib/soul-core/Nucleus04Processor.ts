import type { Nucleus04Capability } from './Nucleus04Capabilities';
import { NUCLEUS_04_CAPABILITIES } from './Nucleus04Capabilities';

export interface Nucleus04Context {
  session?: unknown;
  dataStream?: unknown;
  metadata?: Record<string, unknown>;
}

export interface Nucleus04Request {
  capability: Nucleus04Capability;
  input: unknown;
  requestId?: string;
}

export interface Nucleus04Result {
  requestId: string;
  nucleus: 'nucleus-04';
  capability: Nucleus04Capability;
  accepted: true;
  input: unknown;
}

export interface Nucleus04Pilot {
  id: string;
  execute(input: unknown, context?: Nucleus04Context): Promise<unknown>;
}

export type Nucleus04CapabilityHandler = (
  input: unknown,
  context?: Nucleus04Context,
) => Promise<unknown>;

/**
 * Runtime boundary for Nucleus 04. The processor is provider-neutral: AI
 * providers, tools and Mesh transports attach through explicit adapters.
 */
export class Nucleus04Processor {
  readonly id = 'nucleus-04' as const;
  readonly capabilities = NUCLEUS_04_CAPABILITIES;
  private readonly handlers = new Map<string, Nucleus04CapabilityHandler>();
  private readonly successfulInvocations = new Map<string, { count: number; lastSuccessfulAt: string }>();
  private readonly executionEvidence: Array<Record<string, unknown>> = [];
  private droppedExecutionEvidence = 0;
  private evidenceObserverFailures = 0;
  private pilot?: Nucleus04Pilot;

  registerHandler(capability: Nucleus04Capability, handler: Nucleus04CapabilityHandler) {
    this.handlers.set(capability, handler);
    return this;
  }

  registerPilot(pilot: Nucleus04Pilot) {
    this.pilot = pilot;
    return this;
  }

  getPilot() {
    return this.pilot;
  }

  registeredCapabilities(): Nucleus04Capability[] {
    return this.capabilities.filter((capability) =>
      capability === 'ai-pilot' ? Boolean(this.pilot) : this.handlers.has(capability),
    );
  }

  missingCapabilities(): Nucleus04Capability[] {
    const registered = new Set(this.registeredCapabilities());
    return this.capabilities.filter((capability) => !registered.has(capability));
  }

  supports(capability: string): capability is Nucleus04Capability {
    return (this.capabilities as readonly string[]).includes(capability);
  }

  async execute(request: Nucleus04Request, context?: Nucleus04Context) {
    if (!this.supports(request.capability)) {
      throw new Error(`Unsupported Nucleus 04 capability: ${request.capability}`);
    }

    const invocationCountBefore = this.successfulInvocations.get(request.capability)?.count ?? 0;
    let result: unknown;
    if (request.capability === 'ai-pilot') {
      if (!this.pilot) throw new Error('No AI pilot is connected to Nucleus 04');
      result = await this.pilot.execute(request.input, context);
    } else {
      const handler = this.handlers.get(request.capability);
      if (!handler) {
        throw new Error(`Capability is registered but has no runtime handler: ${request.capability}`);
      }
      result = await handler(request.input, context);
    }

    const invocationCountAfter = this.successfulInvocations.get(request.capability)?.count ?? 0;
    if (invocationCountAfter === invocationCountBefore) this.recordSuccessfulInvocation(request.capability);
    return result;
  }

  /** Records a successful invocation performed by a native tool adapter outside processor.execute(). */
  recordSuccessfulInvocation(capability: Nucleus04Capability): void {
    const previous = this.successfulInvocations.get(capability);
    this.successfulInvocations.set(capability, {
      count: (previous?.count ?? 0) + 1,
      lastSuccessfulAt: new Date().toISOString(),
    });
  }

  recordEvidenceObserverFailure(): void {
    this.evidenceObserverFailures += 1;
  }

  /** Bounded process-local retention window; older records are counted when evicted. */
  recordExecutionEvidence(evidence: Record<string, unknown>): void {
    this.executionEvidence.push({ ...evidence });
    if (this.executionEvidence.length > 500) {
      this.executionEvidence.shift();
      this.droppedExecutionEvidence += 1;
    }
  }

  executionEvidenceSnapshot(): readonly Record<string, unknown>[] {
    return this.executionEvidence.map(evidence => ({ ...evidence }));
  }

  executionEvidenceStatus(): { retained: number; dropped: number; scope: 'PROCESS_LOCAL' } {
    return { retained: this.executionEvidence.length, dropped: this.droppedExecutionEvidence, scope: 'PROCESS_LOCAL' };
  }

  executionSnapshot(capability: Nucleus04Capability): {
    successfulInvocations: number;
    lastSuccessfulAt: string | null;
    evidenceObserverFailures: number;
    scope: 'PROCESS_LOCAL';
  } {
    const observed = this.successfulInvocations.get(capability);
    return {
      successfulInvocations: observed?.count ?? 0,
      lastSuccessfulAt: observed?.lastSuccessfulAt ?? null,
      evidenceObserverFailures: this.evidenceObserverFailures,
      scope: 'PROCESS_LOCAL',
    };
  }

  accept(request: Nucleus04Request): Nucleus04Result {
    if (!this.supports(request.capability)) {
      throw new Error(`Unsupported Nucleus 04 capability: ${request.capability}`);
    }

    return {
      requestId: request.requestId ?? crypto.randomUUID(),
      nucleus: this.id,
      capability: request.capability,
      accepted: true,
      input: request.input,
    };
  }
}

/** Backwards-compatible process instance for local consumers. */
export const nucleus04Processor = new Nucleus04Processor();
export type { Nucleus04Capability } from './Nucleus04Capabilities';
