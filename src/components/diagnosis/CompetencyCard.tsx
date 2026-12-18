// 역량 항목 하나: 수준·해설·근거 보기, [수정] [확정] (PRD 4.4)
import { useState } from 'react'
import { updateCompetency } from '../../lib/analysis'
import { LEVEL_LABELS, SECTION_LABELS } from '../../lib/labels'
import { itemDescriptionOf, itemNameOf } from '../../data/criteria'
import type { Analysis, CompetencyResult, Evidence } from '../../lib/types'
import { Button, LevelBadge, Select, StateBox } from '../ui'

export function CompetencyCard({
  analysis,
  result,
}: {
  analysis: Analysis
  result: CompetencyResult
}) {
  const [editing, setEditing] = useState(false)
  const [level, setLevel] = useState(result.level)
  const [comment, setComment] = useState(result.comment)
  const [evidence, setEvidence] = useState(result.evidence)
  const confirmed = result.state === 'confirmed'

  function startEdit() {
    setLevel(result.level)
    setComment(result.comment)
    setEvidence(result.evidence)
    setEditing(true)
  }

  async function save(state: CompetencyResult['state']) {
    await updateCompetency(analysis, result.itemId, { level, comment: comment.trim(), evidence, state })
    setEditing(false)
  }

  return (
    <StateBox state={result.state}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-lg font-bold text-navy-900">{itemNameOf(result)}</h4>
          {itemDescriptionOf(result) && <p className="text-sm text-stone-500">{itemDescriptionOf(result)}</p>}
        </div>
        {!editing && <LevelBadge level={result.level} />}
      </div>

      {editing ? (
        <div className="mt-3 space-y-3">
          <label className="flex items-center gap-2 text-sm font-medium text-navy-700">
            수준
            <Select value={level} onChange={(e) => setLevel(Number(e.target.value) as CompetencyResult['level'])} className="!w-36">
              {([1, 2, 3, 4] as const).map((l) => (
                <option key={l} value={l}>
                  {LEVEL_LABELS[l]}
                </option>
              ))}
            </Select>
          </label>
          <textarea
            aria-label="해설"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            className="field-sizing-content w-full rounded-md border border-stone-300 bg-white px-3 py-2 leading-relaxed focus:border-accent-500 focus:outline-none"
          />
          <EvidenceList evidence={evidence} onRemove={(i) => setEvidence(evidence.filter((_, j) => j !== i))} />
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void save('confirmed')} disabled={!comment.trim()}>
              고친 내용으로 확정
            </Button>
            <Button variant="secondary" onClick={() => void save('draft')} disabled={!comment.trim()}>
              초안으로 저장
            </Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              취소
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-2 leading-relaxed text-navy-900">{result.comment}</p>
          <EvidenceList evidence={result.evidence} />
          <div className="mt-3 flex gap-2 print:hidden">
            {confirmed ? (
              <Button variant="ghost" onClick={() => void updateCompetency(analysis, result.itemId, { state: 'draft' })}>
                확정 취소
              </Button>
            ) : (
              <>
                <Button variant="secondary" onClick={startEdit}>
                  수정
                </Button>
                <Button onClick={() => void updateCompetency(analysis, result.itemId, { state: 'confirmed' })}>확정</Button>
              </>
            )}
          </div>
        </>
      )}
    </StateBox>
  )
}

function EvidenceList({ evidence, onRemove }: { evidence: Evidence[]; onRemove?: (i: number) => void }) {
  if (!evidence.length) return <p className="mt-2 text-sm text-stone-500">근거 인용 없음</p>
  return (
    <ul className="mt-2 space-y-1.5 border-l-2 border-accent-500/40 pl-3 text-sm">
      {evidence.map((e, i) => (
        <li key={i} className="flex items-start gap-2">
          <span className="flex-1">
            <span className="font-medium text-accent-700">
              [{e.grade}학년 {SECTION_LABELS[e.section]}
              {e.subjectName ? ` · ${e.subjectName}` : ''}]
            </span>{' '}
            “{e.quote}”
            {e.verified === false && (
              <span className="ml-1 rounded bg-amber-100 px-1 text-xs text-amber-900" title="AI가 인용한 문장을 학생부에서 똑같이 찾지 못했습니다.">
                ⚠ 학생부에서 같은 문장을 찾지 못함 — 확인 필요
              </span>
            )}
          </span>
          {onRemove && (
            <button type="button" onClick={() => onRemove(i)} className="text-stone-400 hover:text-red-700" aria-label="이 근거 빼기">
              ×
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}
