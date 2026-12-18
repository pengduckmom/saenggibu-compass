// 홈: 학급 목록, 학급 만들기·삭제 (PRD 4.1)
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { HomeHero, UsageGuide } from '../components/HomeHero'
import { Button, Card, EmptyState, ErrorText, Field, Input, PageTitle, Select } from '../components/ui'
import { backupDueDays, exportBackup } from '../lib/backup'
import { createClassroom, db, defaultAdmissionYear, deleteClassroom, getSettings } from '../lib/db'
import { classroomTitle } from '../lib/labels'
import type { Classroom } from '../lib/types'

export default function HomePage() {
  const data = useLiveQuery(async () => {
    const list = await db.classrooms.toArray()
    const counts = await Promise.all(list.map((c) => db.students.where('classroomId').equals(c.id).count()))
    const classrooms = list
      .map((c, i) => ({ ...c, studentCount: counts[i] }))
      .sort((a, b) => b.year - a.year || a.grade - b.grade || a.classNo - b.classNo)
    const settings = await getSettings()
    const backupDays = backupDueDays(settings, list, counts.reduce((a, b) => a + b, 0))
    return { classrooms, settings, backupDays }
  })
  const [backupMsg, setBackupMsg] = useState('')
  const [searchParams] = useSearchParams()
  const [showForm, setShowForm] = useState(searchParams.get('new') === '1')
  const [toDelete, setToDelete] = useState<(Classroom & { studentCount: number }) | null>(null)

  if (!data) return null
  const { classrooms, settings, backupDays } = data
  // 처음 쓰는 선생님이면 첫 실행 안내로 보냅니다.
  if (!settings.onboardingDone && classrooms.length === 0) return <Navigate to="/welcome" replace />
  const aiReady = !!(settings.aiProvider && settings.apiKeys[settings.aiProvider])

  return (
    <>
      <HomeHero onCreate={() => setShowForm(true)} />
      {!aiReady && (
        <p className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          AI 연결이 아직 설정되지 않았습니다. 학생부 분석을 하려면{' '}
          <Link to="/settings" className="font-semibold underline">
            설정
          </Link>
          에서 AI를 고르고 API 키를 입력해 주세요.
        </p>
      )}
      {backupDays !== null && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          <p>
            {settings.lastBackupAt ? `마지막 백업 후 ${backupDays}일이 지났습니다.` : '아직 백업한 적이 없습니다.'} 브라우저 기록을 지우거나 컴퓨터를
            바꾸면 자료가 사라질 수 있으니 백업 파일을 내려받아 보관해 주세요.
          </p>
          <Button
            onClick={async () => {
              const s = await exportBackup()
              setBackupMsg(`백업 파일을 내려받았습니다. (학생 ${s.students}명) 다운로드 폴더에서 안전한 곳으로 옮겨 보관하세요.`)
            }}
          >
            지금 백업하기
          </Button>
        </div>
      )}
      {backupMsg && <p className="mb-6 rounded-md bg-teal-50 px-3 py-2 text-sm text-accent-700">✓ {backupMsg}</p>}
      <PageTitle
        title="학급 목록"
        sub="담당 학급을 만들고, 학급을 눌러 학생을 관리합니다."
        actions={!showForm && classrooms.length > 0 && <Button onClick={() => setShowForm(true)}>+ 학급 만들기</Button>}
      />

      {showForm && <ClassroomForm existing={classrooms} onDone={() => setShowForm(false)} />}

      {classrooms.length === 0 && !showForm ? (
        <EmptyState title="아직 만든 학급이 없습니다.">
          위의 <b>+ 학급 만들기</b>를 눌러 담당 학급을 등록해 주세요.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {classrooms.map((c) => (
            <li key={c.id}>
              <Card className="flex items-center justify-between gap-4 !p-5">
                <Link to={`/class/${c.id}`} className="group min-w-0 flex-1">
                  <p className="text-sm text-navy-500">{c.year}학년도</p>
                  <p className="text-xl font-bold text-navy-700 group-hover:underline">
                    {c.grade}학년 {c.classNo}반
                  </p>
                  <p className="mt-1 text-sm text-stone-500">
                    학생 {c.studentCount}명 · {c.admissionYear}년 입학
                  </p>
                </Link>
                <Button variant="ghost" className="text-sm" onClick={() => setToDelete(c)}>
                  삭제
                </Button>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="학급을 삭제할까요?"
        danger
        confirmLabel="학급 삭제"
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (toDelete) await deleteClassroom(toDelete.id)
          setToDelete(null)
        }}
      >
        {toDelete && (
          <>
            <b>{classroomTitle(toDelete)}</b>과 소속 학생 <b>{toDelete.studentCount}명</b>의 학생부·분석 자료가 모두
            지워집니다. 지운 뒤에는 되돌릴 수 없습니다. 필요하면 먼저 설정에서 백업해 주세요.
          </>
        )}
      </ConfirmDialog>
      <UsageGuide />
    </>
  )
}

function ClassroomForm({ existing, onDone }: { existing: Classroom[]; onDone: () => void }) {
  // 1~2월은 아직 지난 학년도이므로 학년도 기본값을 한 해 앞으로 잡습니다.
  const [thisYear] = useState(() => {
    const now = new Date()
    return now.getMonth() < 2 ? now.getFullYear() - 1 : now.getFullYear()
  })
  const [year, setYear] = useState(thisYear)
  const [grade, setGrade] = useState(1)
  const [classNo, setClassNo] = useState('')
  const [admissionYear, setAdmissionYear] = useState<number | null>(null) // null = 자동 계산값 사용
  const [error, setError] = useState('')

  const autoAdmission = defaultAdmissionYear(year, grade)
  const admission = admissionYear ?? autoAdmission

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const no = Number(classNo)
    if (!Number.isInteger(no) || no < 1 || no > 30) return setError('반은 1부터 30 사이의 숫자로 입력해 주세요.')
    if (existing.some((c) => c.year === year && c.grade === grade && c.classNo === no))
      return setError(`${year}학년도 ${grade}학년 ${no}반은 이미 있습니다.`)
    await createClassroom({ year, grade, classNo: no, admissionYear: admission })
    onDone()
  }

  return (
    <Card className="mb-6">
      <form onSubmit={submit} className="space-y-4">
        <h2 className="text-lg font-bold text-navy-700">새 학급 만들기</h2>
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="학년도">
            <Select value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {[thisYear - 1, thisYear, thisYear + 1].map((y) => (
                <option key={y} value={y}>
                  {y}학년도
                </option>
              ))}
            </Select>
          </Field>
          <Field label="학년">
            <Select value={grade} onChange={(e) => setGrade(Number(e.target.value))}>
              {[1, 2, 3].map((g) => (
                <option key={g} value={g}>
                  {g}학년
                </option>
              ))}
            </Select>
          </Field>
          <Field label="반">
            <Input type="number" min={1} max={30} value={classNo} onChange={(e) => setClassNo(e.target.value)} required autoFocus />
          </Field>
          <Field label="입학연도" hint={admissionYear === null ? '학년도·학년으로 자동 계산' : undefined}>
            <Input
              type="number"
              min={2015}
              max={thisYear + 1}
              value={admission}
              onChange={(e) => setAdmissionYear(Number(e.target.value))}
            />
          </Field>
        </div>
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <Button type="submit">만들기</Button>
          <Button variant="secondary" onClick={onDone}>
            취소
          </Button>
        </div>
      </form>
    </Card>
  )
}
