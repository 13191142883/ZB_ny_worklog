export interface ProviderConfig {
  baseUrl: string
  model: string
  format: 'openai' | 'anthropic'
}

export const PROVIDER_DEFAULTS: Record<string, ProviderConfig> = {
  deepseek: {
    baseUrl: 'https://api.deepseek.com',
    model: 'deepseek-chat',
    format: 'openai',
  },
  qwen: {
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode',
    model: 'qwen-plus',
    format: 'openai',
  },
  ollama: {
    baseUrl: 'http://localhost:11434',
    model: 'qwen2.5:7b',
    format: 'openai',
  },
  openai: {
    baseUrl: 'https://api.openai.com',
    model: 'gpt-4o',
    format: 'openai',
  },
  anthropic: {
    baseUrl: 'https://api.anthropic.com',
    model: 'claude-sonnet-4-20250514',
    format: 'anthropic',
  },
  custom: {
    baseUrl: '',
    model: '',
    format: 'openai',
  },
}
