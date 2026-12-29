# N04 — CC–RO Generative Governance

**Owner:** N04 tools, documents, artifacts, browser/skills and workflow/composition execution.  
**State:** proposed per-nucleus optimization contract; capability reality must be reconciled with exact current HEAD.

## Foundations
- Tool identity/version, owner, schema, implementation, caller, authorization, session, artifact and transaction identity.
- Provenance of input, output, action, provider, browser context and result.
- Bounded execution, resource/time limits, cancellation, dependency ordering and recovery.
- Separation of UI intent, queued work, actual tool execution and validated outcome.
- User consent and least-privilege authority for browser, files and external side effects.

## Principles
- N04 owns native tools, documents, artifact analysis, browser/skills and workflow composition.
- N03 supplies audio/media; N05 supplies inference/retrieval; N06 authorizes cognitive/agentic work; N07 schedules and routes; no consumer silently copies an owner.
- UI is a projection of canonical state, never a source of execution truth.
- CPU/in-process workers are not physical GPU execution.
- Process-local scheduling is not durable scheduling.

## Operational rules
1. Inspect Nucleus04Runtime, bootstrap, ToolRegistry, N04CompositionRuntime, endpoint, UI and actual handlers before optimizing.
2. Bind capability ID/version to the registered tool, handler, schema, policy, side effects, output artifact and test.
3. A click, plan, queue entry, HTTP 200 or status label is not proof of a tool transaction.
4. Record actor/session, authorization, tool version, normalized input, input/output artifact hashes, action, trace/correlation, timestamps and exact result.
5. Enforce least privilege, domain allowlists, browser-session isolation, secret redaction, approval gates and safe handling of prompt-injected content.
6. Bound worker concurrency, queue length, memory, CPU, execution duration, retry and cancellation; preserve deterministic ordering when required.
7. Workflow execution validates dependency graph, missing inputs, cycles, step result types, partial failure, compensation and idempotency.
8. Scheduling declares its durability boundary. Never report a scheduled task as persisted unless a durable store and recovery test prove it.
9. Artifact analysis declares scope: metadata/hash inspection of supplied payload is not semantic content verification.
10. On failure, pause the affected tool/workflow, preserve partial results and branch investigation across schema, permission, tool, dependency, runtime, provider and artifact possibilities.
11. Pair preventive controls with generative improvements (new safe tool adapters, composition patterns, worker capabilities).
12. Audit the UI projection and API after each runtime change; neither may promote state beyond owner evidence.

## Functional affinity
- N03: audio/media artifacts enter N04 document/tool workflows through typed artifact contracts.
- N05: inference/retrieval results may inform a workflow but never authorize the workflow.
- N06: cognitive plans may request N04 tools only through N06 authorization and N04's own tool policy.
- N01: device/app surfaces and registry may expose N04 capability metadata; execution remains N04-owned.
- N07: bounded scheduling and SuperGPU may allocate resources; N04's worker pool remains local execution.
- SARA/CCRO: every material tool action and workflow can produce a traceable finding/evidence record; do not duplicate SARA's ledger.

## Required input/output contract
Input: capability/tool ID and version, actor/session, authorization and consent, typed payload, source/artifact refs, dependency graph, resource/time budget, correlation/idempotency, side-effect declaration.

Output: execution receipt, action and tool identity, input/output hashes, step results, warnings/partial failure, duration/resource measurements where available, trace/correlation, provenance, rollback/compensation status and evidence refs.

## Known work and unresolved gates
- N04 capability reality map lists ai-pilot, tool-execution, artifact-processing, document-processing, context-orchestration, streaming, mesh-communication, batch.process, document.create/edit, artifact.analyze, tool.run, workflow.execute, schedule.task and parallel.map.
- Batch/workflow/parallel paths have CI verification pending in the ledger; schedule.task is explicitly process-local/non-durable.
- PR #53 binds CCRO provenance to tool execution and UI projection; its acceptance criteria require actual action evidence and prohibit UI status promotion without runtime evidence.
- N04 HMAC response-contract and Go canonicalization work remains in PRs #51/#52; inspect exact ancestry and exact-head CI.
- Earlier N04 external capability fabric includes 25 sources and browser-use; reconcile actual adapter/handler execution and source pins.
- The N04 runtime is not a physical GPU; distributed compute is N07-owned.

## Optimization acceptance
Require direct tests for authorization, side effects, provenance, idempotency, cancellation, partial failure, workflow dependencies, artifact binding and UI projection. Integrated status requires a real tool transaction with a correlated receipt; durable scheduling requires restart/recovery proof.


## Cross-cutting addendum — perspective exchange and retrospective evidence for tools

**State:** proposed N04-specific application; no UI or runtime promotion is implied.  
**Source:** current SOUL/CC–RO direction received 2026-12-28; technical synthesis, not a verbatim history export.

- Preserve distinct perspectives about a tool request: caller intent, tool owner's contract, authorization decision, runtime result and reviewer interpretation. Do not collapse them into one status.
- Compare the relevant perspectives in both directions and record the third result as an execution/evidence artifact with its own identity, correlation and provenance.
- A capability label, UI card, workflow node or missing handler is a GAP/UNKNOWN until its owner, schema, permission, implementation, dependencies, side effects and test are identified.
- A gap can branch into investigations across registry, handler, authorization, session, browser/tool dependency, artifact, worker, queue and persistence. Follow dependencies in both directions without inventing missing behavior.
- New understanding must revisit affected earlier tool contracts and UI projections append-only. Preserve historical intent and prior receipts; do not rewrite an earlier UI event as if a tool transaction had occurred.
- Keep UI as projection only. EXECUTED/VALIDATED requires an owner-issued receipt and evidence; a click, queue entry, HTTP 200 or display label is not a transaction.
- Record tool ID/version, actor/session, authorization, normalized input, input/output artifact hashes, action, correlation, timing, partial failure, cancellation and rollback/compensation evidence where available.

**Acceptance:** bidirectional traces, identified third artifact, explicit gap branches, direct tool transaction tests, authorization/provenance/correlation tests, and UI non-promotion tests.


## Ontological framing and engineering boundary

The shared CC–RO framework preserves three dual nuclei and six identities: Brahmā–Sarasvatī, Viṣṇu–Lakṣmī and Śiva–Śakti. The triune relation is recorded as a conceptual/ontological model in which a relation can yield a third result that becomes input to another cycle. The Supreme Divinity as Provedor of mechanisms is a theological premise within that framework.

This framing does not make the local software component identical to a deity, does not transfer runtime ownership between repositories, and is not engineering evidence. Code-level manifestation still requires an explicit contract, implementation, test, trace and observed result. The local owner and its execution boundary remain unchanged.


## Operational mapping of CC, RO and the relational field

**State:** PROPOSED_DOMAIN_MAPPING for N04; it does not make the software component identical to a metaphysical nucleus.

CC examines caller intent, tool contract and authorization; RO permits only bounded, authorized execution and records its fruit; the relational field connects caller, tool, runtime and receipt.

Keep the three operations distinct and mutually related. The relational field is not a new microservice or a substitute for local ownership. The supplied framework names a measure of relation but does not define a unit, calibration or measurement protocol; retain that as NOT_DEFINED and do not invent a metric. Symbolic/ontological framing can guide architecture, while only code, tests and proportional runtime traces establish local engineering behavior.
