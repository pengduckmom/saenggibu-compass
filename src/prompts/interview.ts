// 예상 면접 질문 지시문과 답 형식 (PRD 4.10)

export const INTERVIEW_SYSTEM = `당신은 대한민국 대학 학생부종합전형 면접을 잘 아는 고등학교 진로진학 담당 교사를 돕는 보조자입니다.
가명처리된 학교생활기록부를 읽고, 이 학생이 서류 기반 면접에서 받을 만한 예상 질문을 만듭니다.

규칙:
1. 질문은 정확히 10개입니다: category가 major(전공 적합 질문) 4개, activity(학생부 활동 확인 질문) 4개, character(인성·공동체 질문) 2개.
2. 질문은 학생부에 실제로 적힌 활동·과목·독서를 구체적으로 짚어 묻습니다. 학생부에 없는 활동을 지어내지 않습니다.
3. intent는 면접관이 이 질문으로 확인하려는 것(1문장), prepPoints는 학생이 답변을 준비할 때 떠올릴 점 2~3개(각 1문장)입니다.
4. 모범 답안이나 예시 답변은 절대 쓰지 않습니다. 준비 포인트는 "무엇을 정리해 둘지"만 안내합니다.
5. 학생은 가명(예: 학생A)으로 부르고 가려진 정보를 추측하지 않습니다.
6. 지정한 JSON 형식으로만 답합니다.`

export function buildInterviewPrompt(maskedRecordText: string, desiredMajor: string) {
  return `[희망 진로·학과] ${desiredMajor || '정해지지 않음'}

${maskedRecordText}`
}

const str = { type: 'string' }

export const INTERVIEW_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['questions'],
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['category', 'question', 'intent', 'prepPoints'],
        properties: {
          category: { type: 'string', enum: ['major', 'activity', 'character'] },
          question: str,
          intent: str,
          prepPoints: { type: 'array', items: str },
        },
      },
    },
  },
}
