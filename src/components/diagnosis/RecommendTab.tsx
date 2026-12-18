// 학생 상세 > 학과 추천 탭 (PRD 4.6): 추천 계열 2개·학과 5개, 1학년은 선택과목. 교사가 빼고 확정
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { PROVIDERS } from '../../data/models'
import { AiError } from '../../lib/ai'
import { AnalysisBlockedError } from '../../lib/analysis'
import { db, getSettings } from '../../lib/db'
import { SECTION_LABELS } from '../../lib/labels'
import { runRecommend, saveRecommendation } from '../../lib/recommend'
import type { Recommendation, Student } from '../../lib/types'
import { ConfirmDialog } from '../ConfirmDialog'
import { Button, ErrorText, StateBox } from '../ui'
import { BusyNote } from './DiagnosisTab'

export function RecommendTab({ student, grade }: { student: Student; grade: number }) {
  const data = useLiveQuery(async () => {
    const [recs, analysisCount, settings] = await Promise.all([
      db.recommendations.where('studentId').equals(student.id).sortBy('createdAt'),
      db.analyses.where('studentId').equals(student.id).count(),
      getSettings(),
    ])
    return { rec: recs.at(-1), hasAnalysis: analysisCount > 0, settings }
  }, [student.id])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [askRerun, setAskRerun] = useState(false)

  if (!data) return null
  const { rec, hasAnalysis, settings } = data
  const provider = settings.aiProvider
  const ready = !!provider && !!settings.apiKeys[provider]

  async function start() {
    setAskRerun(false)
    setError('')
    setBusy(true)
    try {
      await runRecommend(student.id)
    } catch (err) {
      setError(err instanceof AiError || err instanceof AnalysisBlockedError ? err.message : `추천 중 오류가 났습니다. 다시 시도해 주세요.`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-navy-700">
        학생부와 역량 진단을 바탕으로 <b>추천 계열 2개, 추천 학과 5개</b>를 제안합니다.
        {grade === 1 && ' 1학년이므로 2·3학년 선택과목 추천도 함께 나옵니다.'} 맞지 않는 학과는 빼고 확정하면 보고서에 실립니다.
      </p>
      {!hasAnalysis && <p className="text-sm text-level-4">먼저 ‘역량 진단’ 탭에서 AI 분석을 해 주세요.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => (rec ? setAskRerun(true) : void start())} disabled={busy || !ready || !hasAnalysis}>
          {rec ? '다시 추천받기' : 'AI 학과 추천 받기'}
        </Button>
        {ready && provider && <span className="text-sm text-stone-500">사용할 AI: {PROVIDERS[provider].label}</span>}
      </div>
      {busy && <BusyNote />}
      <ErrorText>{error}</ErrorText>

      {rec && <RecommendationView rec={rec} />}

      <ConfirmDialog
        open={askRerun}
        title="다시 추천받을까요?"
        confirmLabel="다시 추천받기"
        danger
        onConfirm={() => void start()}
        onCancel={() => setAskRerun(false)}
      >
        지금 추천 결과(뺀 학과·확정 포함)는 새 결과로 바뀝니다. 실패하면 지금 결과는 그대로 남습니다.
      </ConfirmDialog>
    </div>
  )
}

function RecommendationView({ rec }: { rec: Recommendation }) {
  const draft = rec.state === 'draft'
  const save = (patch: Partial<Recommendation>) => void saveRecommendation({ ...rec, ...patch })

  return (
    <StateBox state={rec.state}>
      <p className="text-sm text-stone-500">
        {new Date(rec.createdAt).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })} · {PROVIDERS[rec.aiProvider].label} 추천
      </p>
      <h4 className="mt-2 text-lg font-bold text-navy-900">추천 계열</h4>
      <p className="mt-1 flex flex-wrap gap-2">
        {rec.fields.map((f) => (
          <span key={f} className="rounded-full border border-navy-100 bg-white px-3 py-1 font-medium text-navy-700">
            {f}
          </span>
        ))}
      </p>

      <h4 className="mt-4 text-lg font-bold text-navy-900">추천 학과</h4>
      <ol className="mt-2 space-y-3">
        {rec.majors.map((m, i) => (
          <li key={i} className="rounded-md border border-stone-200 bg-white p-3">
            <div className="flex items-start justify-between gap-2">
              <p className="font-bold text-navy-900">
                {i + 1}. {m.name} <span className="text-sm font-normal text-stone-500">({m.field})</span>
              </p>
              {draft && (
                <button
                  type="button"
                  onClick={() => save({ majors: rec.majors.filter((_, j) => j !== i) })}
                  className="text-sm text-stone-400 hover:text-red-700"
                >
                  × 빼기
                </button>
              )}
            </div>
            <p className="mt-1 leading-relaxed">{m.reason}</p>
            {m.evidence.map((e, k) => (
              <p key={k} className="mt-1 border-l-2 border-accent-500/40 pl-2 text-sm">
                <span className="font-medium text-accent-700">
                  [{e.grade}학년 {SECTION_LABELS[e.section]}
                  {e.subjectName ? ` · ${e.subjectName}` : ''}]
                </span>{' '}
                “{e.quote}”
                {e.verified === false && <span className="ml-1 rounded bg-amber-100 px-1 text-xs text-amber-900">⚠ 학생부에서 같은 문장을 찾지 못함</span>}
              </p>
            ))}
            <p className="mt-2 text-sm text-navy-700">
              <b>관련 과목</b> {m.relatedSubjects.join(', ')}
            </p>
            <p className="text-sm text-navy-700">
              <b>더 준비하면 좋을 점</b> {m.toPrepare}
            </p>
          </li>
        ))}
      </ol>

      {rec.electives.length > 0 && (
        <>
          <h4 className="mt-4 text-lg font-bold text-navy-900">2·3학년 추천 선택과목</h4>
          <ul className="mt-2 space-y-1">
            {rec.electives.map((e, i) => (
              <li key={i} className="flex items-start justify-between gap-2">
                <span>
                  <b>{e.name}</b> — {e.reason}
                </span>
                {draft && (
                  <button
                    type="button"
                    onClick={() => save({ electives: rec.electives.filter((_, j) => j !== i) })}
                    className="text-sm text-stone-400 hover:text-red-700"
                  >
                    ×
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-4 flex gap-2">
        {draft ? (
          <Button onClick={() => save({ state: 'confirmed' })} disabled={rec.majors.length === 0}>
            추천 결과 확정
          </Button>
        ) : (
          <Button variant="ghost" onClick={() => save({ state: 'draft' })}>
            확정 취소
          </Button>
        )}
      </div>
    </StateBox>
  )
}
