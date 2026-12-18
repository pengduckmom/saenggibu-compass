// 저장소: 모든 학생 데이터는 이 브라우저의 IndexedDB에만 저장됩니다. (PRD 3장 원칙 1)
import Dexie, { type EntityTable } from 'dexie'
import type { ActivityPlan, Analysis, CounselLog, InterviewSet, Classroom, GradingSystem, Recommendation, RecordEntry, Settings, Student } from './types'

export const db = new Dexie('saenggibu-compass') as Dexie & {
  classrooms: EntityTable<Classroom, 'id'>
  students: EntityTable<Student, 'id'>
  records: EntityTable<RecordEntry, 'id'>
  analyses: EntityTable<Analysis, 'id'>
  settings: EntityTable<Settings, 'id'>
  recommendations: EntityTable<Recommendation, 'id'>
  activityPlans: EntityTable<ActivityPlan, 'id'>
  counselLogs: EntityTable<CounselLog, 'id'>
  interviewSets: EntityTable<InterviewSet, 'id'>
}

// 표 구조를 바꿀 때는 아래 version(1)을 지우지 말고 version(2)를 새로 추가합니다.
// 그래야 이미 저장된 선생님들의 데이터가 유지됩니다.
db.version(1).stores({
  classrooms: 'id, year',
  students: 'id, classroomId, [classroomId+number]',
  records: 'id, studentId, section',
  analyses: 'id, studentId, createdAt',
  settings: 'id',
})
// 2단계: 학과·계열 추천
db.version(2).stores({ recommendations: 'id, studentId, createdAt' })
// 2단계: 보완 활동 제안
db.version(3).stores({ activityPlans: 'id, studentId, createdAt' })
// 3단계: 상담 기록
db.version(4).stores({ counselLogs: 'id, studentId, date' })
// 3단계: 예상 면접 질문
db.version(5).stores({ interviewSets: 'id, studentId, createdAt' })

// 브라우저가 저장 공간이 부족할 때 데이터를 지우지 않도록 "영구 저장"을 요청합니다.
export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist()
    }
  } catch {
    // 지원하지 않는 브라우저는 그냥 넘어갑니다.
  }
}

export function newId() {
  return crypto.randomUUID()
}

/** 2025학년도 이후 입학생은 고교학점제(5등급+성취도), 그 이전은 9등급 */
export function gradingSystemFor(admissionYear: number): GradingSystem {
  return admissionYear >= 2025 ? 'rank5' : 'rank9'
}

export function defaultAdmissionYear(year: number, grade: number) {
  return year - grade + 1
}

/* ---------- 학급 ---------- */

export async function createClassroom(input: Omit<Classroom, 'id' | 'createdAt'>) {
  const id = newId()
  await db.classrooms.add({ ...input, id, createdAt: Date.now() })
  return id
}

/** 학급과 그 학급 학생의 모든 자료(학생부·분석)를 함께 지웁니다. */
export async function deleteClassroom(classroomId: string) {
  await db.transaction('rw', [db.classrooms, db.students, db.records, db.analyses, db.recommendations, db.activityPlans, db.counselLogs, db.interviewSets], async () => {
    const studentIds = await db.students.where('classroomId').equals(classroomId).primaryKeys()
    for (const sid of studentIds) await deleteStudentData(sid)
    await db.students.bulkDelete(studentIds)
    await db.classrooms.delete(classroomId)
  })
}

/* ---------- 학생 ---------- */

export async function createStudent(input: {
  classroomId: string
  number: number
  realName: string
  admissionYear: number
  desiredCareer?: string
}) {
  const id = newId()
  await db.students.add({
    ...input,
    id,
    alias: '학생A',
    gradingSystem: gradingSystemFor(input.admissionYear),
    status: 'empty',
    createdAt: Date.now(),
  })
  return id
}

async function deleteStudentData(studentId: string) {
  await db.records.where('studentId').equals(studentId).delete()
  await db.analyses.where('studentId').equals(studentId).delete()
  await db.recommendations.where('studentId').equals(studentId).delete()
  await db.activityPlans.where('studentId').equals(studentId).delete()
  await db.counselLogs.where('studentId').equals(studentId).delete()
  await db.interviewSets.where('studentId').equals(studentId).delete()
}

/** 학생과 그 학생의 학생부·분석을 함께 지웁니다. */
export async function deleteStudent(studentId: string) {
  await db.transaction('rw', [db.students, db.records, db.analyses, db.recommendations, db.activityPlans, db.counselLogs, db.interviewSets], async () => {
    await deleteStudentData(studentId)
    await db.students.delete(studentId)
  })
}

export async function isNumberTaken(classroomId: string, number: number, exceptId?: string) {
  const found = await db.students.where('[classroomId+number]').equals([classroomId, number]).first()
  return !!found && found.id !== exceptId
}

/* ---------- 설정 ---------- */

export const DEFAULT_SETTINGS: Settings = { id: 'app', apiKeys: {}, models: {}, maskWords: [] }

export async function getSettings(): Promise<Settings> {
  return (await db.settings.get('app')) ?? DEFAULT_SETTINGS
}

export async function updateSettings(patch: Partial<Omit<Settings, 'id'>>) {
  const current = await getSettings()
  await db.settings.put({ ...current, ...patch, id: 'app' })
}
