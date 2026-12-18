// 붙여넣은 학생부 글(또는 PDF에서 뽑은 글)을 영역별로 자동 분류합니다. (PRD 4.2)
// NEIS 출력물은 학교·학년도마다 모양이 조금씩 달라서 완벽하지 않습니다. 그래서 결과는 언제나
// "초안"으로 보여 주고, 선생님이 확인·수정한 뒤에 저장합니다. 인적·학적사항은 읽지 않고 버립니다.
import type { RecordSection } from '../types'

export interface ParsedItem {
  id: string
  grade: number
  section: RecordSection
  subjectName?: string
  achievement?: string
  rank?: string
  credits?: string
  content: string
}

export interface ParseResult {
  items: ParsedItem[]
  /** 영역 제목을 하나도 찾지 못해 통째로 한 칸에 넣은 경우 */
  unclassified: boolean
  /** 인적·학적사항 등 일부러 버린 부분이 있었는지 */
  skippedPersonal: boolean
}

type Block = RecordSection | 'creative' | 'skip' | 'personal'

// 영역 제목 (앞의 "6." 같은 번호는 있어도 되고 없어도 됨)
const HEADINGS: { re: RegExp; block: Block }[] = [
  { re: /인적\s*[·ㆍ.]?\s*학적\s*사항/, block: 'personal' },
  { re: /출\s*결\s*상\s*황/, block: 'attendance' },
  { re: /수\s*상\s*경\s*력|자\s*격\s*증\s*(및\s*인증)?\s*취득/, block: 'skip' },
  { re: /창의적\s*체험\s*활동\s*상황/, block: 'creative' },
  { re: /봉사\s*활동\s*실적/, block: 'volunteer' },
  { re: /교과\s*학습\s*발달\s*상황/, block: 'subject' },
  { re: /독서\s*활동\s*상황/, block: 'reading' },
  { re: /행동\s*특성\s*및\s*종합\s*의견/, block: 'behavior' },
]

// 창체 안의 세부 영역
const CREATIVE_AREAS: { re: RegExp; section: RecordSection }[] = [
  { re: /^자율\s*[·ㆍ.]?\s*(자치\s*)?활동/, section: 'autonomy' },
  { re: /^동아리\s*활동/, section: 'club' },
  { re: /^진로\s*활동/, section: 'career' },
  { re: /^봉사\s*활동/, section: 'volunteer' },
]

const NOISE = [
  /^\d+\s*\/\s*\d+$/, // 쪽 번호 1/5
  /^-\s*\d+\s*-$/, // - 3 -
  /^(학년|학기|영역|시간|특기사항|교과|과목|단위수|학점|원점수|성취도|석차등급|비고|수강자수|과목평균|표준편차|\s)+$/, // 표 머리글
]

let counter = 0
const uid = () => `p${Date.now().toString(36)}${(counter++).toString(36)}`

export function parseRecordText(raw: string, defaultGrade: number): ParseResult {
  const lines = raw
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.replace(/[ \t\u00a0]+/g, ' ').trim())
    .filter((l) => l && !NOISE.some((re) => re.test(l)))

  const items: ParsedItem[] = []
  let block: Block | null = null
  let grade = defaultGrade
  let current: ParsedItem | null = null
  let foundHeading = false
  let skippedPersonal = false
  let inSubjectDetail = false // 교과 블록 안에서 "세부능력 및 특기사항" 부분인지
  const gradeRows = new Map<string, { achievement: string[]; rank: string[]; credits: string[] }>()

  const flush = () => {
    if (current && current.content.trim()) items.push(current)
    current = null
  }
  const start = (section: RecordSection, extra: Partial<ParsedItem> = {}) => {
    flush()
    current = { id: uid(), grade, section, content: '', ...extra }
  }
  const append = (text: string) => {
    if (!text) return
    if (!current) {
      if (!block || block === 'skip' || block === 'personal' || block === 'creative') return
      if (block === 'subject') return // 과목명을 모르는 세특 줄은 버리지 않고 아래에서 따로 처리
      start(block)
    }
    current!.content += (current!.content ? ' ' : '') + text
  }

  for (const line of lines) {
    // 1) 영역 제목
    const heading = line.length <= 40 ? HEADINGS.find((h) => h.re.test(line)) : undefined
    if (heading && !(block === 'behavior' && heading.block === 'behavior' && /^학년/.test(line))) {
      flush()
      foundHeading = true
      block = heading.block
      inSubjectDetail = false
      grade = defaultGrade
      if (block === 'personal') skippedPersonal = true
      continue
    }
    if (block === 'personal' || block === 'skip') continue
    if (/^학년\s+\S/.test(line) && !/[.다함음]$/.test(line)) continue // 표 머리글 줄 (학년 수업일수 …)

    // 2) 학년 표시: "[2학년]", "2학년", 또는 표의 첫 칸 "2 "
    const gradeMark = line.match(/^\[?\s*([1-3])\s*학년\s*\]?\s*(.*)$/)
    const tableRow =
      gradeMark || block === 'subject' ? null : line.match(block === 'attendance' || block === 'volunteer' ? /^([1-3])\s+(.+)$/ : /^([1-3])\s+(\D.*)$/)
    let rest = line
    if (gradeMark) {
      grade = Number(gradeMark[1])
      rest = gradeMark[2]
      if (block !== 'creative' && block !== 'subject') flush()
      if (block === 'subject') {
        flush()
        inSubjectDetail = false
      }
      if (!rest) continue
    } else if (tableRow) {
      grade = Number(tableRow[1])
      rest = tableRow[2]
      if (block !== 'creative') flush()
    }

    // 3) 영역별 처리
    if (block === 'creative') {
      const area = CREATIVE_AREAS.find((a) => a.re.test(rest))
      if (area) {
        // "동아리활동 34 (과학탐구반)..." → 시간 숫자는 떼어 냄
        const body = rest.replace(area.re, '').replace(/^\s*\d+(\.\d+)?\s*(시간)?\s*/, '').trim()
        start(area.section)
        append(body)
      } else append(rest)
      continue
    }

    if (block === 'subject') {
      if (/세부\s*능력\s*및\s*특기\s*사항/.test(rest)) {
        flush()
        inSubjectDetail = true
        continue
      }
      if (!inSubjectDetail) {
        collectGradeRow(rest, grade, gradeRows)
        continue
      }
      const subj = rest.match(/^(?:\(\s*[12]\s*학기\s*\)\s*)?([^:：]{1,25}?)\s*[:：]\s*(.*)$/)
      if (subj && /[가-힣A-Za-zⅠⅡ]/.test(subj[1]) && !/[.,。]/.test(subj[1])) {
        const name = subj[1].replace(/\(\s*[12]\s*학기\s*\)/g, '').trim()
        const same = items.find((i) => i.section === 'subject' && i.grade === grade && i.subjectName === name)
        flush()
        if (same) {
          // 1·2학기로 나뉜 같은 과목은 한 칸으로 합칩니다.
          items.splice(items.indexOf(same), 1)
          current = same
          append(subj[2])
        } else {
          start('subject', { subjectName: name })
          append(subj[2])
        }
      } else if (current) append(rest)
      else start('subject', { subjectName: '(과목명 확인 필요)', content: rest })
      continue
    }

    if (!block) {
      // 제목 없이 붙여넣은 글: 일단 모아 두었다가 아래에서 한 칸으로
      append(rest)
      continue
    }
    append(rest)
  }
  flush()

  // 교과 성적표 줄에서 찾은 성취도·등급·학점을 세특 과목에 붙입니다.
  for (const item of items) {
    if (item.section !== 'subject' || !item.subjectName) continue
    const g = gradeRows.get(`${item.grade}|${item.subjectName.replace(/\s/g, '')}`)
    if (!g) continue
    item.achievement = unique(g.achievement).join('/') || undefined
    item.rank = unique(g.rank).join('/') || undefined
    item.credits = unique(g.credits).join('/') || undefined
  }

  if (!foundHeading) {
    const content = lines.join('\n')
    return {
      items: content ? [{ id: uid(), grade: defaultGrade, section: 'autonomy', content }] : [],
      unclassified: true,
      skippedPersonal: false,
    }
  }
  return { items: combineSameCell(items), unclassified: false, skippedPersonal }
}

/** 봉사 실적처럼 여러 줄로 나뉜 같은 칸(같은 학년·영역·과목)은 한 칸으로 합칩니다. */
function combineSameCell(items: ParsedItem[]) {
  const out: ParsedItem[] = []
  const byKey = new Map<string, ParsedItem>()
  for (const item of items) {
    const key = `${item.grade}|${item.section}|${item.subjectName ?? ''}`
    const found = byKey.get(key)
    if (found) found.content += (item.section === 'volunteer' || item.section === 'attendance' ? '\n' : ' ') + item.content
    else {
      byKey.set(key, item)
      out.push(item)
    }
  }
  return out
}

/** "1 국어 공통국어1 4 90/70.5(15.2) A(300) 2" 같은 성적표 줄에서 과목·학점·성취도·등급을 뽑습니다. */
function collectGradeRow(line: string, grade: number, rows: Map<string, { achievement: string[]; rank: string[]; credits: string[] }>) {
  const m = line.match(/^(?:[12]\s+)?(\S+)\s+(\S+)\s+(\d{1,2})\s+(.*)$/)
  if (!m) return
  const [, , subject, credits, tail] = m
  if (!/[가-힣]/.test(subject)) return
  const achievement = tail.match(/(?:^|\s)([A-E])(?:\s*\(\s*\d+\s*\))?(?=\s|$)/)?.[1]
  const rank = tail.match(/\s([1-9])\s*$/)?.[1]
  const key = `${grade}|${subject.replace(/\s/g, '')}`
  const entry = rows.get(key) ?? { achievement: [], rank: [], credits: [] }
  if (achievement) entry.achievement.push(achievement)
  if (rank) entry.rank.push(rank)
  entry.credits.push(credits)
  rows.set(key, entry)
}

function unique(list: string[]) {
  return [...new Set(list)]
}
