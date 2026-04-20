import { getDb } from '../db/migrate.js'
import { PROVIDER_DEFAULTS } from './providers.js'

interface LLMConfig {
  provider: string
  base_url: string
  model: string
  api_key: string
}

export async function callLLM(
  systemPrompt: string,
  userMessage: string,
  options?: { temperature?: number; maxTokens?: number }
): Promise<string> {
  const db = getDb()
  const config = db.prepare('SELECT * FROM llm_config WHERE is_active = 1 LIMIT 1').get() as LLMConfig | undefined

  if (!config || !config.api_key) {
    throw new Error('LLM 未配置，请在管理端设置 API Key')
  }

  const defaults = PROVIDER_DEFAULTS[config.provider]
  const isAnthropic = defaults?.format === 'anthropic' || config.provider === 'anthropic'

  if (isAnthropic) {
    return callAnthropic(config, systemPrompt, userMessage, options)
  }
  return callOpenAICompat(config, systemPrompt, userMessage, options)
}

async function callOpenAICompat(
  config: LLMConfig,
  systemPrompt: string,
  userMessage: string,
  options?: { temperature?: number; maxTokens?: number }
): Promise<string> {
  const base = config.base_url.replace(/\/$/, '')
  const url = base.endsWith('/chat/completions')
    ? base
    : base.endsWith('/v1')
      ? `${base}/chat/completions`
      : `${base}/v1/chat/completions`

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.api_key}`,
    },
    body: JSON.stringify({
      model: config.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      // 推理模型（kimi-k2、deepseek-r1、o1、qwq 等）不支持自定义 temperature
      ...(/k2|r1|o1|o3|qwq|think/i.test(config.model) ? {} : { temperature: options?.temperature ?? 0.3 }),
      max_tokens: options?.maxTokens ?? 2000,
    }),
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`LLM API error ${response.status}: ${text}`)
  }

  const data = await response.json() as { choices: { message: { content: string } }[] }
  return data.choices[0].message.content
}

async function callAnthropic(
  config: LLMConfig,
  systemPrompt: string,
  userMessage: string,
  options?: { temperature?: number; maxTokens?: number }
): Promise<string> {
  const base = config.base_url.replace(/\/$/, '')
  const url = base.endsWith('/messages')
    ? base
    : base.endsWith('/v1')
      ? `${base}/messages`
      : `${base}/v1/messages`

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.api_key,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: config.model,
      system: systemPrompt,
      messages: [
        { role: 'user', content: userMessage },
      ],
      temperature: options?.temperature ?? 0.3,
      max_tokens: options?.maxTokens ?? 2000,
    }),
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`Anthropic API error ${response.status}: ${text}`)
  }

  const data = await response.json() as { content: { type: string; text: string }[] }
  const textBlock = data.content.find(b => b.type === 'text')
  return textBlock?.text ?? ''
}
