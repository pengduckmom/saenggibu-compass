// 반 전체 학생부 CSV 일괄 업로드 (PRD 4.2)
// 열: 번호, 이름, 영역, 학년, 과목, 성취도, 등급, 학점, 내용
import Papa from 'papaparse'
import type { DraftEntry } from '../records'
import type { RecordSection } from '../types'

export const CSV_COLUMNS = ['번호', '이름', '영역', '학년', '과목', '성취도', '등급', '학점', '내용'] as const

/** CSV '영역' 칸에 쓸 수 있는 말 */
export const CSV_SECTION_WORDS: { section: RecordSection; words: string[] }[] = [
  { section: 'attendance', words: ['출결', '출결상황'] },
  { section: 'autonomy', words: ['자율', '자율활동', '자율자치', '자율자치활동', '자치'] },
  { section: 'club', words: ['동아리', '동아리활동'] },
  { section: 'career', words: ['진로', '진로활동'] },
  { section: 'volunteer', words: ['봉사', '봉사활동'] },
  { section: 'subject', words: ['교과', '세특', '교과세특', '과목', '교과학습발달상황'] },
  { section: 'reading', words: ['독서', '독서활동'] },
  { section: 'behavior', words: ['행특', '행동특성', '종합의견', '행동특성및종합의견'] },
]

export interface CsvStudentRows {
  number: number
  name: string
  entries: DraftEntry[]
}

export interface CsvParseResult {
  students: CsvStudentRows[]
  errors: string[]
  rowCount: number
}

/** 엑셀에서 저장한 CSV는 한글이 EUC-KR(CP949)인 경우가 많아, UTF-8이 아니면 EUC-KR로 읽습니다. */
export async function readCsvFile(file: File): Promise<string> {
  const buf = await file.arrayBuffer()
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, '')
  } catch {
    return new TextDecoder('euc-kr').decode(buf)
  }
}

function sectionOf(word: string): RecordSection | undefined {
  const w = word.replace(/[\s·ㆍ.()]/g, '')
  return CSV_SECTION_WORDS.find((s) => s.words.includes(w))?.section
}

export function parseCsv(text: string, defaultGrade: number): CsvParseResult {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.replace(/\s/g, ''),
  })
  const errors: string[] = []
  const fields = parsed.meta.fields ?? []
  const missing = ['번호', '영역', '내용'].filter((c) => !fields.includes(c))
  if (missing.length) {
    return {
      students: [],
      rowCount: 0,
      errors: [`CSV 첫 줄(제목 줄)에 ${missing.join(', ')} 열이 없습니다. 양식 파일을 내려받아 같은 제목으로 만들어 주세요.`],
    }
  }

  const byNumber = new Map<number, CsvStudentRows>()
  parsed.data.forEach((row, i) => {
    const line = i + 2 // 제목 줄이 1번째 줄
    const get = (c: string) => (row[c] ?? '').trim()
    const number = Number(get('번호'))
    if (!Number.isInteger(number) || number < 1 || number > 99) return errors.push(`${line}번째 줄: 번호 "${get('번호')}"가 올바르지 않습니다.`)
    const section = sectionOf(get('영역'))
    if (!section) return errors.push(`${line}번째 줄: 영역 "${get('영역')}"을 알 수 없습니다. (예: 출결, 자율, 동아리, 진로, 봉사, 교과, 독서, 행특)`)
    const gradeText = get('학년')
    const grade = gradeText ? Number(gradeText.replace(/학년/, '')) : defaultGrade
    if (![1, 2, 3].includes(grade)) return errors.push(`${line}번째 줄: 학년 "${gradeText}"가 올바르지 않습니다. 1, 2, 3 중 하나로 써 주세요.`)
    const subjectName = get('과목')
    if (section === 'subject' && !subjectName) return errors.push(`${line}번째 줄: 교과 영역은 과목 칸을 채워야 합니다.`)

    const student = byNumber.get(number) ?? { number, name: '', entries: [] }
    const name = get('이름')
    if (name && student.name && student.name !== name)
      return errors.push(`${line}번째 줄: ${number}번 이름이 앞줄(${student.name})과 다릅니다(${name}).`)
    if (name) student.name = name

    // 같은 학생·학년·영역(교과는 과목)이 여러 줄이면 내용을 이어 붙입니다.
    const same = student.entries.find(
      (e) => e.grade === grade && e.section === section && (section !== 'subject' || e.subjectName === subjectName),
    )
    const content = get('내용')
    if (same) same.content = [same.content, content].filter(Boolean).join('\n')
    else
      student.entries.push({
        grade,
        section,
        subjectName: section === 'subject' ? subjectName : undefined,
        achievement: get('성취도').toUpperCase() || undefined,
        rank: get('등급') || undefined,
        credits: get('학점') || undefined,
        content,
      })
    byNumber.set(number, student)
  })

  for (const e of parsed.errors.slice(0, 5)) errors.push(`${(e.row ?? 0) + 2}번째 줄: CSV 형식 오류 (${e.message})`)
  return { students: [...byNumber.values()].sort((a, b) => a.number - b.number), errors, rowCount: parsed.data.length }
}

/** 양식 파일 (엑셀에서 한글이 깨지지 않도록 BOM을 붙임). 예시는 가상의 학생입니다. */
export function csvTemplate(): Blob {
  const rows = [
    CSV_COLUMNS.join(','),
    '1,김예시,출결,1,,,,,"결석 0, 지각 0, 조퇴 0, 결과 0 (개근)"',
    '1,김예시,자율,1,,,,,학급 자치회 서기로 회의록을 정리함.',
    '1,김예시,동아리,1,,,,,(과학탐구반) 실험을 설계하고 보고서를 작성함.',
    '1,김예시,진로,1,,,,,간호사를 희망하며 직업 체험에 참여함.',
    '1,김예시,교과,1,공통국어1,A,2,4,비문학 지문의 논지를 구조화하여 발표함.',
    '1,김예시,행특,1,,,,,성실하고 배려심이 깊음.',
  ]
  return new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' })
}
