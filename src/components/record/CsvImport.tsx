// 학급 화면의 CSV 일괄 업로드: 양식 내려받기 → 파일 선택 → 미리보기 → 가져오기
import { useState } from 'react'
import { createStudent } from '../../lib/db'
import { csvTemplate, parseCsv, readCsvFile, type CsvParseResult } from '../../lib/parsers/csv'
import { mergeEntries } from '../../lib/records'
import type { Classroom, Student } from '../../lib/types'
import { Button, Card, ErrorText } from '../ui'

interface Plan {
  number: number
  name: string
  existing?: Student
  problem?: string
  entryCount: number
}

export function CsvImport({ classroom, students, onClose }: { classroom: Classroom; students: Student[]; onClose: () => void }) {
  const [result, setResult] = useState<CsvParseResult | null>(null)
  const [fileName, setFileName] = useState('')
  const [done, setDone] = useState('')
  const [busy, setBusy] = useState(false)

  const plans: Plan[] =
    result?.students.map((s) => {
      const existing = students.find((st) => st.number === s.number)
      let problem: string | undefined
      if (!existing && !s.name) problem = '새 학생인데 이름 칸이 비어 있습니다.'
      if (existing && s.name && existing.realName !== s.name)
        problem = `등록된 ${s.number}번 이름(${existing.realName})과 CSV 이름(${s.name})이 다릅니다. 번호를 확인해 주세요.`
      return { number: s.number, name: existing?.realName ?? s.name, existing, problem, entryCount: s.entries.length }
    }) ?? []
  const okPlans = plans.filter((p) => !p.problem)

  async function onFile(file: File) {
    setDone('')
    setFileName(file.name)
    setResult(parseCsv(await readCsvFile(file), classroom.grade))
  }

  async function runImport() {
    if (!result) return
    setBusy(true)
    let created = 0
    let entries = 0
    for (const p of okPlans) {
      const rows = result.students.find((s) => s.number === p.number)!
      const studentId =
        p.existing?.id ??
        (await createStudent({ classroomId: classroom.id, number: p.number, realName: p.name, admissionYear: classroom.admissionYear }))
      if (!p.existing) created++
      const r = await mergeEntries(studentId, rows.entries)
      entries += r.added + r.updated
    }
    setBusy(false)
    setResult(null)
    setDone(`학생 ${okPlans.length}명(새로 등록 ${created}명)의 학생부 ${entries}칸을 가져왔습니다. 같은 칸에 있던 내용은 새 내용으로 바뀌었습니다.`)
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(csvTemplate())
    const a = document.createElement('a')
    a.href = url
    a.download = '생기부나침반_학생부_양식.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Card className="mb-6 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-navy-700">CSV 일괄 업로드</h2>
          <p className="mt-1 text-navy-500">
            반 전체의 학생부를 한 번에 등록합니다. 양식의 열: 번호, 이름, 영역, 학년, 과목, 성취도, 등급, 학점, 내용
          </p>
        </div>
        <Button variant="ghost" onClick={onClose}>
          닫기
        </Button>
      </div>

      <ul className="list-disc space-y-1 pl-5 text-sm text-navy-700">
        <li>한 줄에 한 칸씩 씁니다. 영역은 출결·자율·동아리·진로·봉사·교과·독서·행특 중 하나입니다.</li>
        <li>교과 줄만 과목·성취도·등급·학점을 채우고, 나머지 영역은 비워 둡니다. 학년을 비우면 {classroom.grade}학년으로 넣습니다.</li>
        <li>없는 번호는 새 학생으로 등록하고, 이미 있는 칸은 새 내용으로 바꿉니다. 엑셀에서 &lsquo;CSV&rsquo;로 저장한 파일도 됩니다.</li>
      </ul>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={downloadTemplate}>
          양식 파일 내려받기
        </Button>
        <label className="inline-flex cursor-pointer items-center rounded-md bg-navy-700 px-4 py-2 font-medium text-white hover:bg-navy-900">
          CSV 파일 고르기
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void onFile(f)
              e.target.value = ''
            }}
          />
        </label>
        {fileName && <span className="text-sm text-stone-500">{fileName}</span>}
      </div>

      {result && (
        <div className="space-y-3">
          {result.errors.length > 0 && (
            <ErrorText>
              읽지 못한 줄이 {result.errors.length}개 있습니다. 이 줄은 빼고 가져옵니다.
              <ul className="mt-1 list-disc pl-5">
                {result.errors.slice(0, 10).map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </ErrorText>
          )}
          {plans.length > 0 ? (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-paper-dark text-navy-500">
                <tr>
                  <th className="py-2">번호</th>
                  <th>이름</th>
                  <th>구분</th>
                  <th>칸 수</th>
                </tr>
              </thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.number} className="border-b border-paper-dark last:border-0">
                    <td className="py-2 font-semibold">{p.number}</td>
                    <td>{p.name || '—'}</td>
                    <td className={p.problem ? 'text-red-700' : 'text-navy-500'}>
                      {p.problem ?? (p.existing ? '기존 학생에 추가' : '새 학생 등록')}
                    </td>
                    <td>{p.entryCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-navy-500">가져올 내용이 없습니다.</p>
          )}
          <Button onClick={runImport} disabled={busy || okPlans.length === 0}>
            {busy ? '가져오는 중…' : `학생 ${okPlans.length}명 가져오기`}
          </Button>
        </div>
      )}
      {done && <p className="rounded-md bg-teal-50 px-3 py-2 text-sm text-accent-700">✓ {done}</p>}
    </Card>
  )
}
