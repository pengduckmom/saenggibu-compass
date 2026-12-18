// 학생 상세 > 학생부 입력 탭: 항목별 입력 / 붙여넣기 / PDF 올리기 (CSV는 학급 화면)
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../../lib/db'
import { parseRecordText, type ParseResult } from '../../lib/parsers/paste'
import { extractPdfText, PdfTextError } from '../../lib/parsers/pdf'
import { sortEntries } from '../../lib/records'
import type { Student } from '../../lib/types'
import { Button, ErrorText, Select } from '../ui'
import { ImportReview } from './ImportReview'
import { RecordForm } from './RecordForm'

type Mode = 'form' | 'paste' | 'pdf'

export function RecordTab({ student, currentGrade }: { student: Student; currentGrade: number }) {
  const entries = useLiveQuery(() => db.records.where('studentId').equals(student.id).toArray(), [student.id])
  const [mode, setMode] = useState<Mode>('form')
  const [grade, setGrade] = useState(currentGrade)
  const [review, setReview] = useState<ParseResult | null>(null)
  const [notice, setNotice] = useState('')
  const [formVersion, setFormVersion] = useState(0) // 가져오기 후 입력 칸을 새로 읽기 위한 번호

  if (!entries) return null
  const sorted = sortEntries(entries)
  const countByGrade = [1, 2, 3].map((g) => sorted.filter((e) => e.grade === g).length)

  if (review)
    return (
      <ImportReview
        studentId={student.id}
        items={review.items}
        unclassified={review.unclassified}
        skippedPersonal={review.skippedPersonal}
        onCancel={() => setReview(null)}
        onSaved={(msg, firstGrade) => {
          setReview(null)
          setMode('form')
          setGrade(firstGrade)
          setFormVersion((v) => v + 1)
          setNotice(msg + ' 아래 항목별 입력에서 내용을 확인할 수 있습니다.')
        }}
      />
    )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="입력 방식">
        {(
          [
            ['form', '항목별 입력'],
            ['paste', '붙여넣기'],
            ['pdf', 'PDF 올리기'],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            role="tab"
            aria-selected={mode === m}
            onClick={() => (setMode(m), setNotice(''))}
            className={`rounded-full border px-4 py-1.5 font-medium ${
              mode === m ? 'border-navy-700 bg-navy-700 text-white' : 'border-stone-300 bg-white text-navy-500 hover:border-navy-500'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {notice && <p className="rounded-md bg-teal-50 px-3 py-2 text-sm text-accent-700">✓ {notice}</p>}

      {mode === 'form' && (
        <>
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((g) => (
              <Button key={g} variant={grade === g ? 'primary' : 'secondary'} onClick={() => setGrade(g)}>
                {g}학년 {countByGrade[g - 1] > 0 && <span className="text-xs opacity-80">({countByGrade[g - 1]}칸)</span>}
              </Button>
            ))}
          </div>
          {/* key: 학년을 바꾸거나 가져오기를 마치면 입력 칸을 새로 그립니다 */}
          <RecordForm key={`${grade}-${formVersion}`} student={student} grade={grade} entries={sorted.filter((e) => e.grade === grade)} />
        </>
      )}

      {mode === 'paste' && <PastePanel defaultGrade={currentGrade} onParsed={setReview} />}
      {mode === 'pdf' && <PdfPanel defaultGrade={currentGrade} onParsed={setReview} />}
    </div>
  )
}

function DefaultGradeSelect({ value, onChange }: { value: number; onChange: (g: number) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-navy-700">
      학년 표시가 없는 내용은
      <Select value={value} onChange={(e) => onChange(Number(e.target.value))} className="!w-24">
        {[1, 2, 3].map((g) => (
          <option key={g} value={g}>
            {g}학년
          </option>
        ))}
      </Select>
      으로 넣기
    </label>
  )
}

function PastePanel({ defaultGrade, onParsed }: { defaultGrade: number; onParsed: (r: ParseResult) => void }) {
  const [text, setText] = useState('')
  const [grade, setGrade] = useState(defaultGrade)

  return (
    <div className="space-y-3">
      <p className="text-navy-700">
        NEIS 학생부 화면이나 출력물에서 내용을 복사해 붙여 넣으세요. 영역 제목(출결상황, 창의적 체험활동상황, 교과학습발달상황 등)이
        함께 있으면 자동으로 나눕니다. 인적·학적사항은 저장하지 않습니다.
      </p>
      <textarea
        aria-label="학생부 붙여넣기"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={14}
        placeholder="여기에 학생부 내용을 붙여 넣으세요"
        className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 leading-relaxed focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/20"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DefaultGradeSelect value={grade} onChange={setGrade} />
        <Button onClick={() => onParsed(parseRecordText(text, grade))} disabled={!text.trim()}>
          자동 분류하기
        </Button>
      </div>
    </div>
  )
}

function PdfPanel({ defaultGrade, onParsed }: { defaultGrade: number; onParsed: (r: ParseResult) => void }) {
  const [grade, setGrade] = useState(defaultGrade)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onFile(file: File) {
    setError('')
    setBusy(true)
    try {
      const { text } = await extractPdfText(file)
      const result = parseRecordText(text, grade)
      if (result.items.length === 0) setError('PDF에서 학생부 내용을 찾지 못했습니다. 붙여넣기 방식으로 넣어 주세요.')
      else onParsed(result)
    } catch (err) {
      setError(err instanceof PdfTextError ? err.message : 'PDF를 읽는 중 오류가 났습니다. 붙여넣기 방식으로 넣어 주세요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-navy-700">
        NEIS에서 출력한 학생부 PDF를 고르면 글자를 뽑아 영역별로 나눕니다. 파일은 이 컴퓨터 안에서만 읽고 어디로도 보내지 않습니다.
        스캔한 이미지 PDF는 지원하지 않습니다.
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DefaultGradeSelect value={grade} onChange={setGrade} />
        <label
          className={`inline-flex cursor-pointer items-center rounded-md px-4 py-2 font-medium text-white ${busy ? 'bg-navy-100' : 'bg-navy-700 hover:bg-navy-900'}`}
        >
          {busy ? 'PDF 읽는 중…' : 'PDF 파일 고르기'}
          <input
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void onFile(f)
              e.target.value = ''
            }}
          />
        </label>
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  )
}
