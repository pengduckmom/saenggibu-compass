import type { AiProvider } from '../types'

export interface AiRequest {
  system: string
  prompt: string
  /** 있으면 이 JSON 스키마 형식으로만 답하게 합니다. */
  schema?: Record<string, unknown>
  maxTokens?: number
}

export interface ProviderCall {
  apiKey: string
  model: string
}

/** 화면에 그대로 보여 줄 수 있는 한국어 오류 */
export class AiError extends Error {
  readonly kind: 'auth' | 'model' | 'quota' | 'network' | 'refusal' | 'format' | 'unknown'
  readonly provider: AiProvider

  constructor(provider: AiProvider, kind: AiError['kind'], message: string) {
    super(message)
    this.provider = provider
    this.kind = kind
  }
}

export type ProviderFn = (call: ProviderCall, req: AiRequest) => Promise<string>
