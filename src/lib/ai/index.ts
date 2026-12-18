// AI 공통 함수 (PRD 7장): 설정에서 고른 AI로 요청하고, JSON이 깨지면 1회 자동 재요청합니다.
// 서비스별 코드는 필요할 때만 불러와서(동적 import) 첫 화면이 무거워지지 않게 합니다.
import { PROVIDERS } from '../../data/models'
import { getSettings } from '../db'
import type { AiProvider, Settings } from '../types'
import { toAiError } from './errors'
import { AiError, type AiRequest, type ProviderFn } from './types'

export { AiError } from './types'

async function loadProvider(provider: AiProvider): Promise<ProviderFn> {
  switch (provider) {
    case 'claude':
      return (await import('./claude')).callClaude
    case 'gemini':
      return (await import('./gemini')).callGemini
    case 'openai':
      return (await import('./openai')).callOpenAI
  }
}

export function modelFor(settings: Settings, provider: AiProvider) {
  return settings.models[provider]?.trim() || PROVIDERS[provider].defaultModel
}

/** 텍스트 요청 (연결 테스트 등) */
export async function callAi(provider: AiProvider, apiKey: string, model: string, req: AiRequest): Promise<string> {
  const fn = await loadProvider(provider)
  try {
    return await fn({ apiKey, model }, req)
  } catch (err) {
    throw toAiError(provider, err)
  }
}

/**
 * 설정에서 고른 AI로 JSON 결과를 받습니다. 형식이 깨지면 1회 자동으로 다시 요청합니다.
 * prompt에는 반드시 가명처리된 내용만 넣어야 합니다.
 */
export async function analyze<T>(req: AiRequest & { schema: Record<string, unknown> }): Promise<{ data: T; provider: AiProvider }> {
  const settings = await getSettings()
  const provider = settings.aiProvider
  if (!provider) throw new AiError('claude', 'auth', '사용할 AI를 아직 고르지 않았습니다. 설정 화면에서 AI를 선택하고 API 키를 입력해 주세요.')
  const apiKey = settings.apiKeys[provider]
  if (!apiKey)
    throw new AiError(provider, 'auth', `${PROVIDERS[provider].label} API 키가 없습니다. 설정 화면에서 키를 입력해 주세요.`)
  const model = modelFor(settings, provider)

  for (let attempt = 1; attempt <= 2; attempt++) {
    const text = await callAi(provider, apiKey, model, req)
    try {
      return { data: JSON.parse(stripCodeFence(text)) as T, provider }
    } catch {
      if (attempt === 2)
        throw new AiError(provider, 'format', 'AI의 답이 약속한 형식(JSON)이 아니어서 읽지 못했습니다. 잠시 뒤 다시 시도해 주세요.')
    }
  }
  throw new Error('unreachable')
}

function stripCodeFence(text: string) {
  return text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
}

/** 설정 화면의 [연결 테스트]: 키와 모델이 실제로 동작하는지 아주 짧은 요청으로 확인합니다. */
export async function testConnection(provider: AiProvider, apiKey: string, model: string) {
  const text = await callAi(provider, apiKey, model, {
    system: '당신은 연결 확인용 응답기입니다.',
    prompt: '연결 확인입니다. "연결 성공"이라고만 답하세요.',
    maxTokens: 2000,
  })
  return text.trim()
}
