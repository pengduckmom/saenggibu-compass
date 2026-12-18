// AI 역량 진단 실행·저장과 교사 검토(수정·확정) (PRD 4.4)
import { activeCriteriaOf } from '../data/criteria'
import { analyzeSchema, ANALYZE_SYSTEM, buildAnalyzePrompt, type AnalyzeResponse } from '../prompts/analyze'
import { analyze } from './ai'
import { prepareAiInput } from './aiInput'
import { db, newId, getSettings } from './db'
import { restoreName, type MaskContext } from './pseudonymize'
import { SECTION_ORDER } from './records'
import type { Analysis, CompetencyResult, CriteriaItem, Evidence, ItemState } from './types'

export type SummaryField = keyof Analysis['summaryState']

/** 1단계는 기본 10개 항목만 씁니다. (학교 자체 항목은 2단계) */
export async function activeCriteria(): Promise<CriteriaItem[]> {
  return activeCriteriaOf(await getSettings())
}

export class AnalysisBlockedError extends Error {}

/** 학생 한 명을 분석해 저장합니다. 성공하면 이전 결과를 새 결과로 바꿉니다. */
export async function runAnalysis(studentId: string) {
  const input = await prepareAiInput(studentId)
  if (input.entryCount === 0) throw new AnalysisBlockedError('입력한 학생부가 없습니다. 학생부 입력 탭에서 먼저 내용을 넣어 주세요.')
  if (input.leaks.length)
    throw new AnalysisBlockedError(
      `가명처리 뒤에도 “${input.leaks.join('”, “')}”이(가) 남아 있어 보내지 않았습니다. ‘AI로 보낼 내용 보기’에서 확인해 주세요.`,
    )

  const criteria = await activeCriteria()
  if (!criteria.length) throw new AnalysisBlockedError('평가 항목이 하나도 없습니다. 설정 > 평가 기준에서 항목을 보이게 해 주세요.')
  const { data, provider } = await analyze<AnalyzeResponse>({
    system: ANALYZE_SYSTEM,
    prompt: buildAnalyzePrompt(input.text, criteria),
    schema: analyzeSchema(criteria),
    maxTokens: 32000,
  })

  const result = normalize(data, criteria, input.text, input.ctx)
  const analysis: Analysis = {
    id: newId(),
    studentId,
    createdAt: Date.now(),
    aiProvider: provider,
    ...result,
    summaryState: { strengths: 'draft', weaknesses: 'draft', careerConsistency: 'draft', keywords: 'draft' },
  }
  await db.transaction('rw', [db.analyses, db.students], async () => {
    await db.analyses.where('studentId').equals(studentId).delete()
    await db.analyses.add(analysis)
    await db.students.update(studentId, { status: 'analyzed' })
  })
  return analysis
}

/** 비교용: 띄어쓰기·문장부호를 빼고 봅니다. */
const squash = (s: string) => s.replace(/[\s.,·'"“”‘’()[\]…~!?-]/g, '')

/** 인용문이 실제 학생부에 있는지 확인합니다. ('…'로 줄인 인용은 조각마다 확인) */
export function quoteFound(quote: string, recordText: string) {
  const hay = squash(recordText)
  const pieces = quote.split(/…|\.\.\./).map(squash).filter((p) => p.length >= 4)
  return pieces.length > 0 && pieces.every((p) => hay.includes(p))
}

/** AI 답을 저장할 모양으로 다듬습니다: 빠진 항목 채우기, 수준 범위 맞추기, 근거 확인, 실명 되돌리기 */
export function normalize(data: AnalyzeResponse, criteria: CriteriaItem[], maskedText: string, ctx: Pick<MaskContext, 'realName' | 'alias'>) {
  const real = (s: unknown) => restoreName(String(s ?? '').trim(), ctx)
  const list = (a: unknown, n: number) => (Array.isArray(a) ? a.map(real).filter(Boolean).slice(0, n) : [])

  const competencies: CompetencyResult[] = criteria.map((c) => {
    const found = data.competencies?.find((r) => r.itemId === c.id)
    const evidence: Evidence[] = (found?.evidence ?? [])
      .filter((e) => e?.quote?.trim())
      .map((e) => ({
        section: SECTION_ORDER.includes(e.section) ? e.section : 'autonomy',
        grade: Math.min(3, Math.max(1, Math.round(Number(e.grade) || 1))),
        subjectName: e.subjectName?.trim() || undefined,
        quote: real(e.quote),
        verified: quoteFound(e.quote, maskedText),
      }))
    const level = Math.min(4, Math.max(1, Math.round(Number(found?.level) || 4))) as CompetencyResult['level']
    return {
      competency: c.competency,
      itemId: c.id,
      itemName: c.name,
      itemDescription: c.description,
      level: found ? level : 4,
      comment: found ? real(found.comment) : '학생부에서 근거를 찾기 어려움 (AI가 이 항목에 답하지 않았습니다)',
      evidence,
      state: 'draft',
    }
  })

  return {
    competencies,
    strengths: list(data.strengths, 3),
    weaknesses: list(data.weaknesses, 3),
    careerConsistency: real(data.careerConsistency),
    keywords: list(data.keywords, 5),
  }
}

/** 모두 확정했는지에 따라 학생 상태를 맞춥니다. */
function allConfirmed(a: Analysis) {
  return a.competencies.every((c) => c.state === 'confirmed') && Object.values(a.summaryState).every((s) => s === 'confirmed')
}

async function saveAnalysis(next: Analysis) {
  await db.transaction('rw', [db.analyses, db.students], async () => {
    await db.analyses.put(next)
    await db.students.update(next.studentId, { status: allConfirmed(next) ? 'confirmed' : 'analyzed' })
  })
}

export async function updateCompetency(analysis: Analysis, itemId: string, patch: Partial<Omit<CompetencyResult, 'itemId'>>) {
  await saveAnalysis({
    ...analysis,
    competencies: analysis.competencies.map((c) => (c.itemId === itemId ? { ...c, ...patch } : c)),
  })
}

export async function updateSummary<F extends SummaryField>(
  analysis: Analysis,
  field: F,
  value: Analysis[F] | undefined,
  state: ItemState,
) {
  await saveAnalysis({
    ...analysis,
    ...(value !== undefined ? { [field]: value } : {}),
    summaryState: { ...analysis.summaryState, [field]: state },
  })
}

export function progressOf(a: Analysis) {
  const states = [...a.competencies.map((c) => c.state), ...Object.values(a.summaryState)]
  return { done: states.filter((s) => s === 'confirmed').length, total: states.length }
}
