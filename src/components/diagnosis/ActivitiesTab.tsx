// 학생 상세 > 보완 활동 탭 (PRD 4.7): 탐구 주제·도서·교내 활동, 1학년은 2학년 활동 묶음. 교사가 빼고 확정
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { PROVIDERS } from '../../data/models'
import { hasNextYear, runActivities, saveActivityPlan } from '../../lib/activities'
import { AiError } from '../../lib/ai'
import { AnalysisBlockedError } from '../../lib/analysis'
import { db, getSettings } from '../../lib/db'
import type { ActivityIdea, ActivityPlan, Student } from '../../lib/types'
import { ConfirmDialog } from '../ConfirmDialog'
import { Button, ErrorText, StateBox } from '../ui'
import { BusyNote } from './DiagnosisTab'

export function ActivitiesTab({ student, grade }: { student: Student; grade: number }) {
  const data = useLiveQuery(async () => {
    const [plans, analysisCount, settings] = await Promise.all([
      db.activityPlans.where('studentId').equals(student.id).sortBy('createdAt'),
      db.analyses.where('studentId').equals(student.id).count(),
      getSettings(),
    ])
    return { plan: plans.at(-1), hasAnalysis: analysisCount > 0, settings }
  }, [student.id])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [askRerun, setAskRerun] = useState(false)

  if (!data) return null
  const { plan, hasAnalysis, settings } = data
  const provider = settings.aiProvider
  const ready = !!provider && !!settings.apiKeys[provider]

  async function start() {
    setAskRerun(false)
    setError('')
    setBusy(true)
    try {
      await runActivities(student.id)
    } catch (err) {
      setError(err instanceof AiError || err instanceof AnalysisBlockedError ? err.message : '제안을 받는 중 오류가 났습니다. 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-navy-700">
        역량 진단의 ‘보완 필요’ 항목을 중심으로 <b>탐구 주제 3개, 관련 도서 3권, 교내 활동 3개</b>를 제안합니다.
        {grade === 1 && ' 1학년이므로 2학년에 할 추가 활동·보완 활동·선택과목 탐구 방향을 따로 묶어 제안합니다.'} 학과 추천을 먼저 받으면
        추천 선택과목과 연결됩니다.
      </p>
      {!hasAnalysis && <p className="text-sm text-level-4">먼저 ‘역량 진단’ 탭에서 AI 분석을 해 주세요.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => (plan ? setAskRerun(true) : void start())} disabled={busy || !ready || !hasAnalysis}>
          {plan ? '다시 제안받기' : 'AI 보완 활동 제안 받기'}
        </Button>
        {ready && provider && <span className="text-sm text-stone-500">사용할 AI: {PROVIDERS[provider].label}</span>}
      </div>
      {busy && <BusyNote />}
      <ErrorText>{error}</ErrorText>

      {plan && <PlanView plan={plan} />}

      <ConfirmDialog
        open={askRerun}
        title="다시 제안받을까요?"
        confirmLabel="다시 제안받기"
        danger
        onConfirm={() => void start()}
        onCancel={() => setAskRerun(false)}
      >
        지금 제안(뺀 항목·확정 포함)은 새 결과로 바뀝니다. 실패하면 지금 결과는 그대로 남습니다.
      </ConfirmDialog>
    </div>
  )
}

function PlanView({ plan }: { plan: ActivityPlan }) {
  const draft = plan.state === 'draft'
  const save = (patch: Partial<ActivityPlan>) => void saveActivityPlan({ ...plan, ...patch })
  const ny = plan.nextYear
  const remove = <T,>(list: T[], i: number) => list.filter((_, j) => j !== i)

  const ideaList = (title: string, list: ActivityIdea[], onSet: (l: ActivityIdea[]) => void) =>
    list.length > 0 && (
      <Group title={title}>
        {list.map((a, i) => (
          <Item key={i} onRemove={draft ? () => onSet(remove(list, i)) : undefined}>
            <b>{a.title}</b> — {a.why}
            {a.linkedItem && <span className="ml-1 rounded bg-navy-50 px-1.5 text-xs text-navy-700">{a.linkedItem}</span>}
          </Item>
        ))}
      </Group>
    )

  return (
    <StateBox state={plan.state}>
      <p className="text-sm text-stone-500">
        {new Date(plan.createdAt).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })} · {PROVIDERS[plan.aiProvider].label} 제안
      </p>
      {ideaList('탐구 주제', plan.topics, (topics) => save({ topics }))}
      {plan.books.length > 0 && (
        <Group title="관련 도서">
          {plan.books.map((b, i) => (
            <Item key={i} onRemove={draft ? () => save({ books: remove(plan.books, i) }) : undefined}>
              <b>{b.title}</b> ({b.author}) — {b.why}
              <span className="ml-1 rounded bg-amber-100 px-1 text-xs text-amber-900" title="AI가 없는 책을 만들어 낼 수 있습니다.">
                ⚠ 실제 있는 책인지 확인 필요
              </span>
            </Item>
          ))}
        </Group>
      )}
      {ideaList('교내 활동 아이디어', plan.activities, (activities) => save({ activities }))}

      {hasNextYear(plan) && (
        <div className="mt-5 rounded-md border border-navy-100 bg-navy-50/50 p-3">
          <h4 className="font-serif text-lg font-bold text-navy-700">2학년에 할 활동</h4>
          {ideaList('1학년 활동을 이어가는 추가 활동', ny.extensions, (extensions) => save({ nextYear: { ...ny, extensions } }))}
          {ideaList('부족한 역량을 채우는 보완 활동', ny.supplements, (supplements) => save({ nextYear: { ...ny, supplements } }))}
          {ny.electiveInquiries.length > 0 && (
            <Group title="선택과목 세특에서 이어갈 탐구 방향">
              {ny.electiveInquiries.map((e, i) => (
                <Item key={i} onRemove={draft ? () => save({ nextYear: { ...ny, electiveInquiries: remove(ny.electiveInquiries, i) } }) : undefined}>
                  <b>{e.subject}</b> — {e.direction}
                </Item>
              ))}
            </Group>
          )}
        </div>
      )}

      <div className="mt-4">
        {draft ? (
          <Button onClick={() => save({ state: 'confirmed' })}>보완 활동 확정</Button>
        ) : (
          <Button variant="ghost" onClick={() => save({ state: 'draft' })}>
            확정 취소
          </Button>
        )}
      </div>
    </StateBox>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <h5 className="font-bold text-navy-900">{title}</h5>
      <ul className="mt-1 space-y-1.5">{children}</ul>
    </div>
  )
}

function Item({ children, onRemove }: { children: React.ReactNode; onRemove?: () => void }) {
  return (
    <li className="flex items-start justify-between gap-2 leading-relaxed">
      <span>{children}</span>
      {onRemove && (
        <button type="button" onClick={onRemove} className="text-sm text-stone-400 hover:text-red-700" aria-label="빼기">
          ×
        </button>
      )}
    </li>
  )
}
