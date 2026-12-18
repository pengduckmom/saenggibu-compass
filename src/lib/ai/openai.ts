// ChatGPT (OpenAI 공식 SDK, Responses API). 브라우저에서 직접 호출합니다.
import OpenAI from 'openai'
import type { ProviderFn } from './types'
import { AiError } from './types'

export const callOpenAI: ProviderFn = async ({ apiKey, model }, req) => {
  const client = new OpenAI({ apiKey, dangerouslyAllowBrowser: true })
  const response = await client.responses.create({
    model,
    instructions: req.system,
    input: req.prompt,
    max_output_tokens: req.maxTokens ?? 16000,
    ...(req.schema
      ? { text: { format: { type: 'json_schema' as const, name: 'result', schema: req.schema, strict: true } } }
      : {}),
  })

  if (response.status === 'incomplete')
    throw new AiError('openai', 'format', 'ChatGPT의 답이 중간에 끊겼습니다. 다시 시도해 주세요.')
  const text = response.output_text
  if (!text) throw new AiError('openai', 'refusal', 'ChatGPT가 답을 주지 않았습니다. 다시 시도해 주세요.')
  return text
}
