export type ResearchProvider = 'grok' | 'claude';

export type ResearchModelOption = {
  id: string;
  provider: ResearchProvider;
  /** Value sent to the Lambda (Grok model id or Bedrock modelKey) */
  apiModel: string;
  label: string;
  description: string;
};

export const RESEARCH_MODELS: ResearchModelOption[] = [
  {
    id: 'grok-4.7',
    provider: 'grok',
    apiModel: 'grok-4.7',
    label: 'Grok 4.7',
    description: 'xAI via vector-research',
  },
  {
    id: 'claude-opus',
    provider: 'claude',
    apiModel: 'claude-opus',
    label: 'Claude Opus 4.5',
    description: 'Bedrock us.anthropic.claude-opus-4-5-20251101-v1:0',
  },
  {
    id: 'claude-sonnet',
    provider: 'claude',
    apiModel: 'claude-sonnet',
    label: 'Claude Sonnet 4.6',
    description: 'Bedrock us.anthropic.claude-sonnet-4-6',
  },
];

export function modelsForProvider(provider: ResearchProvider) {
  return RESEARCH_MODELS.filter((m) => m.provider === provider);
}
