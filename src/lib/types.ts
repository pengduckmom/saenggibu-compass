// PRD 8장 데이터 구조. 2·3단계 표(추천, 보완 활동, 상담 등)는 해당 단계에서 추가합니다.

export type GradingSystem = 'rank9' | 'rank5'
export type StudentStatus = 'empty' | 'entered' | 'analyzed' | 'confirmed'
export type ItemState = 'draft' | 'confirmed'
export type AiProvider = 'gemini' | 'claude' | 'openai'
export type Competency = 'academic' | 'career' | 'community' | 'custom'

export type RecordSection =
  | 'attendance'
  | 'autonomy'
  | 'club'
  | 'career'
  | 'volunteer'
  | 'subject'
  | 'reading'
  | 'behavior'

export interface Classroom {
  id: string
  year: number // 학년도
  grade: number // 학년 1~3
  classNo: number // 반
  admissionYear: number // 입학연도 (학생 추가 시 기본값)
  createdAt: number
}

export interface Student {
  id: string
  classroomId: string
  number: number // 번호
  realName: string // 교사 화면 전용. AI로 절대 보내지 않음
  alias: string // AI 전송용 가명 "학생A"
  admissionYear: number
  gradingSystem: GradingSystem
  desiredCareer?: string
  status: StudentStatus
  createdAt: number
}

export interface RecordEntry {
  id: string
  studentId: string
  schoolYear: number
  grade: number
  section: RecordSection
  subjectName?: string
  achievement?: string // 성취도 A~E
  rank?: string // 등급
  credits?: string // 이수단위·학점
  content: string
  order?: number // 같은 학년 안에서 입력한 순서 (교과 과목 순서 유지용)
}

export interface Evidence {
  section: RecordSection
  grade: number
  subjectName?: string
  quote: string
  verified?: boolean // 학생부에서 같은 문장을 찾았는지 (false면 화면에 확인 필요 표시)
}

export interface CompetencyResult {
  competency: Competency
  itemId: string
  itemName?: string // 분석 당시 항목 이름 (자체 항목을 나중에 지워도 보이도록)
  itemDescription?: string
  level: 1 | 2 | 3 | 4
  comment: string
  evidence: Evidence[]
  state: ItemState
}

export interface Analysis {
  id: string
  studentId: string
  createdAt: number
  aiProvider: AiProvider
  competencies: CompetencyResult[]
  strengths: string[]
  weaknesses: string[]
  careerConsistency: string
  keywords: string[]
  summaryState: {
    strengths: ItemState
    weaknesses: ItemState
    careerConsistency: ItemState
    keywords: ItemState
  }
  teacherNote?: string
}

export interface RecommendedMajor {
  name: string // 학과명
  field: string // 계열
  reason: string // 추천 이유
  evidence: Evidence[]
  relatedSubjects: string[] // 관련 핵심 과목
  toPrepare: string // 더 준비하면 좋을 점
}

/** 학과·계열 추천 (PRD 4.6). 교사가 확정해야 보고서에 실림 */
export interface Recommendation {
  id: string
  studentId: string
  createdAt: number
  aiProvider: AiProvider
  fields: string[] // 추천 계열 2개
  majors: RecommendedMajor[] // 추천 학과 5개
  electives: { name: string; reason: string }[] // 1학년만: 2·3학년 선택과목
  state: ItemState
}

export interface ActivityIdea {
  title: string
  why: string // 왜 이 활동인지 (어떤 보완점과 연결되는지)
  linkedItem: string // 연결된 진단 항목 이름 (없으면 빈 문자열)
}

/** 보완 활동 제안 (PRD 4.7). 교사가 확정해야 보고서에 실림 */
export interface ActivityPlan {
  id: string
  studentId: string
  createdAt: number
  aiProvider: AiProvider
  topics: ActivityIdea[] // 탐구 주제 3개
  books: { title: string; author: string; why: string }[] // 도서 3권 (실제 존재 여부 교사 확인 필요)
  activities: ActivityIdea[] // 교내 활동 아이디어 3개
  // 1학년만: 2학년에 할 활동
  nextYear: {
    extensions: ActivityIdea[] // 1학년 활동을 심화·확장하는 추가 활동
    supplements: ActivityIdea[] // 부족한 역량을 채우는 보완 활동
    electiveInquiries: { subject: string; direction: string }[] // 추천 선택과목 세특에서 이어갈 탐구 방향
  }
  state: ItemState
}

export type InterviewCategory = 'major' | 'activity' | 'character'

/** 예상 면접 질문 (PRD 4.10). 모범 답안은 만들지 않음 */
export interface InterviewSet {
  id: string
  studentId: string
  createdAt: number
  aiProvider: AiProvider
  questions: { category: InterviewCategory; question: string; intent: string; prepPoints: string[] }[]
}

export type CounselType = 'student' | 'parent' | 'phone'

/** 상담 기록 (PRD 4.9) */
export interface CounselLog {
  id: string
  studentId: string
  date: string // YYYY-MM-DD
  type: CounselType
  topic: string
  content: string
  followUp: string
  createdAt: number
}

export interface CriteriaItem {
  id: string
  competency: Competency
  name: string
  description: string
  isDefault: boolean
  hidden: boolean
}

export interface Settings {
  id: 'app' // 설정은 한 줄만 저장
  aiProvider?: AiProvider
  apiKeys: { gemini?: string; claude?: string; openai?: string }
  models: { gemini?: string; claude?: string; openai?: string }
  teacherName?: string
  schoolName?: string
  maskWords: string[]
  customCriteria?: CriteriaItem[] // 학교 자체 평가 항목 (PRD 4.8)
  hiddenCriteria?: string[] // 숨긴 기본 항목 id
  lastBackupAt?: number
  onboardingDone?: boolean
}
