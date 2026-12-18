// 3대 역량 기본 평가 항목 (주요 대학 공동연구 학생부종합전형 평가요소 기준, PRD 4.4)
// 대입 제도가 바뀌면 이 파일만 고치면 됩니다. 항목 id는 저장된 분석 결과가 참조하므로 바꾸지 마세요.
import type { Competency, CompetencyResult, CriteriaItem, Settings } from '../lib/types'

export const COMPETENCY_LABELS: Record<Competency, string> = {
  academic: '학업역량',
  career: '진로역량',
  community: '공동체역량',
  custom: '학교 자체',
}

export const DEFAULT_CRITERIA: CriteriaItem[] = [
  {
    id: 'academic-achievement',
    competency: 'academic',
    name: '학업성취도',
    description: '고교 교육과정에서 이수한 교과목의 성취 수준과 학기·학년에 따른 성적 추이',
  },
  {
    id: 'academic-attitude',
    competency: 'academic',
    name: '학업태도',
    description: '학업을 수행하고 학습해 나가려는 의지와 노력, 자기주도적 학습 태도',
  },
  {
    id: 'academic-inquiry',
    competency: 'academic',
    name: '탐구력',
    description: '지적 호기심을 바탕으로 사물과 현상에 대해 탐구하고 문제를 해결하려는 노력',
  },
  {
    id: 'career-courses',
    competency: 'career',
    name: '전공(계열) 관련 교과 이수 노력',
    description: '고교 교육과정에서 전공(계열)에 필요한 과목을 선택하고 이수하려는 노력',
  },
  {
    id: 'career-achievement',
    competency: 'career',
    name: '전공(계열) 관련 교과 성취도',
    description: '전공(계열)과 관련된 과목에서의 성취 수준',
  },
  {
    id: 'career-exploration',
    competency: 'career',
    name: '진로 탐색 활동과 경험',
    description: '자신의 관심 분야나 흥미와 관련한 다양한 활동에 참여하여 노력한 경험',
  },
  {
    id: 'community-collaboration',
    competency: 'community',
    name: '협업과 소통능력',
    description: '공동의 목표를 위해 협력하고, 다른 사람의 의견을 존중하며 소통하는 능력',
  },
  {
    id: 'community-caring',
    competency: 'community',
    name: '나눔과 배려',
    description: '상대를 존중하고 배려하며, 나누는 생활을 실천하는 태도',
  },
  {
    id: 'community-integrity',
    competency: 'community',
    name: '성실성과 규칙준수',
    description: '책임감을 바탕으로 맡은 일을 성실히 수행하고 공동체의 규칙을 지키는 태도',
  },
  {
    id: 'community-leadership',
    competency: 'community',
    name: '리더십',
    description: '공동체의 목표 달성을 위해 계획하고 실행을 주도하는 역량',
  },
].map((item) => ({ ...item, competency: item.competency as Competency, isDefault: true, hidden: false }))

/** 설정을 반영한 전체 평가 항목: 기본 항목(숨김 표시 포함) + 학교 자체 항목 */
export function allCriteria(settings: Pick<Settings, 'customCriteria' | 'hiddenCriteria'>): CriteriaItem[] {
  const hidden = new Set(settings.hiddenCriteria ?? [])
  return [...DEFAULT_CRITERIA.map((c) => ({ ...c, hidden: hidden.has(c.id) })), ...(settings.customCriteria ?? [])]
}

/** 분석에 쓰는 항목 (숨긴 항목 제외) */
export const activeCriteriaOf = (settings: Pick<Settings, 'customCriteria' | 'hiddenCriteria'>) => allCriteria(settings).filter((c) => !c.hidden)

/** 진단 결과의 항목 이름 (분석 당시 이름 우선) */
export const itemNameOf = (c: CompetencyResult) => c.itemName ?? DEFAULT_CRITERIA.find((d) => d.id === c.itemId)?.name ?? c.itemId
export const itemDescriptionOf = (c: CompetencyResult) => c.itemDescription ?? DEFAULT_CRITERIA.find((d) => d.id === c.itemId)?.description
