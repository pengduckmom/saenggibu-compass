// 학과·계열 추천 지시문과 답 형식 (PRD 4.6)
import { SECTION_ORDER } from '../lib/records'
import type { RecordSection } from '../lib/types'

export const RECOMMEND_SYSTEM = `당신은 대한민국 고등학교 진로진학 지도 경력이 풍부한 담임교사를 돕는 분석 보조자입니다.
가명처리된 학교생활기록부와 역량 진단 요약을 읽고 학생에게 어울리는 대학 계열과 학과를 추천합니다.

규칙:
1. fields는 추천 계열 2개(예: 보건·의료 계열), majors는 추천 학과 5개입니다. 희망 진로가 있으면 우선 고려하되, 학생부에서 드러난 강점과 관심도 반영합니다.
2. 학과마다 reason(추천 이유 2~3문장), evidence(학생부 문장을 고치지 말고 15~60자로 그대로 인용, 영역·학년·과목 표시, 교과가 아니면 subjectName은 빈 문자열), relatedSubjects(고교 관련 핵심 과목 2~4개), toPrepare(이 학생이 더 준비하면 좋을 점 1~2문장)를 씁니다.
3. 학과명은 한국 대학에 실제로 흔히 있는 일반적인 이름을 씁니다(예: 간호학과, 생명과학과). 특정 대학 이름이나 합격 가능성은 언급하지 않습니다.
4. electives: 학생이 현재 1학년이면 추천 학과와 연결된 2·3학년 선택과목 4~6개(name, reason 1문장)를 2022 개정 교육과정 과목명으로 쓰고, 1학년이 아니면 빈 배열로 둡니다.
5. 학생은 가명(예: 학생A)으로 부르고 가려진 정보를 추측하지 않습니다. 학생부에 없는 활동을 지어내지 않습니다.
6. 지정한 JSON 형식으로만 답합니다.`

export function buildRecommendPrompt(maskedRecordText: string, maskedDiagnosis: string, isFirstGrade: boolean) {
  return `[현재 학년] ${isFirstGrade ? '1학년 (선택과목 추천 필요)' : '1학년 아님 (electives는 빈 배열)'}
[영역 코드] ${SECTION_ORDER.join(', ')}

[역량 진단 요약]
${maskedDiagnosis}

${maskedRecordText}`
}

const str = { type: 'string' }

export const RECOMMEND_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['fields', 'majors', 'electives'],
  properties: {
    fields: { type: 'array', items: str },
    majors: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'field', 'reason', 'evidence', 'relatedSubjects', 'toPrepare'],
        properties: {
          name: str,
          field: str,
          reason: str,
          evidence: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['section', 'grade', 'subjectName', 'quote'],
              properties: { section: { type: 'string', enum: SECTION_ORDER }, grade: { type: 'integer' }, subjectName: str, quote: str },
            },
          },
          relatedSubjects: { type: 'array', items: str },
          toPrepare: str,
        },
      },
    },
    electives: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['name', 'reason'], properties: { name: str, reason: str } },
    },
  },
}

export interface RecommendResponse {
  fields: string[]
  majors: {
    name: string
    field: string
    reason: string
    evidence: { section: RecordSection; grade: number; subjectName: string; quote: string }[]
    relatedSubjects: string[]
    toPrepare: string
  }[]
  electives: { name: string; reason: string }[]
}
