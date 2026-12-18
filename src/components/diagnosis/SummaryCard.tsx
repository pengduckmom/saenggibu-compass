// 종합 부분(강점·보완점·진로 일관성·키워드) 하나: 보기, [수정] [확정] (PRD 4.4)
import { useState } from 'react'
import { updateSummary, type SummaryField } from '../../lib/analysis'
import type { Analysis } from '../../lib/types'
import { Button, StateBox } from '../ui'

const META: Record<SummaryField, { title: string; hint: string }> = {
  strengths: { title: '핵심 강점', hint: '한 줄에 하나씩 씁니다.' },
  weaknesses: { title: '보완점', hint: '한 줄에 하나씩 씁니다. 성장 가능성 관점으로 써 주세요.' },
  careerConsistency: { title: '진로 일관성', hint: '희망 진로와 활동·과목 선택이 이어지는지' },
  keywords: { title: '대표 키워드', hint: '쉼표(,)로 나눕니다.' },
}

const toText = (a: Analysis, f: SummaryField) =>
  f === 'careerConsistency' ? a.careerConsistency : f === 'keywords' ? a.keywords.join(', ') : a[f].join('\n')

function fromText(f: SummaryField, text: string) {
  if (f === 'careerConsistency') return text.trim()
  const parts = text.split(f === 'keywords' ? /[,，\n]/ : /\n/).map((s) => s.replace(/^[-•·\d.)\s]+/, '').trim())
  return parts.filter(Boolean)
}

export function SummaryCard({ analysis, field }: { analysis: Analysis; field: SummaryField }) {
  const state = analysis.summaryState[field]
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const { title, hint } = META[field]
  const empty = toText(analysis, field).trim() === ''

  async function save(next: 'draft' | 'confirmed') {
    await updateSummary(analysis, field, fromText(field, text) as Analysis[typeof field], next)
    setEditing(false)
  }

  return (
    <StateBox state={state}>
      <h4 className="text-lg font-bold text-navy-900">{title}</h4>
      {editing ? (
        <div className="mt-2 space-y-2">
          <p className="text-sm text-stone-500">{hint}</p>
          <textarea
            aria-label={title}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={field === 'keywords' ? 1 : 4}
            className="field-sizing-content w-full rounded-md border border-stone-300 bg-white px-3 py-2 leading-relaxed focus:border-accent-500 focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void save('confirmed')} disabled={!text.trim()}>
              고친 내용으로 확정
            </Button>
            <Button variant="secondary" onClick={() => void save('draft')}>
              초안으로 저장
            </Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              취소
            </Button>
          </div>
        </div>
      ) : (
        <>
          <SummaryView analysis={analysis} field={field} />
          <div className="mt-3 flex gap-2 print:hidden">
            {state === 'confirmed' ? (
              <Button variant="ghost" onClick={() => void updateSummary(analysis, field, undefined, 'draft')}>
                확정 취소
              </Button>
            ) : (
              <>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setText(toText(analysis, field))
                    setEditing(true)
                  }}
                >
                  수정
                </Button>
                <Button onClick={() => void updateSummary(analysis, field, undefined, 'confirmed')} disabled={empty}>
                  확정
                </Button>
              </>
            )}
          </div>
        </>
      )}
    </StateBox>
  )
}

function SummaryView({ analysis, field }: { analysis: Analysis; field: SummaryField }) {
  if (field === 'careerConsistency')
    return <p className="mt-2 leading-relaxed text-navy-900">{analysis.careerConsistency || '(내용 없음)'}</p>
  if (field === 'keywords')
    return (
      <ul className="mt-2 flex flex-wrap gap-2">
        {analysis.keywords.map((k) => (
          <li key={k} className="rounded-full border border-navy-100 bg-white px-3 py-1 text-navy-700">
            #{k}
          </li>
        ))}
      </ul>
    )
  const items = analysis[field]
  return items.length ? (
    <ol className="mt-2 list-decimal space-y-1 pl-5 leading-relaxed text-navy-900">
      {items.map((s, i) => (
        <li key={i}>{s}</li>
      ))}
    </ol>
  ) : (
    <p className="mt-2 text-stone-500">(내용 없음)</p>
  )
}
