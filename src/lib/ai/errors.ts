// 각 서비스의 오류를 "무엇이 잘못됐고 어떻게 하면 되는지" 한국어 안내로 바꿉니다. (PRD 10장 공통 품질 기준)
import { PROVIDERS } from '../../data/models'
import type { AiProvider } from '../types'
import { AiError } from './types'

export function toAiError(provider: AiProvider, err: unknown): AiError {
  if (err instanceof AiError) return err
  const name = PROVIDERS[provider].label
  const status = getStatus(err)
  const text = err instanceof Error ? err.message : String(err)

  if (status === 401 || status === 403 || /api key|API_KEY_INVALID|permission|unauthorized/i.test(text))
    return new AiError(provider, 'auth', `${name} API 키가 올바르지 않거나 권한이 없습니다. 키를 다시 복사해 붙여 넣었는지 확인해 주세요.`)
  if (status === 404 || /model.*(not found|does not exist)|not_found/i.test(text))
    return new AiError(provider, 'model', `${name}에서 지정한 모델을 찾을 수 없습니다. 고급 설정의 모델 이름을 비워 기본 모델을 쓰거나, 서비스에서 지원하는 모델 이름으로 바꿔 주세요.`)
  if (status === 429 || /quota|rate limit|credit|billing|RESOURCE_EXHAUSTED/i.test(text))
    return new AiError(provider, 'quota', `${name} 사용 한도를 넘었거나 충전 금액이 부족합니다. 잠시 뒤 다시 시도하거나, ${name} 서비스의 결제·사용량 화면을 확인해 주세요.`)
  if (status === undefined && /fetch|network|Failed to fetch|Connection error|timeout/i.test(text)) {
    // OpenAI는 키가 틀렸을 때의 오류 응답을 브라우저가 읽지 못하게 막아 두어, 틀린 키도 "연결 실패"로 보입니다.
    const keyHint = provider === 'openai' ? ' API 키가 틀린 경우에도 이렇게 보이므로, 먼저 키를 다시 복사해 붙여 넣어 보세요. 그래도 안 되면' : ''
    return new AiError(provider, 'network', `${name} 서버에 연결하지 못했습니다.${keyHint} 인터넷 연결을 확인하고, 학교망에서 차단되어 있다면 다른 네트워크에서 시도해 주세요.`)
  }
  if (status !== undefined && status >= 500)
    return new AiError(provider, 'network', `${name} 서버에 일시적인 문제가 있습니다. 몇 분 뒤 다시 시도해 주세요.`)
  return new AiError(provider, 'unknown', `${name} 요청 중 오류가 났습니다. (${status ?? ''} ${text.slice(0, 200)})`)
}

function getStatus(err: unknown): number | undefined {
  if (err && typeof err === 'object') {
    const e = err as { status?: unknown; code?: unknown }
    if (typeof e.status === 'number') return e.status
    if (typeof e.code === 'number') return e.code
  }
  return undefined
}
