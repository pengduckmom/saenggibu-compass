// 학생부 기록 저장·병합. 네 가지 입력 방식(폼·붙여넣기·PDF·CSV)이 모두 이 함수들을 거쳐 같은 구조로 저장됩니다. (PRD 4.2)
import { db, newId } from './db'
import type { RecordEntry, RecordSection, Student } from './types'

/** 입력 화면과 보고서에서 쓰는 영역 순서 */
export const SECTION_ORDER: RecordSection[] = [
  'attendance',
  'autonomy',
  'club',
  'career',
  'volunteer',
  'subject',
  'reading',
  'behavior',
]

/** 저장 전 기록 (학생·학년도는 저장할 때 채움) */
export type DraftEntry = Omit<RecordEntry, 'id' | 'studentId' | 'schoolYear'>

export function normalizeSubject(name?: string) {
  return (name ?? '').replace(/\s+/g, '').trim()
}

/** 같은 학년·영역(교과는 과목까지)이면 같은 칸으로 봅니다. */
export function entryKey(e: Pick<RecordEntry, 'grade' | 'section' | 'subjectName'>) {
  return e.section === 'subject' ? `${e.grade}|subject|${normalizeSubject(e.subjectName)}` : `${e.grade}|${e.section}`
}

export function schoolYearOf(student: Pick<Student, 'admissionYear'>, grade: number) {
  return student.admissionYear + grade - 1
}

function hasContent(e: DraftEntry) {
  return !!(e.content.trim() || e.achievement?.trim() || e.rank?.trim() || e.credits?.trim())
}

/**
 * 가져온 기록을 기존 학생부에 합칩니다. 같은 칸이 이미 있으면 새 내용으로 바꾸고, 없으면 추가합니다.
 * (붙여넣기·PDF·CSV에서 사용)
 */
export async function mergeEntries(studentId: string, drafts: DraftEntry[]) {
  let added = 0
  let updated = 0
  await db.transaction('rw', [db.students, db.records], async () => {
    const student = await db.students.get(studentId)
    if (!student) throw new Error('학생을 찾을 수 없습니다.')
    const existing = await db.records.where('studentId').equals(studentId).toArray()
    const byKey = new Map(existing.map((e) => [entryKey(e), e]))

    let nextOrder = existing.reduce((m, e) => Math.max(m, e.order ?? 0), 0) + 1
    for (const d of drafts.filter(hasContent)) {
      const key = entryKey(d)
      const found = byKey.get(key)
      if (found) {
        const patch = { ...d, content: d.content.trim() }
        await db.records.update(found.id, patch)
        byKey.set(key, { ...found, ...patch })
        updated++
      } else {
        const entry: RecordEntry = {
          ...d,
          content: d.content.trim(),
          id: newId(),
          studentId,
          schoolYear: schoolYearOf(student, d.grade),
          order: nextOrder++,
        }
        await db.records.add(entry)
        byKey.set(key, entry)
        added++
      }
    }
    await refreshStatus(student)
  })
  return { added, updated }
}

/** 항목별 입력 폼: 한 학년의 기록을 통째로 바꿔 저장합니다. 비어 있는 칸은 지웁니다. */
export async function replaceGradeEntries(studentId: string, grade: number, drafts: DraftEntry[]) {
  await db.transaction('rw', [db.students, db.records], async () => {
    const student = await db.students.get(studentId)
    if (!student) throw new Error('학생을 찾을 수 없습니다.')
    await db.records.where('studentId').equals(studentId).filter((e) => e.grade === grade).delete()
    const entries: RecordEntry[] = drafts.filter(hasContent).map((d, i) => ({
      ...d,
      content: d.content.trim(),
      subjectName: d.subjectName?.trim() || undefined,
      grade,
      id: newId(),
      studentId,
      schoolYear: schoolYearOf(student, grade),
      order: i,
    }))
    await db.records.bulkAdd(entries)
    await refreshStatus(student)
  })
}

/** 기록이 생기면 '미입력' → '입력 완료', 모두 지우면 '미입력'으로. AI 분석·확정 상태는 유지합니다. */
async function refreshStatus(student: Student) {
  const count = await db.records.where('studentId').equals(student.id).count()
  if (count === 0 && student.status !== 'empty') await db.students.update(student.id, { status: 'empty' })
  if (count > 0 && student.status === 'empty') await db.students.update(student.id, { status: 'entered' })
}

/** 입력 순서대로 정렬 (order가 없으면 과목명 순) */
export function sortEntries(entries: RecordEntry[]) {
  return [...entries].sort(
    (a, b) => a.grade - b.grade || (a.order ?? 0) - (b.order ?? 0) || (a.subjectName ?? '').localeCompare(b.subjectName ?? '', 'ko'),
  )
}
