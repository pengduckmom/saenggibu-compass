// AI로 보내기 전 개인정보를 가리는 가명처리 (PRD 4.3)
// 화면 코드와 상관없는 순수 함수만 두어, 브라우저 밖에서도 시험할 수 있게 합니다.

export interface MaskContext {
  realName: string // 학생 실명
  alias: string // 가명 (예: 학생A)
  schoolName?: string
  teacherName?: string
  maskWords: string[] // 설정의 '추가로 가릴 단어'
  otherNames?: string[] // 같은 반 다른 학생 이름 (자동으로 가림)
}

export type MaskCategory = 'student' | 'school' | 'teacher' | 'personal' | 'extra'

export const MASK_CATEGORY_LABELS: Record<MaskCategory, string> = {
  student: '학생 이름',
  school: '학교명',
  teacher: '교사 이름',
  personal: '연락처·주소 등',
  extra: '추가로 가린 단어',
}

export const SCHOOL_PLACEHOLDER = '○○고'
export const TEACHER_PLACEHOLDER = '담당교사'
export const DELETED = '[삭제]'
export const HIDDEN = '[가림]'

export interface MaskResult {
  text: string
  counts: Record<MaskCategory, number>
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const REGION =
  '(?:[가-힣]+(?:특별시|광역시|특별자치시|특별자치도)|경기도|강원도|충청[남북]도|전라[남북]도|경상[남북]도|서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주|[가-힣]{2,4}시\\s+[가-힣]{1,4}(?:구|군))'

/** 개인정보 형식(주민번호·전화·이메일·주소·학번)은 내용과 상관없이 지웁니다. */
const PERSONAL_PATTERNS: RegExp[] = [
  /\d{6}\s?-\s?[1-8]\d{6}/g, // 주민등록번호
  /[\w.+-]+@[\w-]+(\.[\w-]+)+/g, // 이메일
  /(?<!\d)01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}(?!\d)/g, // 휴대전화
  /(?<!\d)0\d{1,2}[-.)]\s?\d{3,4}-\d{4}(?!\d)/g, // 일반 전화
  // 주소: 시·도(또는 ○○시 ○○구)로 시작하는 도로명·지번 주소. '연구 결과로 3개' 같은 문장은 걸리지 않게 시작을 좁혔습니다.
  new RegExp(`${REGION}\\s+(?:[가-힣]+(?:시|군|구)\\s+)?(?:[가-힣]+(?:읍|면)\\s+)?[가-힣0-9]+(?:로|길)\\s*\\d+(?:-\\d+)?(?![가-힣\\d])(?:\\s*,?\\s*\\d+동)?(?:\\s*\\d+호)?`, 'g'),
  new RegExp(`${REGION}\\s+(?:[가-힣]+(?:시|군|구)\\s+)?[가-힣0-9]+(?:동|리|가)\\s+\\d+(?:-\\d+)?(?:번지)?(?![가-힣\\d])`, 'g'),
  /(?:학번|수험번호|주민번호|생년월일)\s*[:：]?\s*[\d.\-\s]{4,}\d/g, // 이름표가 붙은 번호
]

const COMPOUND_SURNAMES = ['남궁', '황보', '제갈', '선우', '독고', '사공', '서문', '동방', '어금', '망절']

/** 성을 뺀 이름 (두 글자 이상일 때만. 한 글자 이름은 다른 낱말과 헷갈려서 쓰지 않음) */
export function givenNameOf(fullName: string) {
  const name = fullName.replace(/\s/g, '')
  const surnameLength = name.length >= 4 && COMPOUND_SURNAMES.includes(name.slice(0, 2)) ? 2 : 1
  const given = name.slice(surnameLength)
  return name.length >= 3 && given.length >= 2 ? given : ''
}

/** 받침이 있는 글자인지 (민준 → 민준이, 서연 → 서연이) */
function hasFinalConsonant(ch: string) {
  const code = ch.charCodeAt(0) - 0xac00
  return code >= 0 && code <= 11171 && code % 28 !== 0
}

/** 학교명의 다른 표기: 가상고등학교 → 가상고교, 가상고 */
export function schoolVariants(school: string) {
  const s = school.replace(/\s/g, '')
  if (!s) return []
  const out = new Set([s])
  const suffixes: [string, string[]][] = [
    ['여자고등학교', ['여자고', '여고']],
    ['고등학교', ['고교', '고']],
    ['여자중학교', ['여중']],
    ['중학교', ['중']],
  ]
  for (const [suffix, shorts] of suffixes) {
    if (s.endsWith(suffix) && s.length > suffix.length) {
      const stem = s.slice(0, -suffix.length)
      for (const short of shorts) out.add(stem + short)
      break
    }
  }
  return [...out]
}

/** 글자 사이에 띄어쓰기가 있어도 찾도록 (김 가상, 김가 상) */
const spaced = (word: string) => [...word.replace(/\s/g, '')].map(escape).join('\\s?')

/**
 * 성을 뺀 이름은 '지원'처럼 보통 낱말과 같을 수 있어서, 이름 뒤에 흔히 붙는 말이 바로 이어질 때만 가립니다.
 * (지원이는, 지원아, 지원 학생 → 가림 / 진학 지원 프로그램 → 그대로)
 */
const PARTICLES = '가|는|은|를|을|의|와|과|에게|한테|도|만|랑|이랑|야|아|님|\\s?학생|\\s?군|\\s?양'
const NAME_TAIL = `(?=(?:${PARTICLES}))`
/** 받침 있는 이름 뒤의 '이' (지원이, 지원이가) — 뒤에 조사·띄어쓰기·문장부호가 올 때 */
const NAME_I_TAIL = `이(?=(?:${PARTICLES}|[\\s,.!?)'"]|$))`

/** 가명(학생A, 에이로 읽음) 뒤 조사를 자연스럽게 맞춥니다: 학생A은 → 학생A는 */
function fixParticles(text: string, alias: string) {
  const a = escape(alias)
  return text
    .replace(new RegExp(`${a}은`, 'g'), `${alias}는`)
    .replace(new RegExp(`${a}을`, 'g'), `${alias}를`)
    .replace(new RegExp(`${a}과`, 'g'), `${alias}와`)
    .replace(new RegExp(`${a}이(?=[\\s,.!?]|$)`, 'g'), `${alias}가`)
    .replace(new RegExp(`${a}아(?=[\\s,.!?]|$)`, 'g'), alias)
}

export function pseudonymize(input: string, ctx: MaskContext): MaskResult {
  const counts: MaskResult['counts'] = { student: 0, school: 0, teacher: 0, personal: 0, extra: 0 }
  // 바꾼 자리를 잠시 특수 문자로 두어, 바꾼 말이 다음 규칙에 다시 걸리지 않게 합니다.
  const slots: string[] = []
  const hold = (placeholder: string, cat: MaskCategory) => {
    counts[cat]++
    slots.push(placeholder)
    return String.fromCharCode(0xe000 + slots.length - 1)
  }

  let text = input
  for (const re of PERSONAL_PATTERNS) text = text.replace(re, () => hold(DELETED, 'personal'))

  // 정해진 낱말: 긴 것부터 바꿔야 '가상고등학교'가 '가상고'보다 먼저 처리됩니다.
  const words: { word: string; to: string; cat: MaskCategory }[] = []
  const add = (word: string | undefined, to: string, cat: MaskCategory) => {
    const w = word?.trim()
    if (w && w.replace(/\s/g, '').length >= 2) words.push({ word: w, to, cat })
  }
  add(ctx.realName, ctx.alias, 'student')
  for (const v of schoolVariants(ctx.schoolName ?? '')) add(v, SCHOOL_PLACEHOLDER, 'school')
  add(ctx.teacherName, TEACHER_PLACEHOLDER, 'teacher')
  for (const n of ctx.otherNames ?? []) if (n.replace(/\s/g, '') !== ctx.realName.replace(/\s/g, '')) add(n, HIDDEN, 'extra')
  for (const w of ctx.maskWords) add(w, HIDDEN, 'extra')
  words.sort((a, b) => b.word.replace(/\s/g, '').length - a.word.replace(/\s/g, '').length)
  for (const { word, to, cat } of words) text = text.replace(new RegExp(spaced(word), 'g'), () => hold(to, cat))

  // 성을 뺀 이름 (가상이는, 가상아 → 학생A는, 학생A)
  const given = givenNameOf(ctx.realName)
  if (given) {
    const g = escape(given)
    const re = hasFinalConsonant(given.at(-1)!)
      ? new RegExp(`(?<![가-힣])${g}(?:${NAME_I_TAIL}|${NAME_TAIL})`, 'g')
      : new RegExp(`(?<![가-힣])${g}${NAME_TAIL}`, 'g')
    // '지원이 발표함'의 '이'는 주격 조사이므로 '학생A가'로 바꿉니다.
    text = text.replace(re, (m: string, offset: number, all: string) =>
      hold(ctx.alias, 'student') + (m.endsWith('이') && m !== given && /\s/.test(all[offset + m.length] ?? '') ? '가' : ''),
    )
  }

  text = text.replace(/[\ue000-\uf8ff]/g, (ch) => slots[ch.charCodeAt(0) - 0xe000] ?? ch)
  return { text: fixParticles(text, ctx.alias), counts }
}

/** AI 응답 속 가명을 교사 화면에서만 실명으로 되돌립니다. */
export function restoreName(text: string, ctx: Pick<MaskContext, 'realName' | 'alias'>) {
  const batchim = hasFinalConsonant(ctx.realName.trim().at(-1) ?? '')
  const pairs: Record<string, string> = batchim ? { 는: '은', 가: '이', 를: '을', 와: '과' } : {}
  return text.replace(new RegExp(`${escape(ctx.alias)}(는|가|를|와)?`, 'g'), (_, p?: string) => ctx.realName + (p ? (pairs[p] ?? p) : ''))
}

/** 가명처리 뒤에도 실명이 남았는지 마지막으로 확인합니다. (남아 있으면 전송을 막음) */
export function findLeaks(text: string, ctx: MaskContext) {
  const compact = text.replace(/\s/g, '')
  const leaks: string[] = []
  const name = ctx.realName.replace(/\s/g, '')
  if (name.length >= 2 && compact.includes(name)) leaks.push(ctx.realName)
  const school = ctx.schoolName?.replace(/\s/g, '')
  if (school && school.length >= 2 && compact.includes(school)) leaks.push(ctx.schoolName!)
  return leaks
}

/** 미리보기에서 가린 자리를 눈에 띄게 표시하기 위한 목록 */
export function placeholdersOf(ctx: Pick<MaskContext, 'alias'>) {
  return [ctx.alias, SCHOOL_PLACEHOLDER, TEACHER_PLACEHOLDER, DELETED, HIDDEN]
}
