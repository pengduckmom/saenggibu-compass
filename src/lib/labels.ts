// 화면에 보이는 교사 용어 모음 (PRD 3장 원칙 5)
import type { GradingSystem, RecordSection, StudentStatus } from './types'

export const STATUS_LABELS: Record<StudentStatus, string> = {
  empty: '미입력',
  entered: '입력 완료',
  analyzed: 'AI 분석됨',
  confirmed: '교사 확정',
}

export const GRADING_LABELS: Record<GradingSystem, string> = {
  rank9: '9등급 상대평가',
  rank5: '5등급 + 성취도(A~E)',
}

export const SECTION_LABELS: Record<RecordSection, string> = {
  attendance: '출결',
  autonomy: '자율·자치활동',
  club: '동아리활동',
  career: '진로활동',
  volunteer: '봉사활동',
  subject: '세특(교과)',
  reading: '독서',
  behavior: '행특',
}

export const LEVEL_LABELS = { 1: '매우 우수', 2: '우수', 3: '보통', 4: '보완 필요' } as const

export function classroomTitle(c: { year: number; grade: number; classNo: number }) {
  return `${c.year}학년도 ${c.grade}학년 ${c.classNo}반`
}
