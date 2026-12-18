// 예상 면접 질문 실행·저장 (PRD 4.10)
import { buildInterviewPrompt, INTERVIEW_SCHEMA, INTERVIEW_SYSTEM } from '../prompts/interview'
import { analyze } from './ai'
import { prepareAiInput } from './aiInput'
import { AnalysisBlockedError } from './analysis'
import { db, newId } from './db'
import { pseudonymize, restoreName } from './pseudonymize'
import type { InterviewCategory, InterviewSet } from './types'

export const INTERVIEW_CATEGORY_LABELS: Record<InterviewCategory, string> = {
  major: '전공 적합',
  activity: '활동 확인',
  character: '인성·공동체',
}
const LIMITS: Record<InterviewCategory, number> = { major: 4, activity: 4, character: 2 }

export async function runInterview(studentId: string) {
  const input = await prepareAiInput(studentId)
  if (input.entryCount === 0) throw new AnalysisBlockedError('입력한 학생부가 없습니다.')
  if (input.leaks.length) throw new AnalysisBlockedError(`가명처리 뒤에도 “${input.leaks.join('”, “')}”이(가) 남아 있어 보내지 않았습니다.`)
  const student = await db.students.get(studentId)
  // 확정한 학과 추천이 있으면 첫 학과를 함께 알려 줌
  const rec = (await db.recommendations.where('studentId').equals(studentId).sortBy('createdAt')).at(-1)
  const major = [student?.desiredCareer, rec?.state === 'confirmed' ? rec.majors[0]?.name : ''].filter(Boolean).join(' / ')

  const { data, provider } = await analyze<{ questions: InterviewSet['questions'] }>({
    system: INTERVIEW_SYSTEM,
    prompt: buildInterviewPrompt(input.text, pseudonymize(major, input.ctx).text),
    schema: INTERVIEW_SCHEMA,
    maxTokens: 16000,
  })

  const real = (s: unknown) => restoreName(String(s ?? '').trim(), input.ctx)
  const count: Record<InterviewCategory, number> = { major: 0, activity: 0, character: 0 }
  const questions = (data.questions ?? [])
    .filter((q) => q?.question?.trim() && q.category in LIMITS && count[q.category]++ < LIMITS[q.category])
    .map((q) => ({
      category: q.category,
      question: real(q.question),
      intent: real(q.intent),
      prepPoints: (q.prepPoints ?? []).map(real).filter(Boolean).slice(0, 3),
    }))
    .sort((a, b) => Object.keys(LIMITS).indexOf(a.category) - Object.keys(LIMITS).indexOf(b.category))

  const set: InterviewSet = { id: newId(), studentId, createdAt: Date.now(), aiProvider: provider, questions }
  await db.transaction('rw', db.interviewSets, async () => {
    await db.interviewSets.where('studentId').equals(studentId).delete()
    await db.interviewSets.add(set)
  })
  return set
}
