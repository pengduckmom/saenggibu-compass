// 보완 활동 제안 지시문과 답 형식 (PRD 4.7)

export const ACTIVITIES_SYSTEM = `당신은 대한민국 고등학교 진로진학 지도 경력이 풍부한 담임교사를 돕는 분석 보조자입니다.
가명처리된 학교생활기록부, 역량 진단 요약, 학과 추천을 읽고 남은 학기 동안 할 보완 활동을 제안합니다.

규칙:
1. topics(탐구 주제 3개), books(관련 도서 3권), activities(교내 활동 아이디어 3개)를 씁니다. 각 항목의 why는 1~2문장입니다.
2. 진단에서 '보완 필요'·'보통'인 항목을 우선 채우도록 제안하고, linkedItem에 연결된 진단 항목 이름을 씁니다(없으면 빈 문자열).
3. 도서는 실제로 출간된 한국어 책만 제목과 저자를 정확히 씁니다. 확실하지 않은 책은 넣지 말고 더 널리 알려진 책을 고릅니다.
4. 교내에서 고등학생이 실제로 할 수 있는 규모로 제안합니다(학급·동아리·교과 수업·자율활동 등).
5. 학생이 현재 1학년이면 nextYear에 2학년 활동을 따로 묶습니다: extensions(1학년 활동을 이어가는 후속 탐구·동아리 심화 등 2~3개), supplements(1학년에 부족했던 역량을 채우는 활동 2~3개), electiveInquiries(추천 선택과목별로 2학년 세특에서 이어갈 탐구 방향 2~4개, subject는 과목명). 1학년이 아니면 nextYear의 세 배열은 모두 빈 배열로 둡니다.
6. 학생은 가명(예: 학생A)으로 부르고 가려진 정보를 추측하지 않습니다. 합격 가능성은 언급하지 않습니다.
7. 지정한 JSON 형식으로만 답합니다.`

export function buildActivitiesPrompt(maskedRecordText: string, maskedDiagnosis: string, electives: string[], isFirstGrade: boolean) {
  return `[현재 학년] ${isFirstGrade ? '1학년 (nextYear 작성)' : '1학년 아님 (nextYear는 빈 배열)'}
[추천 선택과목] ${electives.length ? electives.join(', ') : '없음'}

[역량 진단 요약]
${maskedDiagnosis}

${maskedRecordText}`
}

const str = { type: 'string' }
const idea = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'why', 'linkedItem'],
  properties: { title: str, why: str, linkedItem: str },
}
const arr = (items: object) => ({ type: 'array', items })

export const ACTIVITIES_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['topics', 'books', 'activities', 'nextYear'],
  properties: {
    topics: arr(idea),
    books: arr({ type: 'object', additionalProperties: false, required: ['title', 'author', 'why'], properties: { title: str, author: str, why: str } }),
    activities: arr(idea),
    nextYear: {
      type: 'object',
      additionalProperties: false,
      required: ['extensions', 'supplements', 'electiveInquiries'],
      properties: {
        extensions: arr(idea),
        supplements: arr(idea),
        electiveInquiries: arr({
          type: 'object',
          additionalProperties: false,
          required: ['subject', 'direction'],
          properties: { subject: str, direction: str },
        }),
      },
    },
  },
}
