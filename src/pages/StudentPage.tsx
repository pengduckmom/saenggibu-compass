// 학생 상세: 기본 정보 + 탭(학생부 입력 / 역량 진단)
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Breadcrumbs } from '../components/Layout'
import { RecordTab } from '../components/record/RecordTab'
import { CounselTab } from '../components/CounselTab'
import { InterviewTab } from '../components/diagnosis/InterviewTab'
import { ActivitiesTab } from '../components/diagnosis/ActivitiesTab'
import { DiagnosisTab } from '../components/diagnosis/DiagnosisTab'
import { RecommendTab } from '../components/diagnosis/RecommendTab'
import { Button, Card, ErrorText, Field, Input, PageTitle, Select, StatusBadge } from '../components/ui'
import { db, gradingSystemFor, isNumberTaken } from '../lib/db'
import { GRADING_LABELS } from '../lib/labels'
import type { GradingSystem, Student } from '../lib/types'
import NotFoundPage from './NotFoundPage'

const TABS = [
  { id: 'record', label: '학생부 입력' },
  { id: 'diagnosis', label: '역량 진단' },
  { id: 'recommend', label: '학과 추천' },
  { id: 'activities', label: '보완 활동' },
  { id: 'counsel', label: '상담 기록' },
  { id: 'interview', label: '면접 대비' },
] as const

export default function StudentPage() {
  const { studentId = '' } = useParams()
  const data = useLiveQuery(async () => {
    const student = await db.students.get(studentId)
    const classroom = student ? await db.classrooms.get(student.classroomId) : undefined
    return { student, classroom }
  }, [studentId])
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('record')
  const [editing, setEditing] = useState(false)
  const [showInterview, setShowInterview] = useState(false)

  if (!data) return null
  const { student, classroom } = data
  if (!student || !classroom) return <NotFoundPage message="학생을 찾을 수 없습니다. 삭제되었을 수 있습니다." />

  return (
    <>
      <Breadcrumbs
        items={[
          { label: '학급 목록', to: '/' },
          { label: `${classroom.grade}학년 ${classroom.classNo}반`, to: `/class/${classroom.id}` },
          { label: `${student.number}번 ${student.realName}` },
        ]}
      />
      <PageTitle
        title={
          <span className="flex items-center gap-3">
            {student.number}번 {student.realName} <StatusBadge status={student.status} />
          </span>
        }
        sub={`희망 진로: ${student.desiredCareer || '미정'} · ${student.admissionYear}년 입학 · ${GRADING_LABELS[student.gradingSystem]}`}
        actions={
          <>
            {!editing && (
              <Button variant="secondary" onClick={() => setEditing(true)}>
                기본 정보 수정
              </Button>
            )}
            {student.status === 'analyzed' || student.status === 'confirmed' ? (
              <Link
                to={`/student/${student.id}/report`}
                className="inline-flex items-center rounded-md border border-navy-100 bg-white px-4 py-2 font-medium whitespace-nowrap text-navy-700 hover:bg-navy-50"
              >
                보고서 인쇄 미리보기
              </Link>
            ) : (
              <Button variant="secondary" disabled title="역량 진단을 한 뒤 사용할 수 있습니다.">
                보고서 인쇄 미리보기
              </Button>
            )}
          </>
        }
      />

      {editing && <StudentInfoForm student={student} onDone={() => setEditing(false)} />}

      <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto border-b border-paper-dark">
        {/* 면접 대비는 3학년에게 기본으로 보이고, 다른 학년은 '+ 면접 대비'로 엽니다 */}
        {TABS.filter((t) => t.id !== 'interview' || classroom.grade === 3 || showInterview).map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px shrink-0 border-b-2 px-4 py-3 font-semibold ${
              tab === t.id ? 'border-mint-600 text-navy-900' : 'border-transparent text-stone-500 hover:text-navy-700'
            }`}
          >
            {t.label}
          </button>
        ))}
        {classroom.grade !== 3 && !showInterview && (
          <button
            type="button"
            onClick={() => (setShowInterview(true), setTab('interview'))}
            className="shrink-0 px-3 py-3 text-sm text-stone-400 hover:text-mint-700"
          >
            + 면접 대비
          </button>
        )}
      </div>
      {tab === 'record' ? (
        <Card>
          <RecordTab student={student} currentGrade={classroom.grade} />
        </Card>
      ) : tab === 'diagnosis' ? (
        <Card>
          <DiagnosisTab student={student} />
        </Card>
      ) : tab === 'recommend' ? (
        <Card>
          <RecommendTab student={student} grade={classroom.grade} />
        </Card>
      ) : tab === 'activities' ? (
        <Card>
          <ActivitiesTab student={student} grade={classroom.grade} />
        </Card>
      ) : tab === 'counsel' ? (
        <Card>
          <CounselTab student={student} />
        </Card>
      ) : (
        <Card>
          <InterviewTab student={student} />
        </Card>
      )}
    </>
  )
}

function StudentInfoForm({ student, onDone }: { student: Student; onDone: () => void }) {
  const [number, setNumber] = useState(String(student.number))
  const [realName, setRealName] = useState(student.realName)
  const [desiredCareer, setDesiredCareer] = useState(student.desiredCareer ?? '')
  const [admissionYear, setAdmissionYear] = useState(student.admissionYear)
  const [gradingSystem, setGradingSystem] = useState<GradingSystem>(student.gradingSystem)
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const no = Number(number)
    if (!Number.isInteger(no) || no < 1 || no > 99) return setError('번호는 1부터 99 사이의 숫자로 입력해 주세요.')
    if (!realName.trim()) return setError('이름을 입력해 주세요.')
    if (await isNumberTaken(student.classroomId, no, student.id))
      return setError(`${no}번 학생이 이미 있습니다. 다른 번호를 입력해 주세요.`)
    await db.students.update(student.id, {
      number: no,
      realName: realName.trim(),
      desiredCareer: desiredCareer.trim() || undefined,
      admissionYear,
      gradingSystem,
    })
    onDone()
  }

  return (
    <Card className="mb-6">
      <form onSubmit={submit} className="space-y-4">
        <h2 className="text-lg font-bold text-navy-700">기본 정보 수정</h2>
        <div className="grid gap-4 sm:grid-cols-[6rem_1fr_1.5fr]">
          <Field label="번호">
            <Input type="number" min={1} max={99} value={number} onChange={(e) => setNumber(e.target.value)} />
          </Field>
          <Field label="이름">
            <Input value={realName} onChange={(e) => setRealName(e.target.value)} />
          </Field>
          <Field label="희망 진로">
            <Input value={desiredCareer} onChange={(e) => setDesiredCareer(e.target.value)} placeholder="미정이면 비워 두세요" />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="입학연도">
            <Input
              type="number"
              value={admissionYear}
              onChange={(e) => {
                const y = Number(e.target.value)
                setAdmissionYear(y)
                setGradingSystem(gradingSystemFor(y)) // 입학연도를 바꾸면 성적 체계도 자동으로 맞춤
              }}
            />
          </Field>
          <Field label="성적 체계" hint="입학연도에 따라 자동으로 정해지며, 필요하면 직접 바꿀 수 있습니다.">
            <Select value={gradingSystem} onChange={(e) => setGradingSystem(e.target.value as GradingSystem)}>
              <option value="rank9">{GRADING_LABELS.rank9}</option>
              <option value="rank5">{GRADING_LABELS.rank5}</option>
            </Select>
          </Field>
        </div>
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <Button type="submit">저장</Button>
          <Button variant="secondary" onClick={onDone}>
            취소
          </Button>
        </div>
      </form>
    </Card>
  )
}
