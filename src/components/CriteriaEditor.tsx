// 설정 > 평가 기준 (PRD 4.8): 기본 항목 숨기기·원상복구, 학교 자체 항목 추가·수정·삭제. 다음 분석부터 반영
import { useState } from 'react'
import { allCriteria, COMPETENCY_LABELS } from '../data/criteria'
import { newId, updateSettings } from '../lib/db'
import type { Competency, CriteriaItem, Settings } from '../lib/types'
import { ConfirmDialog } from './ConfirmDialog'
import { Button, ErrorText, Input, Select } from './ui'

const COMPETENCIES: Competency[] = ['academic', 'career', 'community', 'custom']
const EMPTY = { name: '', competency: 'custom' as Competency, description: '' }

export function CriteriaEditor({ settings }: { settings: Settings }) {
  const items = allCriteria(settings)
  const custom = settings.customCriteria ?? []
  const hidden = settings.hiddenCriteria ?? []
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [toDelete, setToDelete] = useState<CriteriaItem | null>(null)

  const toggleHidden = (id: string) =>
    void updateSettings({ hiddenCriteria: hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden, id] })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const name = form.name.trim()
    const description = form.description.trim()
    if (!name || !description) return setError('항목 이름과 평가 설명을 모두 적어 주세요.')
    if (items.some((c) => c.name === name && c.id !== editingId)) return setError('같은 이름의 항목이 이미 있습니다.')
    const next: CriteriaItem[] = editingId
      ? custom.map((c) => (c.id === editingId ? { ...c, name, description, competency: form.competency } : c))
      : [...custom, { id: `custom-${newId()}`, name, description, competency: form.competency, isDefault: false, hidden: false }]
    void updateSettings({ customCriteria: next })
    setForm(EMPTY)
    setEditingId(null)
    setError('')
  }

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-stone-200 rounded-md border border-stone-200 bg-white">
        {items.map((c) => (
          <li key={c.id} className={`flex items-start justify-between gap-3 p-3 ${c.hidden ? 'opacity-50' : ''}`}>
            <div>
              <p className="font-medium text-navy-900">
                <span className="mr-2 rounded bg-navy-50 px-1.5 text-xs text-navy-700">{COMPETENCY_LABELS[c.competency]}</span>
                {c.name}
                {!c.isDefault && <span className="ml-2 text-xs text-accent-700">학교 자체</span>}
                {c.hidden && <span className="ml-2 text-xs text-stone-500">(숨김 — 분석에서 빠짐)</span>}
              </p>
              <p className="text-sm text-stone-500">{c.description}</p>
            </div>
            <div className="flex shrink-0 gap-1">
              {c.isDefault ? (
                <Button variant="ghost" onClick={() => toggleHidden(c.id)}>
                  {c.hidden ? '다시 보이기' : '숨기기'}
                </Button>
              ) : (
                <>
                  <Button
                    variant="ghost"
                    onClick={() => (setEditingId(c.id), setForm({ name: c.name, competency: c.competency, description: c.description }), setError(''))}
                  >
                    수정
                  </Button>
                  <Button variant="ghost" onClick={() => setToDelete(c)}>
                    삭제
                  </Button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {hidden.length > 0 && (
        <Button variant="secondary" onClick={() => void updateSettings({ hiddenCriteria: [] })}>
          기본 항목 원상복구 (숨긴 {hidden.length}개 다시 보이기)
        </Button>
      )}

      <form onSubmit={submit} className="space-y-2 rounded-md border border-dashed border-stone-300 p-3">
        <p className="font-bold text-navy-900">{editingId ? '학교 자체 항목 수정' : '학교 자체 항목 추가'}</p>
        <div className="flex flex-wrap gap-2">
          <Select value={form.competency} onChange={(e) => setForm({ ...form, competency: e.target.value as Competency })} aria-label="소속 역량">
            {COMPETENCIES.map((c) => (
              <option key={c} value={c}>
                {COMPETENCY_LABELS[c]}
              </option>
            ))}
          </Select>
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="항목 이름 (예: 인성·봉사)" className="flex-1" />
        </div>
        <Input
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="평가 설명 (AI가 이 설명을 기준으로 평가합니다)"
        />
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <Button type="submit">{editingId ? '수정 저장' : '항목 추가'}</Button>
          {editingId && (
            <Button variant="ghost" onClick={() => (setEditingId(null), setForm(EMPTY), setError(''))}>
              취소
            </Button>
          )}
        </div>
      </form>
      <p className="text-sm text-stone-500">바꾼 기준은 다음 AI 분석부터 적용됩니다. 이미 받은 진단 결과는 바뀌지 않습니다.</p>

      <ConfirmDialog
        open={!!toDelete}
        title="이 항목을 삭제할까요?"
        confirmLabel="삭제"
        danger
        onConfirm={() => {
          if (toDelete) void updateSettings({ customCriteria: custom.filter((c) => c.id !== toDelete.id) })
          if (toDelete?.id === editingId) {
            setEditingId(null)
            setForm(EMPTY)
          }
          setToDelete(null)
        }}
        onCancel={() => setToDelete(null)}
      >
        “{toDelete?.name}” 항목을 지웁니다. 이미 받은 진단 결과에는 그대로 남습니다.
      </ConfirmDialog>
    </div>
  )
}
