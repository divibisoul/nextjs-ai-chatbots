import { registerN04CompositionHandlers } from './N04CompositionRuntime';
import { CollaborationSessionRunner, type CollaborationSessionRequest } from '@/lib/sara/CollaborationSessionRunner';
import { generateText, type UIMessageStreamWriter } from 'ai';
import type { Session } from 'next-auth';
import { myProvider } from '@/lib/ai/providers';
import { nucleus04Processor, Nucleus04Processor, type Nucleus04Context } from './Nucleus04Processor';
import { createNucleus04Tools, NUCLEUS_04_TOOL_IDS, type Nucleus04ToolContext, type Nucleus04ToolId } from './Nucleus04ToolRegistry';
import { withN04ToolExecutionEvidence } from './N04ToolExecutionEvidence';
import { sendTo } from '@/lib/soul-mesh/peer-client';
import type { ChatMessage } from '@/lib/types';

type ExecutableTool = { execute?: (input: unknown, options?: unknown) => unknown | Promise<unknown> };

export function createNucleus04Runtime(context: Nucleus04ToolContext) {
  const processor = new Nucleus04Processor();
  const tools = createNucleus04Tools(context) as Record<Nucleus04ToolId, ExecutableTool>;

  // Instrument the existing tool objects in place; their ownership and return values stay native.
  for (const toolId of NUCLEUS_04_TOOL_IDS) {
    const selected = tools[toolId];
    if (typeof selected?.execute !== 'function') continue;
    const originalExecute = selected.execute.bind(selected);
    selected.execute = withN04ToolExecutionEvidence(toolId, originalExecute, context, processor);
  }

  processor.registerHandler('tool-execution', async (input) => {
    const request = input as { tool?: Nucleus04ToolId; arguments?: unknown };
    if (!request.tool) throw new Error('TOOL_ID_REQUIRED');
    const selected = tools[request.tool];
    if (!selected?.execute) throw new Error(`Nucleus 04 tool is unavailable: ${request.tool}`);
    return selected.execute(request.arguments ?? {});
  });

  processor.registerHandler('artifact-processing', async (input, runtimeContext) => processor.execute({ capability: 'tool-execution', input }, runtimeContext ?? (context as Nucleus04Context)));
  processor.registerHandler('tool.run', async (input, runtimeContext) => processor.execute({ capability: 'tool-execution', input }, runtimeContext ?? (context as Nucleus04Context)));
  processor.registerHandler('tool.execute', async (input, runtimeContext) => processor.execute({ capability: 'tool-execution', input }, runtimeContext ?? (context as Nucleus04Context)));
  processor.registerHandler('browser.automation.browser-use@1.0.0', async (input, runtimeContext) =>
    processor.execute(
      { capability: 'tool-execution', input: { tool: 'browserUse', arguments: input } },
      runtimeContext ?? (context as Nucleus04Context),
    ),
  );
  processor.registerHandler('document.create', async (input, runtimeContext) => processor.execute({ capability: 'tool-execution', input: { tool: 'createDocument', arguments: input } }, runtimeContext ?? (context as Nucleus04Context)));
  processor.registerHandler('document.edit', async (input, runtimeContext) => processor.execute({ capability: 'tool-execution', input: { tool: 'updateDocument', arguments: input } }, runtimeContext ?? (context as Nucleus04Context)));
  processor.registerHandler('document-processing', async (input, runtimeContext) => processor.execute({ capability: 'tool-execution', input }, runtimeContext ?? (context as Nucleus04Context)));
  processor.registerHandler('context-orchestration', async (input) => ({ nucleus: 'N04', protocol: 'soul-mesh/1', context: input, timestamp: Date.now() }));
  processor.registerHandler('mesh-communication', async (input) => {
    const request = input as { target: 'N01' | 'N02' | 'N03' | 'N05' | 'N06' | 'N07'; capability: string; payload: unknown };
    if (!request.target || !request.capability) throw new Error('MESH_REQUEST_INVALID');
    return sendTo(request.target, request.capability, request.payload);
  });
  processor.registerHandler('streaming', async () => ({ ok: true, mode: 'native-chat-transport', nucleus: 'N04', message: 'Use the native chat streaming transport for streamed UI output; Mesh remains synchronous for request/response.' }));

  processor.registerHandler('gemini.skills.list', async () => {
    const execute = tools.listGeminiSkills.execute;
    if (typeof execute !== 'function') throw new Error('GEMINI_SKILL_LIST_NOT_EXECUTABLE');
    return execute({});
  });
  processor.registerHandler('gemini.skills.describe', async (input) => {
    const request = input as { name?: string };
    if (!request.name?.trim()) throw new Error('GEMINI_SKILL_NAME_REQUIRED');
    const execute = tools.describeGeminiSkill.execute;
    if (typeof execute !== 'function') throw new Error('GEMINI_SKILL_DESCRIBE_NOT_EXECUTABLE');
    return execute({ name: request.name });
  });

  registerN04CompositionHandlers(processor);

  processor.registerHandler('collaboration.session', async (input) => {
    return new CollaborationSessionRunner().run(input as CollaborationSessionRequest);
  });

  processor.registerPilot({
    id: 'n04-provider-adapter',
    execute: async (input) => {
      const request = input as { prompt: string; system?: string; model?: string };
      if (!request.prompt?.trim()) throw new Error('AI_PILOT_PROMPT_REQUIRED');
      const model = request.model === 'chat-model-reasoning' ? 'chat-model-reasoning' : 'chat-model';
      const result = await generateText({ model: myProvider.languageModel(model), system: request.system, prompt: request.prompt });
      return { model, text: result.text, usage: result.usage };
    },
  });

  return { processor, tools };
}

export function createNucleus04MeshContext(session: Session, dataStream: UIMessageStreamWriter<ChatMessage>): Nucleus04ToolContext {
  return { session, dataStream };
}

export { nucleus04Processor };
