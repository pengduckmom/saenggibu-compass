// 학급 화면: 학생 목록(번호순)과 분석 상태, 학생 추가·삭제 (PRD 4.1)
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Breadcrumbs } from '../components/Layout'
import { CsvImport } from '../components/record/CsvImport'
import { Button, Card, EmptyState, ErrorText, Field, Input, PageTitle, StatusBadge } from '../components/ui'
import { createStudent, db, deleteStudent, isNumberTaken } from '../lib/db'
import type { Classroom, Student } from '../lib/types'
import NotFoundPage from './NotFoundPage'

export default function ClassroomPage() {
  const { classroomId = '' } = useParams()
  const data = useLiveQuery(async () => {
    const classroom = await db.classrooms.get(classroomId)
    const students = await db.students.where('classroomId').equals(classroomId).sortBy('number')
    return { classroom, students }
  }, [classroomId])
  const [showForm, setShowForm] = useState(false)
  const [showCsv, setShowCsv] = useState(false)
  const [toDelete, setToDelete] = useState<Student | null>(null)

  if (!data) return null
  const { classroom, students } = data
  if (!classroom) return <NotFoundPage message="학급을 찾을 수 없습니다. 삭제되었을 수 있습니다." />

  return (
    <>
      <Breadcrumbs items={[{ label: '학급 목록', to: '/' }, { label: `${classroom.grade}학년 ${classroom.classNo}반` }]} />
      <PageTitle
        title={`${classroom.grade}학년 ${classroom.classNo}반`}
        sub={`${classroom.year}학년도 · 학생 ${students.length}명`}
        actions={
          <>
            {students.length > 0 && (
              <Link
                to={`/class/${classroom.id}/overview`}
                className="inline-flex items-center rounded-lg border border-mint-100 bg-white px-4 py-2 font-medium text-mint-700 hover:border-mint-300 hover:bg-mint-50"
              >
                반 전체 현황표
              </Link>
            )}
            {!showCsv && (
              <Button variant="secondary" onClick={() => setShowCsv(true)}>
                CSV 일괄 업로드
              </Button>
            )}
            {!showForm && <Button onClick={() => setShowForm(true)}>+ 학생 추가</Button>}
          </>
        }
      />

      {showCsv && <CsvImport classroom={classroom} students={students} onClose={() => setShowCsv(false)} />}

      {showForm && (
        <StudentForm
          classroom={classroom}
          nextNumber={(students.at(-1)?.number ?? 0) + 1}
          onDone={() => setShowForm(false)}
        />
      )}

      {students.length === 0 && !showForm ? (
        <EmptyState title="아직 등록한 학생이 없습니다.">
          <b>+ 학생 추가</b>로 한 명씩 등록하거나, <b>CSV 일괄 업로드</b>로 반 전체를 한 번에 올려 주세요.
        </EmptyState>
      ) : (
        students.length > 0 && (
          <Card className="!p-0 overflow-hidden">
            <table className="w-full text-left">
              <thead className="border-b border-paper-dark bg-paper text-sm text-navy-500">
                <tr>
                  <th className="w-20 px-5 py-3 font-semibold">번호</th>
                  <th className="px-5 py-3 font-semibold">이름</th>
                  <th className="px-5 py-3 font-semibold">희망 진로</th>
                  <th className="px-5 py-3 font-semibold">상태</th>
                  <th className="w-20 px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id} className="border-b border-paper-dark last:border-0 hover:bg-navy-50/50">
                    <td className="px-5 py-3 font-semibold text-navy-700">{s.number}</td>
                    <td className="px-5 py-3">
                      <Link to={`/student/${s.id}`} className="font-semibold text-navy-700 hover:underline">
                        {s.realName}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-navy-500">{s.desiredCareer || '미정'}</td>
                    <td className="px-5 py-3">
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Button variant="ghost" className="text-sm" onClick={() => setToDelete(s)}>
                        삭제
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="학생을 삭제할까요?"
        danger
        confirmLabel="학생 삭제"
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (toDelete) await deleteStudent(toDelete.id)
          setToDelete(null)
        }}
      >
        {toDelete && (
          <>
            <b>
              {toDelete.number}번 {toDelete.realName}
            </b>{' '}
            학생의 학생부와 분석 자료가 모두 지워집니다. 지운 뒤에는 되돌릴 수 없습니다.
          </>
        )}
      </ConfirmDialog>
    </>
  )
}

function StudentForm({ classroom, nextNumber, onDone }: { classroom: Classroom; nextNumber: number; onDone: () => void }) {
  const [number, setNumber] = useState(String(nextNumber))
  const [realName, setRealName] = useState('')
  const [desiredCareer, setDesiredCareer] = useState('')
  const [admissionYear, setAdmissionYear] = useState(classroom.admissionYear)
  const [error, setError] = useState('')
  const [added, setAdded] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const no = Number(number)
    if (!Number.isInteger(no) || no < 1 || no > 99) return setError('번호는 1부터 99 사이의 숫자로 입력해 주세요.')
    if (!realName.trim()) return setError('이름을 입력해 주세요.')
    if (await isNumberTaken(classroom.id, no)) return setError(`${no}번 학생이 이미 있습니다. 다른 번호를 입력해 주세요.`)
    await createStudent({
      classroomId: classroom.id,
      number: no,
      realName: realName.trim(),
      admissionYear,
      desiredCareer: desiredCareer.trim() || undefined,
    })
    // 여러 명을 연달아 입력할 수 있도록 창을 닫지 않고 다음 번호로 비워 둡니다.
    setAdded(`${no}번 ${realName.trim()} 학생을 추가했습니다.`)
    setNumber(String(no + 1))
    setRealName('')
    setDesiredCareer('')
    setError('')
  }

  return (
    <Card className="mb-6">
      <form onSubmit={submit} className="space-y-4">
        <h2 className="text-lg font-bold text-navy-700">학생 추가</h2>
        <div className="grid gap-4 sm:grid-cols-[6rem_1fr_1.5fr_8rem]">
          <Field label="번호">
            <Input type="number" min={1} max={99} value={number} onChange={(e) => setNumber(e.target.value)} required />
          </Field>
          <Field label="이름">
            <Input value={realName} onChange={(e) => setRealName(e.target.value)} required autoFocus />
          </Field>
          <Field label="희망 진로 (선택)">
            <Input value={desiredCareer} onChange={(e) => setDesiredCareer(e.target.value)} placeholder="예: 간호사, 컴퓨터공학" />
          </Field>
          <Field label="입학연도">
            <Input type="number" value={admissionYear} onChange={(e) => setAdmissionYear(Number(e.target.value))} />
          </Field>
        </div>
        <p className="text-sm text-stone-500">
          이름은 이 컴퓨터의 교사 화면에만 보이며, AI로 보낼 때는 &lsquo;학생A&rsquo;로 바뀝니다.
        </p>
        <ErrorText>{error}</ErrorText>
        {added && !error && <p className="text-sm text-accent-700">✓ {added}</p>}
        <div className="flex gap-2">
          <Button type="submit">추가</Button>
          <Button variant="secondary" onClick={onDone}>
            {added ? '닫기' : '취소'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
