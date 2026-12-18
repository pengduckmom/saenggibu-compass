// 붙여넣기·PDF로 자동 분류한 결과를 선생님이 확인·수정하는 화면 (PRD 4.2: 자동 분류 후 교사 확인)
import { useState } from 'react'
import { SECTION_LABELS } from '../../lib/labels'
import type { ParsedItem } from '../../lib/parsers/paste'
import { mergeEntries, SECTION_ORDER } from '../../lib/records'
import type { RecordSection } from '../../lib/types'
import { Button, Input, Select } from '../ui'

export function ImportReview({
  studentId,
  items: initialItems,
  unclassified,
  skippedPersonal,
  onCancel,
  onSaved,
}: {
  studentId: string
  items: ParsedItem[]
  unclassified: boolean
  skippedPersonal: boolean
  onCancel: () => void
  onSaved: (message: string, firstGrade: number) => void
}) {
  const [items, setItems] = useState(initialItems.map((i) => ({ ...i, include: true })))
  const included = items.filter((i) => i.include)
  const [error, setError] = useState('')

  function update(id: string, patch: Partial<ParsedItem & { include: boolean }>) {
    setItems(items.map((i) => (i.id === id ? { ...i, ...patch } : i)))
  }

  async function save() {
    const bad = included.find((i) => i.section === 'subject' && (!i.subjectName?.trim() || i.subjectName.includes('확인 필요')))
    if (bad) return setError('과목명이 비어 있거나 "확인 필요"인 교과 칸이 있습니다. 과목명을 고치거나 체크를 해제해 주세요.')
    const { added, updated } = await mergeEntries(
      studentId,
      included.map(({ grade, section, subjectName, achievement, rank, credits, content }) => ({
        grade,
        section,
        subjectName: section === 'subject' ? subjectName?.trim() : undefined,
        achievement,
        rank,
        credits,
        content,
      })),
    )
    onSaved(`${added}칸을 새로 넣고 ${updated}칸을 새 내용으로 바꿨습니다.`, Math.min(...included.map((i) => i.grade)))
  }

  const counts = SECTION_ORDER.map((s) => [s, items.filter((i) => i.section === s).length] as const).filter(([, n]) => n)

  return (
    <div className="space-y-4">
      <div className="rounded-lg border-2 border-dashed border-stone-300 bg-stone-50 p-4">
        <p className="font-semibold text-navy-700">자동 분류 결과를 확인해 주세요 ({items.length}칸)</p>
        <p className="mt-1 text-sm text-navy-700">
          학년·영역·과목이 맞는지 보고, 틀린 것은 고치거나 체크를 해제하세요. 저장하면 같은 칸에 있던 내용은 새 내용으로 바뀝니다.
        </p>
        {counts.length > 0 && (
          <p className="mt-2 text-sm text-stone-500">{counts.map(([s, n]) => `${SECTION_LABELS[s]} ${n}`).join(' · ')}</p>
        )}
        {skippedPersonal && <p className="mt-2 text-sm text-accent-700">🔒 인적·학적사항은 저장하지 않고 건너뛰었습니다.</p>}
        {unclassified && (
          <p className="mt-2 text-sm text-level-4">
            영역 제목(예: 창의적 체험활동상황, 교과학습발달상황)을 찾지 못해 한 칸에 모았습니다. 알맞은 영역을 골라 주세요.
          </p>
        )}
      </div>

      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id} className={`rounded-lg border p-3 ${item.include ? 'border-paper-dark bg-white' : 'border-stone-200 bg-stone-50 opacity-60'}`}>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="checkbox"
                aria-label="이 칸 저장하기"
                checked={item.include}
                onChange={(e) => update(item.id, { include: e.target.checked })}
                className="h-5 w-5 accent-navy-700"
              />
              <Select aria-label="학년" value={item.grade} onChange={(e) => update(item.id, { grade: Number(e.target.value) })} className="!w-24">
                {[1, 2, 3].map((g) => (
                  <option key={g} value={g}>
                    {g}학년
                  </option>
                ))}
              </Select>
              <Select
                aria-label="영역"
                value={item.section}
                onChange={(e) => update(item.id, { section: e.target.value as RecordSection })}
                className="!w-40"
              >
                {SECTION_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {SECTION_LABELS[s]}
                  </option>
                ))}
              </Select>
              {item.section === 'subject' && (
                <>
                  <Input
                    aria-label="과목명"
                    value={item.subjectName ?? ''}
                    onChange={(e) => update(item.id, { subjectName: e.target.value })}
                    placeholder="과목명"
                    className="!w-44"
                  />
                  <span className="text-sm text-stone-500">
                    {[item.achievement && `성취도 ${item.achievement}`, item.rank && `등급 ${item.rank}`, item.credits && `학점 ${item.credits}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </>
              )}
            </div>
            <textarea
              aria-label="내용"
              value={item.content}
              onChange={(e) => update(item.id, { content: e.target.value })}
              rows={2}
              className="field-sizing-content mt-2 w-full rounded-md border border-stone-200 px-3 py-2 text-sm leading-relaxed focus:border-accent-500 focus:outline-none"
            />
          </li>
        ))}
      </ul>

      <div className="sticky bottom-0 -mx-6 flex gap-2 border-t border-paper-dark bg-white/95 px-6 py-3 backdrop-blur">
        <Button onClick={save} disabled={included.length === 0}>
          선택한 {included.length}칸 저장
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          취소
        </Button>
        {error && <span className="self-center text-sm text-red-700">{error}</span>}
      </div>
    </div>
  )
}
