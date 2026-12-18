// AI로 보낼 학생 자료를 만듭니다: 학생부를 영역별로 정리한 뒤 가명처리합니다. (PRD 4.3, 9장)
// 실제 분석(다음 작업)과 'AI로 보낼 내용 보기'가 모두 이 함수를 써서, 미리보기와 실제 전송 내용이 같습니다.
import { db, getSettings } from './db'
import { GRADING_LABELS, SECTION_LABELS } from './labels'
import { findLeaks, pseudonymize, type MaskContext, type MaskResult } from './pseudonymize'
import { SECTION_ORDER, sortEntries } from './records'
import type { Classroom, RecordEntry, Student } from './types'

/** 학생부를 학년 → 영역 순서로 읽기 쉬운 글로 정리합니다. (가명처리 전) */
export function buildRecordText(student: Student, classroom: Classroom, entries: RecordEntry[]) {
  const lines: string[] = [
    `[학생 정보] 현재 ${classroom.grade}학년, 희망 진로: ${student.desiredCareer?.trim() || '미정'}, 성적 체계: ${GRADING_LABELS[student.gradingSystem]}`,
    '',
    '[학생부]',
  ]
  const sorted = sortEntries(entries)
  const grades = [...new Set(sorted.map((e) => e.grade))].sort()
  for (const grade of grades) {
    lines.push('', `■ ${grade}학년`)
    for (const section of SECTION_ORDER) {
      const items = sorted.filter((e) => e.grade === grade && e.section === section)
      if (!items.length) continue
      if (section === 'subject') {
        lines.push(`- ${SECTION_LABELS.subject}`)
        for (const e of items) {
          const meta = [e.achievement && `성취도 ${e.achievement}`, e.rank && `등급 ${e.rank}`, e.credits && `학점 ${e.credits}`]
            .filter(Boolean)
            .join(', ')
          lines.push(`  · ${e.subjectName ?? '과목명 없음'}${meta ? ` (${meta})` : ''}: ${oneLine(e.content) || '(세특 없음)'}`)
        }
      } else {
        for (const e of items) lines.push(`- ${SECTION_LABELS[section]}: ${oneLine(e.content)}`)
      }
    }
  }
  return lines.join('\n')
}

const oneLine = (s: string) => s.replace(/\s*\n\s*/g, ' / ').trim()

export interface PreparedInput extends MaskResult {
  ctx: MaskContext
  entryCount: number
  leaks: string[] // 가명처리 뒤에도 남은 실명·학교명 (있으면 전송하지 않음)
}

/** 학생 한 명의 AI 전송용 자료를 만듭니다. */
export async function prepareAiInput(studentId: string): Promise<PreparedInput> {
  const student = await db.students.get(studentId)
  if (!student) throw new Error('학생을 찾을 수 없습니다.')
  const classroom = await db.classrooms.get(student.classroomId)
  if (!classroom) throw new Error('학급을 찾을 수 없습니다.')
  const [entries, classmates, settings] = await Promise.all([
    db.records.where('studentId').equals(studentId).toArray(),
    db.students.where('classroomId').equals(student.classroomId).toArray(),
    getSettings(),
  ])
  const ctx: MaskContext = {
    realName: student.realName,
    alias: student.alias,
    schoolName: settings.schoolName,
    teacherName: settings.teacherName,
    maskWords: settings.maskWords,
    otherNames: classmates.filter((s) => s.id !== student.id).map((s) => s.realName),
  }
  const result = pseudonymize(buildRecordText(student, classroom, entries), ctx)
  return { ...result, ctx, entryCount: entries.length, leaks: findLeaks(result.text, ctx) }
}
