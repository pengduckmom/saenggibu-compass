// 학과·계열 추천 실행·저장 (PRD 4.6)
import { DEFAULT_CRITERIA } from '../data/criteria'
import { buildRecommendPrompt, RECOMMEND_SCHEMA, RECOMMEND_SYSTEM, type RecommendResponse } from '../prompts/recommend'
import { analyze } from './ai'
import { prepareAiInput } from './aiInput'
import { AnalysisBlockedError, quoteFound } from './analysis'
import { db, newId } from './db'
import { LEVEL_LABELS } from './labels'
import { pseudonymize, restoreName } from './pseudonymize'
import { SECTION_ORDER } from './records'
import type { Analysis, Recommendation } from './types'

/** 진단 결과(화면용 실명 포함)를 다시 가명처리해 AI에 보낼 요약으로 만듭니다. */
export function diagnosisSummary(a: Analysis) {
  const lines = a.competencies.map((c) => `- ${DEFAULT_CRITERIA.find((d) => d.id === c.itemId)?.name ?? c.itemId}: ${LEVEL_LABELS[c.level]}`)
  return [
    ...lines,
    `강점: ${a.strengths.join(' / ')}`,
    `보완점: ${a.weaknesses.join(' / ')}`,
    `진로 일관성: ${a.careerConsistency}`,
    `키워드: ${a.keywords.join(', ')}`,
  ].join('\n')
}

export async function runRecommend(studentId: string) {
  const input = await prepareAiInput(studentId)
  if (input.entryCount === 0) throw new AnalysisBlockedError('입력한 학생부가 없습니다.')
  if (input.leaks.length) throw new AnalysisBlockedError(`가명처리 뒤에도 “${input.leaks.join('”, “')}”이(가) 남아 있어 보내지 않았습니다.`)
  const analyses = await db.analyses.where('studentId').equals(studentId).sortBy('createdAt')
  const analysis = analyses.at(-1)
  if (!analysis) throw new AnalysisBlockedError('먼저 ‘역량 진단’ 탭에서 AI 분석을 해 주세요. 추천은 진단 결과를 바탕으로 합니다.')
  const student = await db.students.get(studentId)
  const classroom = student && (await db.classrooms.get(student.classroomId))
  const isFirstGrade = classroom?.grade === 1

  const diagnosis = pseudonymize(diagnosisSummary(analysis), input.ctx).text
  const { data, provider } = await analyze<RecommendResponse>({
    system: RECOMMEND_SYSTEM,
    prompt: buildRecommendPrompt(input.text, diagnosis, isFirstGrade),
    schema: RECOMMEND_SCHEMA,
    maxTokens: 32000,
  })

  const real = (s: unknown) => restoreName(String(s ?? '').trim(), input.ctx)
  const rec: Recommendation = {
    id: newId(),
    studentId,
    createdAt: Date.now(),
    aiProvider: provider,
    fields: (data.fields ?? []).map(real).filter(Boolean).slice(0, 2),
    majors: (data.majors ?? []).slice(0, 5).map((m) => ({
      name: real(m.name),
      field: real(m.field),
      reason: real(m.reason),
      evidence: (m.evidence ?? [])
        .filter((e) => e?.quote?.trim())
        .map((e) => ({
          section: SECTION_ORDER.includes(e.section) ? e.section : 'autonomy',
          grade: Math.min(3, Math.max(1, Math.round(Number(e.grade) || 1))),
          subjectName: e.subjectName?.trim() || undefined,
          quote: real(e.quote),
          verified: quoteFound(e.quote, input.text),
        })),
      relatedSubjects: (m.relatedSubjects ?? []).map(real).filter(Boolean),
      toPrepare: real(m.toPrepare),
    })),
    electives: isFirstGrade ? (data.electives ?? []).map((e) => ({ name: real(e.name), reason: real(e.reason) })).filter((e) => e.name) : [],
    state: 'draft',
  }
  await db.transaction('rw', db.recommendations, async () => {
    await db.recommendations.where('studentId').equals(studentId).delete()
    await db.recommendations.add(rec)
  })
  return rec
}

export async function saveRecommendation(rec: Recommendation) {
  await db.recommendations.put(rec)
}
