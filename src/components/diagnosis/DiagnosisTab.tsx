// 학생 상세 > 역량 진단 탭: AI 분석 시작, 항목별 검토·수정·확정 (PRD 4.4, 6장)
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { COMPETENCY_LABELS, DEFAULT_CRITERIA } from '../../data/criteria'
import { PROVIDERS } from '../../data/models'
import { AiError } from '../../lib/ai'
import { AnalysisBlockedError, progressOf, runAnalysis } from '../../lib/analysis'
import { db, getSettings } from '../../lib/db'
import type { Analysis, Competency, Student } from '../../lib/types'
import { ConfirmDialog } from '../ConfirmDialog'
import { SendPreview } from '../SendPreview'
import { Button, ErrorText } from '../ui'
import { CompetencyCard } from './CompetencyCard'
import { SummaryCard } from './SummaryCard'

const COMPETENCY_ORDER: Competency[] = ['academic', 'career', 'community']

export function DiagnosisTab({ student }: { student: Student }) {
  const data = useLiveQuery(async () => {
    const [analyses, recordCount, settings] = await Promise.all([
      db.analyses.where('studentId').equals(student.id).sortBy('createdAt'),
      db.records.where('studentId').equals(student.id).count(),
      getSettings(),
    ])
    return { analysis: analyses.at(-1), recordCount, settings }
  }, [student.id])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [askRerun, setAskRerun] = useState(false)

  if (!data) return null
  const { analysis, recordCount, settings } = data
  const provider = settings.aiProvider
  const ready = !!provider && !!settings.apiKeys[provider]

  async function start() {
    setAskRerun(false)
    setError('')
    setBusy(true)
    try {
      await runAnalysis(student.id)
    } catch (err) {
      setError(
        err instanceof AiError || err instanceof AnalysisBlockedError
          ? err.message
          : `분석 중 예상하지 못한 오류가 났습니다. 다시 시도해 주세요. (${err instanceof Error ? err.message : String(err)})`,
      )
    } finally {
      setBusy(false)
    }
  }

  const startButton = (
    <Button onClick={() => (analysis ? setAskRerun(true) : void start())} disabled={busy || !ready || recordCount === 0}>
      {analysis ? '다시 분석' : 'AI 분석 시작'}
    </Button>
  )

  return (
    <div className="space-y-5">
      {/* 분석 전 안내 / 분석 결과 머리 */}
      {!analysis ? (
        <div className="space-y-2">
          <p className="text-navy-700">
            입력한 학생부를 AI가 읽고 3대 역량(학업·진로·공동체) 10개 항목을 진단합니다. 결과는 <b>AI 초안</b>이며, 선생님이 항목마다 확인하고{' '}
            <b>확정</b>해야 보고서에 실립니다.
          </p>
          {recordCount === 0 && <p className="text-sm text-level-4">먼저 ‘학생부 입력’ 탭에서 학생부를 넣어 주세요.</p>}
        </div>
      ) : (
        <AnalysisHeader analysis={analysis} />
      )}

      {!ready && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          AI가 아직 연결되지 않았습니다. <Link to="/settings" className="underline">설정 → AI 연결</Link>에서 AI를 고르고 API 키를 입력해 주세요.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {startButton}
        {ready && provider && <span className="text-sm text-stone-500">사용할 AI: {PROVIDERS[provider].label}</span>}
      </div>
      {busy && <BusyNote />}
      <ErrorText>{error}</ErrorText>

      <SendPreview studentId={student.id} />

      {analysis && (
        <>
          {COMPETENCY_ORDER.map((comp) => {
            const items = analysis.competencies.filter((c) => c.competency === comp)
            if (!items.length) return null
            return (
              <section key={comp} className="space-y-3">
                <h3 className="border-b border-paper-dark pb-1 font-serif text-xl font-bold text-navy-700">{COMPETENCY_LABELS[comp]}</h3>
                {items.map((c) => (
                  <CompetencyCard
                    key={c.itemId}
                    analysis={analysis}
                    result={c}
                    criteria={DEFAULT_CRITERIA.find((d) => d.id === c.itemId)}
                  />
                ))}
              </section>
            )
          })}
          <section className="space-y-3">
            <h3 className="border-b border-paper-dark pb-1 font-serif text-xl font-bold text-navy-700">종합</h3>
            <SummaryCard analysis={analysis} field="strengths" />
            <SummaryCard analysis={analysis} field="weaknesses" />
            <SummaryCard analysis={analysis} field="careerConsistency" />
            <SummaryCard analysis={analysis} field="keywords" />
          </section>
        </>
      )}

      <ConfirmDialog
        open={askRerun}
        title="다시 분석할까요?"
        confirmLabel="다시 분석"
        danger
        onConfirm={() => void start()}
        onCancel={() => setAskRerun(false)}
      >
        지금 결과{analysis && progressOf(analysis).done > 0 ? `(확정한 ${progressOf(analysis).done}곳 포함)` : ''}는 새 분석 결과로 바뀌고, 고치거나
        확정한 내용도 사라집니다. 새 결과는 다시 확인·확정해야 합니다. 분석이 실패하면 지금 결과는 그대로 남습니다.
      </ConfirmDialog>
    </div>
  )
}

function AnalysisHeader({ analysis }: { analysis: Analysis }) {
  const { done, total } = progressOf(analysis)
  const allDone = done === total
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-navy-50 px-4 py-3">
      <p className="text-sm text-navy-700">
        {new Date(analysis.createdAt).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })} ·{' '}
        {PROVIDERS[analysis.aiProvider].label} 분석
      </p>
      <p className={`font-semibold ${allDone ? 'text-accent-700' : 'text-navy-700'}`}>
        {allDone ? '✓ 모두 확정했습니다. 보고서에 실을 수 있습니다.' : `확정 ${done} / ${total}`}
      </p>
    </div>
  )
}

export function BusyNote() {
  const [sec, setSec] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setSec((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [])
  return (
    <p role="status" className="flex items-center gap-2 text-navy-700">
      <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-navy-100 border-t-navy-700" />
      AI가 학생부를 읽고 있습니다… {sec}초 (보통 30초~2분 걸립니다. 다른 화면으로 가도 분석은 계속됩니다.)
    </p>
  )
}
