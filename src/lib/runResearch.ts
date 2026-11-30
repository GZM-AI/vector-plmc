/**
 * Deep Research — same pattern as PID Design Lab
 * Claude → Lambda action "bedrockChat" (AWS Bedrock)
 * Grok   → Lambda action "grokChat"
 * Keys stay on the Lambda; browser only calls FUNCTION_URL.
 */

export type RunResearchInput = {
  /** Research model option id from researchModels.ts */
  modelId: string;
  provider: 'grok' | 'claude';
  kind: string;
  query: string;
  entityContext?: {
    id: string;
    name: string;
    type: string;
    description?: string;
    tags?: string[];
  } | null;
};

/** Dedicated vector-research Lambda. Gap mining stays on the PID function. */
const FUNCTION_URL =
  (import.meta.env.VITE_RESEARCH_FUNCTION_URL as string | undefined) ||
  'https://lnyxykrdkbyxlwyak52gebs6640wowwu.lambda-url.us-west-2.on.aws/';

async function callFunction(payload: Record<string, any>) {
  const response = await fetch(FUNCTION_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error) {
    throw new Error(data.error || `Function error ${response.status}`);
  }
  return data;
}

function buildSystemPrompt(kind: string, entity: RunResearchInput['entityContext']) {
  const entityBlock = entity
    ? `\nRegistry context:\n- ${entity.type}: ${entity.name} (${entity.id})\n- ${entity.description || 'No description'}\n- Tags: ${(entity.tags || []).join(', ') || 'none'}\n`
    : '';

  return [
    'You are a research assistant for Advanced Weapons Systems Vector PLM (TAR platform development).',
    'Be concrete, structured, and source-aware when possible. Use bullet points and clear headings.',
    'Flag uncertainty. Do not invent part numbers or prices as facts.',
    `Research focus: ${kind}.`,
    'Respect ITAR/CUI: avoid requesting or elaborating controlled technical data the user did not provide.',
    entityBlock,
  ].join('\n');
}

function resolveApiModel(modelId: string, provider: 'grok' | 'claude'): string {
  if (provider === 'grok') {
    // Older picker ids follow the current Grok model.
    if (!modelId || modelId === 'grok-4' || modelId === 'grok-4.5' || modelId === 'grok-3' || modelId === 'grok-3-mini') {
      return 'grok-4.7';
    }
    return modelId;
  }
  // Send the Bedrock model id. Lambda should prefer model / bedrockModelId over the legacy modelKey.
  if (modelId.includes('opus') || modelId === 'claude-opus') return 'anthropic.claude-opus-5-5';
  if (modelId.includes('sonnet') || modelId.includes('haiku') || modelId === 'claude-sonnet') return 'anthropic.claude-sonnet-5-5';
  return modelId || 'anthropic.claude-sonnet-5-5';
}

export async function runResearch(input: RunResearchInput): Promise<string> {
  const system = buildSystemPrompt(input.kind, input.entityContext);
  const user = input.query.trim();
  if (!user) throw new Error('Query is empty');

  const apiModel = resolveApiModel(input.modelId, input.provider);

  if (input.provider === 'grok') {
    const data = await callFunction({
      action: 'grokChat',
      model: apiModel,
      temperature: 0.3,
      max_tokens: 4000,
      system,
      messages: [{ role: 'user', content: user }],
    });
    const text = data.text || data.content || '';
    if (!text) throw new Error('Grok proxy returned empty text');
    return typeof text === 'string' ? text : JSON.stringify(text);
  }

  // Claude via Bedrock — same action as PID Design Lab
  const data = await callFunction({
    action: 'bedrockChat',
    // Legacy key kept so an un-updated Lambda still routes; model/bedrockModelId is the current id.
    modelKey: apiModel.includes('opus') ? 'claude-opus' : 'claude-sonnet',
    model: apiModel,
    bedrockModelId: apiModel,
    prompt: `${system}\n\n---\n\nUser query:\n${user}`,
    max_tokens: 4000,
    temperature: 0.2,
  });
  const text = data.text || data.content || '';
  if (!text) throw new Error('Bedrock proxy returned empty text');
  return typeof text === 'string' ? text : JSON.stringify(text);
}