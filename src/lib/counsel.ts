// 상담 기록 공통 (PRD 4.9)
import { db } from './db'
import type { CounselType } from './types'

export const COUNSEL_TYPE_LABELS: Record<CounselType, string> = { student: '학생 상담', parent: '학부모 상담', phone: '전화 상담' }

/** 최신순 상담 기록 */
export const counselLogsOf = (studentId: string) => db.counselLogs.where('studentId').equals(studentId).reverse().sortBy('date')
