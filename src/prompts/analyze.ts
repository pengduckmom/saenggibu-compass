// 역량 진단 지시문과 답 형식 (PRD 9장). 대입 평가 기준이 바뀌면 이 파일과 data/criteria.ts만 고칩니다.
import { COMPETENCY_LABELS } from '../data/criteria'
import { SECTION_LABELS } from '../lib/labels'
import { SECTION_ORDER } from '../lib/records'
import type { CriteriaItem, RecordSection } from '../lib/types'

export const ANALYZE_SYSTEM = `당신은 대한민국 고등학교 진로진학 지도 경력이 풍부한 담임교사를 돕는 분석 보조자입니다.
주어지는 학교생활기록부(가명처리됨)를 읽고 학생부종합전형 평가요소 기준으로 진단합니다.

규칙:
1. 각 평가 항목에 대해 level(1=매우 우수, 2=우수, 3=보통, 4=보완 필요), comment(2~3문장), evidence를 작성합니다.
2. evidence는 반드시 학생부에 실제로 있는 문장을 고치지 말고 짧게(15~60자) 그대로 인용하고, 영역(section)·학년(grade)·과목(subjectName, 교과가 아니면 빈 문자열)을 표시합니다. 학생부에 없는 내용을 지어내지 않습니다.
3. 근거가 부족한 항목은 level 4로 두고 comment에 "학생부에서 근거를 찾기 어려움"이라고 쓰며 evidence는 빈 배열로 둡니다.
4. 학생을 낙인찍는 표현을 쓰지 않고, 보완점은 성장 가능성 관점에서 씁니다.
5. 합격 가능성이나 특정 대학 합격 여부를 언급하지 않습니다.
6. 학생은 가명(예: 학생A)으로 부르고, [삭제]·[가림]·○○고로 가려진 정보를 추측하지 않습니다.
7. strengths와 weaknesses는 각각 3개, keywords는 5개(각 2~8자 명사형)를 씁니다. careerConsistency는 희망 진로와 활동·과목 선택이 이어지는지 2~4문장으로 평가합니다. 희망 진로가 미정이면 드러나는 관심 분야를 중심으로 씁니다.
8. 지정한 JSON 형식으로만 답합니다.`

export function buildAnalyzePrompt(maskedRecordText: string, criteria: CriteriaItem[]) {
  const criteriaList = criteria
    .map((c) => `- ${c.id} | ${COMPETENCY_LABELS[c.competency]} > ${c.name}: ${c.description}`)
    .join('\n')
  const sectionList = SECTION_ORDER.map((s) => `${s}=${SECTION_LABELS[s]}`).join(', ')
  return `[평가 기준] (항목 ID | 역량 > 항목명: 설명) — 모든 항목에 대해 하나씩 답하세요.
${criteriaList}

[영역 코드] ${sectionList}

${maskedRecordText}`
}

/** 세 AI(Gemini·Claude·ChatGPT)가 모두 받아들이는 단순한 JSON 스키마 */
export function analyzeSchema(criteria: CriteriaItem[]) {
  const str = { type: 'string' }
  return {
    type: 'object',
    additionalProperties: false,
    required: ['competencies', 'strengths', 'weaknesses', 'careerConsistency', 'keywords'],
    properties: {
      competencies: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['itemId', 'level', 'comment', 'evidence'],
          properties: {
            itemId: { type: 'string', enum: criteria.map((c) => c.id) },
            level: { type: 'integer', description: '1=매우 우수, 2=우수, 3=보통, 4=보완 필요' },
            comment: str,
            evidence: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['section', 'grade', 'subjectName', 'quote'],
                properties: {
                  section: { type: 'string', enum: SECTION_ORDER },
                  grade: { type: 'integer' },
                  subjectName: str,
                  quote: str,
                },
              },
            },
          },
        },
      },
      strengths: { type: 'array', items: str },
      weaknesses: { type: 'array', items: str },
      careerConsistency: str,
      keywords: { type: 'array', items: str },
    },
  }
}

export interface AnalyzeResponse {
  competencies: {
    itemId: string
    level: number
    comment: string
    evidence: { section: RecordSection; grade: number; subjectName: string; quote: string }[]
  }[]
  strengths: string[]
  weaknesses: string[]
  careerConsistency: string
  keywords: string[]
}
