// 학생 상세 > 면접 대비 탭 (PRD 4.10): 예상 질문 10개, 질문 의도와 답변 준비 포인트 (모범 답안 없음)
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { PROVIDERS } from '../../data/models'
import { AiError } from '../../lib/ai'
import { AnalysisBlockedError } from '../../lib/analysis'
import { db, getSettings } from '../../lib/db'
import { INTERVIEW_CATEGORY_LABELS, runInterview } from '../../lib/interview'
import type { Student } from '../../lib/types'
import { ConfirmDialog } from '../ConfirmDialog'
import { Button, ErrorText } from '../ui'
import { BusyNote } from './DiagnosisTab'

export function InterviewTab({ student }: { student: Student }) {
  const data = useLiveQuery(async () => {
    const [sets, settings, entryCount] = await Promise.all([
      db.interviewSets.where('studentId').equals(student.id).sortBy('createdAt'),
      getSettings(),
      db.records.where('studentId').equals(student.id).count(),
    ])
    return { set: sets.at(-1), settings, entryCount }
  }, [student.id])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [askRerun, setAskRerun] = useState(false)

  if (!data) return null
  const { set, settings, entryCount } = data
  const provider = settings.aiProvider
  const ready = !!provider && !!settings.apiKeys[provider]

  async function start() {
    setAskRerun(false)
    setError('')
    setBusy(true)
    try {
      await runInterview(student.id)
    } catch (err) {
      setError(err instanceof AiError || err instanceof AnalysisBlockedError ? err.message : '질문을 만드는 중 오류가 났습니다. 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-navy-700">
        학생부를 바탕으로 서류 기반 면접의 <b>예상 질문 10개</b>(전공 적합 4, 활동 확인 4, 인성·공동체 2)를 만듭니다. 질문마다 의도와 답변 준비
        포인트가 붙고, 모범 답안은 만들지 않습니다.
      </p>
      {entryCount === 0 && <p className="text-sm text-level-4">먼저 ‘학생부 입력’ 탭에서 학생부를 넣어 주세요.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => (set ? setAskRerun(true) : void start())} disabled={busy || !ready || entryCount === 0}>
          {set ? '질문 다시 만들기' : 'AI 예상 질문 만들기'}
        </Button>
        {ready && provider && <span className="text-sm text-stone-500">사용할 AI: {PROVIDERS[provider].label}</span>}
      </div>
      {busy && <BusyNote />}
      <ErrorText>{error}</ErrorText>

      {set && (
        <div>
          <p className="mb-3 text-sm text-stone-500">
            {new Date(set.createdAt).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })} · {PROVIDERS[set.aiProvider].label}로 만든 질문
          </p>
          <ol className="space-y-3">
            {set.questions.map((q, i) => (
              <li key={i} className="break-inside-avoid rounded-xl border border-stone-200 bg-white p-4">
                <p className="font-bold text-navy-900">
                  <span className="mr-2 rounded bg-mint-100 px-1.5 py-0.5 text-xs font-medium text-mint-700">{INTERVIEW_CATEGORY_LABELS[q.category]}</span>
                  Q{i + 1}. {q.question}
                </p>
                <p className="mt-2 text-sm text-navy-700">
                  <b>질문 의도</b> {q.intent}
                </p>
                <p className="mt-1 text-sm font-bold text-navy-700">답변 준비 포인트</p>
                <ul className="list-disc pl-5 text-sm text-navy-700">
                  {q.prepPoints.map((p, k) => (
                    <li key={k}>{p}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </div>
      )}

      <ConfirmDialog
        open={askRerun}
        title="질문을 다시 만들까요?"
        confirmLabel="다시 만들기"
        danger
        onConfirm={() => void start()}
        onCancel={() => setAskRerun(false)}
      >
        지금 질문은 새 질문으로 바뀝니다. 실패하면 지금 질문은 그대로 남습니다.
      </ConfirmDialog>
    </div>
  )
}
