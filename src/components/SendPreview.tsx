// 'AI로 보낼 내용 보기': 가명처리된 실제 전송 글을 교사가 확인합니다. (PRD 4.3)
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { prepareAiInput } from '../lib/aiInput'
import { MASK_CATEGORY_LABELS, placeholdersOf, type MaskCategory } from '../lib/pseudonymize'
import { Button } from './ui'

export function SendPreview({ studentId }: { studentId: string }) {
  const [open, setOpen] = useState(false)
  // 학생부·설정이 바뀌면 미리보기도 바로 다시 만들어집니다.
  const input = useLiveQuery(() => (open ? prepareAiInput(studentId) : undefined), [open, studentId])

  if (!open)
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        🔒 AI로 보낼 내용 보기
      </Button>
    )

  return (
    <section className="space-y-3 rounded-lg border border-paper-dark bg-white p-4" aria-label="AI로 보낼 내용">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-bold text-navy-700">AI로 보낼 내용</h3>
          <p className="text-sm text-navy-500">
            분석할 때 이 글이 그대로 AI 회사로 전송됩니다. 이름·학교명·연락처는 가려져 있고, 결과는 선생님 화면에서만 실명으로 되돌립니다.
          </p>
        </div>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          닫기
        </Button>
      </div>

      {!input ? (
        <p className="text-sm text-stone-500">만드는 중…</p>
      ) : (
        <>
          <ul className="flex flex-wrap gap-2 text-sm">
            {(Object.keys(MASK_CATEGORY_LABELS) as MaskCategory[]).map((cat) => (
              <li key={cat} className={`rounded-full px-3 py-1 ${input.counts[cat] ? 'bg-teal-50 text-accent-700' : 'bg-stone-100 text-stone-500'}`}>
                {MASK_CATEGORY_LABELS[cat]} {input.counts[cat]}곳 가림
              </li>
            ))}
          </ul>

          {input.leaks.length > 0 && (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
              가린 뒤에도 “{input.leaks.join('”, “')}”이(가) 남아 있습니다. 이 상태로는 AI로 보내지 않습니다. 설정의 ‘추가로 가릴 단어’에
              등록하거나 학생부 내용을 고쳐 주세요.
            </p>
          )}
          {input.counts.school === 0 && !input.ctx.schoolName && (
            <p className="text-sm text-level-4">
              학교명이 등록되어 있지 않아 학교명은 가리지 못합니다. <Link to="/settings" className="underline">설정 → 교사 정보</Link>에서 학교명을
              입력해 주세요.
            </p>
          )}
          {input.entryCount === 0 && <p className="text-sm text-stone-500">아직 입력한 학생부가 없어 학생 정보만 보냅니다.</p>}

          <pre className="max-h-[28rem] overflow-auto whitespace-pre-wrap rounded-md bg-stone-50 p-3 font-sans text-sm leading-relaxed text-navy-900">
            <Highlighted text={input.text} marks={placeholdersOf(input.ctx)} />
          </pre>
          <p className="text-sm text-navy-500">
            가려지지 않은 이름·별명·지역명이 보이면 <Link to="/settings" className="underline">설정 → 추가로 가릴 단어</Link>에 등록하세요. 다음부터
            [가림]으로 바뀝니다.
          </p>
        </>
      )}
    </section>
  )
}

/** 가린 자리(학생A, ○○고, [삭제] 등)를 색으로 표시 */
function Highlighted({ text, marks }: { text: string; marks: string[] }) {
  const re = new RegExp(`(${marks.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g')
  return (
    <>
      {text.split(re).map((part, i) =>
        marks.includes(part) ? (
          <mark key={i} className="rounded bg-amber-100 px-0.5 text-navy-900">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  )
}
