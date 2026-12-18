// Claude (Anthropic 공식 SDK). 브라우저에서 직접 호출합니다. (PRD 7장: 중간 서버 없음)
import Anthropic from '@anthropic-ai/sdk'
import type { ProviderFn } from './types'
import { AiError } from './types'

// 서버 측 대체 모델(fallbacks)을 지원하는 모델: 안전 검사로 거절되면 같은 요청을 다른 모델이 이어받습니다.
const FALLBACK_MODELS = new Set(['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-fable-5-2', 'claude-fable-5-1'])

export const callClaude: ProviderFn = async ({ apiKey, model }, req) => {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true })
  const useFallback = FALLBACK_MODELS.has(model)

  const response = await client.beta.messages.create({
    model,
    max_tokens: req.maxTokens ?? 16000,
    system: req.system,
    messages: [{ role: 'user', content: req.prompt }],
    ...(req.schema ? { output_config: { format: { type: 'json_schema' as const, schema: req.schema } } } : {}),
    ...(useFallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
  })

  if (response.stop_reason === 'refusal')
    throw new AiError('claude', 'refusal', 'Claude가 이 요청에 답하지 않았습니다. 학생부 내용 중 민감한 표현이 있는지 확인하고 다시 시도해 주세요.')
  if (response.stop_reason === 'max_tokens')
    throw new AiError('claude', 'format', 'Claude의 답이 너무 길어 중간에 끊겼습니다. 다시 시도해 주세요.')

  return response.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('')
}
