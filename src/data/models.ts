// AI 서비스별 기본 모델과 안내 정보 (PRD 4.12)
// 서비스가 모델 이름을 바꾸면 이 파일의 defaultModel만 고치면 됩니다. (2026-12-18 각 서비스 공식 문서 기준)
import type { AiProvider } from '../lib/types'

export interface ProviderInfo {
  id: AiProvider
  label: string // 화면 표시 이름
  company: string
  defaultModel: string
  keyPrefixHint: string // 키 형식 안내 (입력 실수 확인용)
  keyPageUrl: string
  keyGuide: string[] // 그림 없는 단계 안내
  pricingNote: string
}

export const PROVIDERS: Record<AiProvider, ProviderInfo> = {
  gemini: {
    id: 'gemini',
    label: 'Gemini',
    company: 'Google',
    defaultModel: 'gemini-3.8-flash',
    keyPrefixHint: 'AIza로 시작',
    keyPageUrl: 'https://aistudio.google.com/apikey',
    keyGuide: [
      'Google AI Studio(aistudio.google.com/apikey)에 Google 계정으로 로그인합니다.',
      '처음이면 이용 약관에 동의합니다.',
      '"API 키 만들기(Create API key)"를 누릅니다.',
      '만들어진 키(AIza…로 시작)를 복사해 아래 칸에 붙여 넣습니다.',
    ],
    pricingNote: '무료 사용량이 있어 처음 써 보기에 좋습니다. 무료 사용량에서는 입력 내용이 서비스 개선에 쓰일 수 있으니, 꾸준히 쓰려면 결제(유료 등급)를 설정하는 것이 좋습니다.',
  },
  claude: {
    id: 'claude',
    label: 'Claude',
    company: 'Anthropic',
    defaultModel: 'claude-sonnet-5-5',
    keyPrefixHint: 'sk-ant-로 시작',
    keyPageUrl: 'https://platform.claude.com/settings/keys',
    keyGuide: [
      'Claude Console(platform.claude.com)에 가입하거나 로그인합니다. claude.ai 채팅 계정과는 별개입니다.',
      '"Billing(결제)" 메뉴에서 사용할 금액을 충전합니다.',
      '"API Keys" 메뉴에서 "Create Key"를 누르고 이름(예: 생기부 나침반)을 정합니다.',
      '만들어진 키(sk-ant-…로 시작)는 한 번만 보이므로 바로 복사해 아래 칸에 붙여 넣습니다.',
    ],
    pricingNote: '쓴 만큼 미리 충전한 금액에서 차감됩니다. 학생 1명 분석 비용은 학생부 길이와 모델에 따라 다르며, 대개 1회에 수백 원 이하입니다. 정확한 금액은 서비스의 사용량(Usage) 화면에서 확인할 수 있습니다.',
  },
  openai: {
    id: 'openai',
    label: 'ChatGPT',
    company: 'OpenAI',
    defaultModel: 'gpt-6.2-sol',
    keyPrefixHint: 'sk-로 시작',
    keyPageUrl: 'https://platform.openai.com/api-keys',
    keyGuide: [
      'OpenAI Platform(platform.openai.com)에 가입하거나 로그인합니다. ChatGPT 구독과는 별개입니다.',
      '"Billing(결제)" 메뉴에서 사용할 금액을 충전합니다.',
      '"API keys" 메뉴에서 "Create new secret key"를 누릅니다.',
      '만들어진 키(sk-…로 시작)는 한 번만 보이므로 바로 복사해 아래 칸에 붙여 넣습니다.',
    ],
    pricingNote: '쓴 만큼 미리 충전한 금액에서 차감됩니다. 학생 1명 분석 비용은 학생부 길이와 모델에 따라 다르며, 대개 1회에 수백 원 이하입니다. 정확한 금액은 서비스의 사용량(Usage) 화면에서 확인할 수 있습니다.',
  },
}

export const PROVIDER_ORDER: AiProvider[] = ['gemini', 'claude', 'openai']
