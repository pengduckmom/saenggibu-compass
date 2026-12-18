// 백업 내보내기·불러오기·전체 삭제 (PRD 4.12). API 키는 절대 백업 파일에 넣지 않습니다.
import { db, getSettings, updateSettings } from './db'
import type { ActivityPlan, Analysis, CounselLog, InterviewSet, CriteriaItem, Classroom, Recommendation, RecordEntry, Settings, Student } from './types'

const APP = 'saenggibu-compass'
const FORMAT = 1
export const BACKUP_REMIND_DAYS = 14
const DAY = 24 * 60 * 60 * 1000

/** 백업에 넣는 설정: API 키·AI 선택처럼 컴퓨터마다 따로 정하는 것은 뺍니다. */
type BackupSettings = Pick<Settings, 'teacherName' | 'schoolName' | 'maskWords' | 'customCriteria' | 'hiddenCriteria'>

export interface BackupFile {
  app: typeof APP
  format: number
  exportedAt: number
  data: {
    classrooms: Classroom[]
    students: Student[]
    records: RecordEntry[]
    analyses: Analysis[]
    recommendations?: Recommendation[] // 2단계부터 (이전 백업에는 없음)
    activityPlans?: ActivityPlan[]
    counselLogs?: CounselLog[] // 3단계부터
    interviewSets?: InterviewSet[]
    settings: BackupSettings
  }
}

export interface BackupSummary {
  exportedAt: number
  classrooms: number
  students: number
  records: number
  analyses: number
}

const ymd = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export async function buildBackup(): Promise<BackupFile> {
  const [classrooms, students, records, analyses, settings] = await Promise.all([
    db.classrooms.toArray(),
    db.students.toArray(),
    db.records.toArray(),
    db.analyses.toArray(),
    getSettings(),
  ])
  const recommendations = await db.recommendations.toArray()
  const activityPlans = await db.activityPlans.toArray()
  const counselLogs = await db.counselLogs.toArray()
  const interviewSets = await db.interviewSets.toArray()
  return {
    app: APP,
    format: FORMAT,
    exportedAt: Date.now(),
    data: {
      classrooms,
      students,
      records,
      analyses,
      recommendations,
      activityPlans,
      counselLogs,
      interviewSets,
      settings: {
        teacherName: settings.teacherName,
        schoolName: settings.schoolName,
        maskWords: settings.maskWords,
        customCriteria: settings.customCriteria ?? [],
        hiddenCriteria: settings.hiddenCriteria ?? [],
      },
    },
  }
}

/** 백업 파일을 내려받고 마지막 백업일을 기록합니다. */
export async function exportBackup() {
  const backup = await buildBackup()
  const blob = new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `생기부나침반_백업_${ymd(backup.exportedAt)}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  await updateSettings({ lastBackupAt: backup.exportedAt })
  return summaryOf(backup)
}

export function summaryOf(b: BackupFile): BackupSummary {
  return {
    exportedAt: b.exportedAt,
    classrooms: b.data.classrooms.length,
    students: b.data.students.length,
    records: b.data.records.length,
    analyses: b.data.analyses.length,
  }
}

export class BackupFormatError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const hasIds = (a: unknown): a is { id: string }[] => Array.isArray(a) && a.every((x) => isObj(x) && typeof x.id === 'string')

/** 고른 파일이 이 앱의 백업 파일인지 확인합니다. */
export function parseBackup(text: string): BackupFile {
  let raw: unknown
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new BackupFormatError('백업 파일을 읽지 못했습니다. ‘생기부나침반_백업_날짜.json’ 파일을 골라 주세요.')
  }
  if (!isObj(raw) || raw.app !== APP || !isObj(raw.data))
    throw new BackupFormatError('생기부 나침반에서 만든 백업 파일이 아닙니다.')
  if (typeof raw.format !== 'number' || raw.format > FORMAT)
    throw new BackupFormatError('더 새로운 버전에서 만든 백업 파일입니다. 이 앱을 새로 고침(Ctrl+F5)한 뒤 다시 시도해 주세요.')
  const d = raw.data
  for (const key of ['classrooms', 'students', 'records', 'analyses'] as const)
    if (!hasIds(d[key])) throw new BackupFormatError('백업 파일 내용이 손상되었습니다. 다른 백업 파일을 골라 주세요.')

  // 연결이 끊긴 자료(지워진 학생의 기록 등)는 빼고 불러옵니다.
  const classrooms = d.classrooms as Classroom[]
  const classIds = new Set(classrooms.map((c) => c.id))
  const students = (d.students as Student[]).filter((s) => classIds.has(s.classroomId))
  const studentIds = new Set(students.map((s) => s.id))
  const settings = isObj(d.settings) ? d.settings : {}

  return {
    app: APP,
    format: raw.format,
    exportedAt: typeof raw.exportedAt === 'number' ? raw.exportedAt : 0,
    data: {
      classrooms,
      students,
      records: (d.records as RecordEntry[]).filter((r) => studentIds.has(r.studentId)),
      analyses: (d.analyses as Analysis[]).filter((a) => studentIds.has(a.studentId)),
      recommendations: hasIds(d.recommendations)
        ? (d.recommendations as Recommendation[]).filter((r) => studentIds.has(r.studentId))
        : [],
      interviewSets: hasIds(d.interviewSets) ? (d.interviewSets as InterviewSet[]).filter((r) => studentIds.has(r.studentId)) : [],
      counselLogs: hasIds(d.counselLogs) ? (d.counselLogs as CounselLog[]).filter((r) => studentIds.has(r.studentId)) : [],
      activityPlans: hasIds(d.activityPlans) ? (d.activityPlans as ActivityPlan[]).filter((r) => studentIds.has(r.studentId)) : [],
      settings: {
        teacherName: typeof settings.teacherName === 'string' ? settings.teacherName : undefined,
        schoolName: typeof settings.schoolName === 'string' ? settings.schoolName : undefined,
        maskWords: Array.isArray(settings.maskWords) ? settings.maskWords.filter((w): w is string => typeof w === 'string') : [],
        customCriteria: Array.isArray(settings.customCriteria)
          ? (settings.customCriteria as CriteriaItem[]).filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string')
          : [],
        hiddenCriteria: Array.isArray(settings.hiddenCriteria) ? settings.hiddenCriteria.filter((w): w is string => typeof w === 'string') : [],
      },
    },
  }
}

/**
 * 백업으로 지금 자료를 모두 바꿉니다. (합치지 않고 통째로 바꿈)
 * 이 컴퓨터의 API 키·AI 선택은 그대로 둡니다.
 */
export async function restoreBackup(b: BackupFile) {
  await db.transaction('rw', [db.classrooms, db.students, db.records, db.analyses, db.recommendations, db.activityPlans, db.counselLogs, db.interviewSets, db.settings], async () => {
    await Promise.all([db.classrooms.clear(), db.students.clear(), db.records.clear(), db.analyses.clear(), db.recommendations.clear(), db.activityPlans.clear(), db.counselLogs.clear(), db.interviewSets.clear()])
    await db.classrooms.bulkAdd(b.data.classrooms)
    await db.students.bulkAdd(b.data.students)
    await db.records.bulkAdd(b.data.records)
    await db.analyses.bulkAdd(b.data.analyses)
    await db.recommendations.bulkAdd(b.data.recommendations ?? [])
    await db.activityPlans.bulkAdd(b.data.activityPlans ?? [])
    await db.counselLogs.bulkAdd(b.data.counselLogs ?? [])
    await db.interviewSets.bulkAdd(b.data.interviewSets ?? [])
    const current = await getSettings()
    await db.settings.put({
      ...current,
      ...b.data.settings,
      id: 'app',
      onboardingDone: true,
      lastBackupAt: b.exportedAt || current.lastBackupAt,
    })
  })
}

/** 이 브라우저의 모든 자료(학급·학생·학생부·분석·설정·API 키)를 지웁니다. */
export async function deleteEverything() {
  await db.transaction('rw', [db.classrooms, db.students, db.records, db.analyses, db.recommendations, db.activityPlans, db.counselLogs, db.interviewSets, db.settings], async () => {
    await Promise.all([db.classrooms.clear(), db.students.clear(), db.records.clear(), db.analyses.clear(), db.recommendations.clear(), db.activityPlans.clear(), db.counselLogs.clear(), db.interviewSets.clear(), db.settings.clear()])
  })
}

/**
 * 홈 화면 백업 알림이 필요한지: 학생 자료가 있고, 마지막 백업(없으면 처음 학급을 만든 날)에서 14일이 지났으면 알립니다.
 * 돌려주는 값은 지난 날수, 알릴 필요가 없으면 null.
 */
export function backupDueDays(settings: Settings, classrooms: Classroom[], studentCount: number, now = Date.now()) {
  if (studentCount === 0 || classrooms.length === 0) return null
  const since = settings.lastBackupAt ?? Math.min(...classrooms.map((c) => c.createdAt))
  const days = Math.floor((now - since) / DAY)
  return days >= BACKUP_REMIND_DAYS ? days : null
}
