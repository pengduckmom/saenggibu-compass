// 학생 상세 > 상담 기록 탭 (PRD 4.9): 날짜·유형·주제·내용·후속 조치, 최신순 목록
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { COUNSEL_TYPE_LABELS, counselLogsOf } from '../lib/counsel'
import { db, newId } from '../lib/db'
import type { CounselLog, CounselType, Student } from '../lib/types'
import { ConfirmDialog } from './ConfirmDialog'
import { Button, EmptyState, ErrorText, Field, Input, Select } from './ui'


const todayStr = () => new Date().toLocaleDateString('sv-SE') // YYYY-MM-DD (이 컴퓨터 날짜)
const blank = () => ({ date: todayStr(), type: 'student' as CounselType, topic: '', content: '', followUp: '' })
const AREA = 'w-full rounded-md border border-stone-300 bg-white px-3 py-2 focus:border-mint-600 focus:outline-none'


export function CounselTab({ student }: { student: Student }) {
  const logs = useLiveQuery(() => counselLogsOf(student.id), [student.id])
  const [form, setForm] = useState(blank)
  const [editing, setEditing] = useState<CounselLog | null>(null)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [toDelete, setToDelete] = useState<CounselLog | null>(null)

  function close() {
    setOpen(false)
    setEditing(null)
    setForm(blank())
    setError('')
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const v = { ...form, topic: form.topic.trim(), content: form.content.trim(), followUp: form.followUp.trim() }
    if (!v.date || !v.topic) return setError('날짜와 주제는 꼭 적어 주세요.')
    if (editing) await db.counselLogs.put({ ...editing, ...v })
    else await db.counselLogs.add({ ...v, id: newId(), studentId: student.id, createdAt: Date.now() })
    close()
  }

  if (!logs) return null
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-navy-700">학생·학부모 상담 내용을 기록합니다. 보고서를 인쇄할 때 최근 상담 요약을 넣을 수 있습니다.</p>
        {!open && <Button onClick={() => setOpen(true)}>+ 상담 기록 추가</Button>}
      </div>

      {open && (
        <form onSubmit={submit} className="space-y-3 rounded-xl border border-mint-100 bg-mint-50/50 p-4">
          <div className="grid gap-3 sm:grid-cols-[10rem_10rem_1fr]">
            <Field label="날짜">
              <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </Field>
            <Field label="상담 유형">
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as CounselType })}>
                {Object.entries(COUNSEL_TYPE_LABELS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="주제">
              <Input value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="예: 2학년 선택과목 상담" />
            </Field>
          </div>
          <Field label="상담 내용">
            <textarea rows={4} className={AREA} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
          </Field>
          <Field label="후속 조치">
            <textarea
              rows={2}
              className={AREA}
              value={form.followUp}
              onChange={(e) => setForm({ ...form, followUp: e.target.value })}
              placeholder="예: 2주 뒤 진로 탐색 결과 다시 확인"
            />
          </Field>
          <ErrorText>{error}</ErrorText>
          <div className="flex gap-2">
            <Button type="submit">{editing ? '수정 저장' : '저장'}</Button>
            <Button variant="ghost" onClick={close}>
              취소
            </Button>
          </div>
        </form>
      )}

      {logs.length === 0 && !open ? (
        <EmptyState title="아직 상담 기록이 없습니다.">
          <b>+ 상담 기록 추가</b>를 눌러 첫 상담을 기록해 주세요.
        </EmptyState>
      ) : (
        <ol className="space-y-3">
          {logs.map((l) => (
            <li key={l.id} className="rounded-xl border border-stone-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-bold text-navy-900">
                  <span className="mr-2 font-normal text-stone-500">{l.date.replaceAll('-', '. ')}.</span>
                  <span className="mr-2 rounded bg-mint-100 px-1.5 py-0.5 text-xs font-medium text-mint-700">{COUNSEL_TYPE_LABELS[l.type]}</span>
                  {l.topic}
                </p>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setEditing(l)
                      setForm({ date: l.date, type: l.type, topic: l.topic, content: l.content, followUp: l.followUp })
                      setOpen(true)
                    }}
                  >
                    수정
                  </Button>
                  <Button variant="ghost" onClick={() => setToDelete(l)}>
                    삭제
                  </Button>
                </div>
              </div>
              {l.content && <p className="mt-2 whitespace-pre-wrap leading-relaxed text-navy-700">{l.content}</p>}
              {l.followUp && (
                <p className="mt-2 text-sm text-navy-700">
                  <b>후속 조치</b> {l.followUp}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="이 상담 기록을 삭제할까요?"
        confirmLabel="삭제"
        danger
        onConfirm={() => {
          if (toDelete) void db.counselLogs.delete(toDelete.id)
          setToDelete(null)
        }}
        onCancel={() => setToDelete(null)}
      >
        {toDelete?.date} “{toDelete?.topic}” 기록을 지웁니다. 되돌릴 수 없습니다.
      </ConfirmDialog>
    </div>
  )
}
