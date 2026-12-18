// 보완 활동 제안 실행·저장 (PRD 4.7)
import { ACTIVITIES_SCHEMA, ACTIVITIES_SYSTEM, buildActivitiesPrompt } from '../prompts/activities'
import { analyze } from './ai'
import { prepareAiInput } from './aiInput'
import { AnalysisBlockedError } from './analysis'
import { db, newId } from './db'
import { pseudonymize, restoreName } from './pseudonymize'
import { diagnosisSummary } from './recommend'
import type { ActivityIdea, ActivityPlan } from './types'

type Raw = Omit<ActivityPlan, 'id' | 'studentId' | 'createdAt' | 'aiProvider' | 'state'>

export async function runActivities(studentId: string) {
  const input = await prepareAiInput(studentId)
  if (input.entryCount === 0) throw new AnalysisBlockedError('입력한 학생부가 없습니다.')
  if (input.leaks.length) throw new AnalysisBlockedError(`가명처리 뒤에도 “${input.leaks.join('”, “')}”이(가) 남아 있어 보내지 않았습니다.`)
  const analysis = (await db.analyses.where('studentId').equals(studentId).sortBy('createdAt')).at(-1)
  if (!analysis) throw new AnalysisBlockedError('먼저 ‘역량 진단’ 탭에서 AI 분석을 해 주세요. 보완 활동은 진단 결과를 바탕으로 합니다.')
  const rec = (await db.recommendations.where('studentId').equals(studentId).sortBy('createdAt')).at(-1)
  const student = await db.students.get(studentId)
  const isFirstGrade = (student && (await db.classrooms.get(student.classroomId)))?.grade === 1

  const mask = (s: string) => pseudonymize(s, input.ctx).text
  const { data, provider } = await analyze<Raw>({
    system: ACTIVITIES_SYSTEM,
    prompt: buildActivitiesPrompt(input.text, mask(diagnosisSummary(analysis)), (rec?.electives ?? []).map((e) => e.name), isFirstGrade),
    schema: ACTIVITIES_SCHEMA,
    maxTokens: 32000,
  })

  const real = (s: unknown) => restoreName(String(s ?? '').trim(), input.ctx)
  const ideas = (a: ActivityIdea[] | undefined, n: number) =>
    (a ?? []).slice(0, n).map((i) => ({ title: real(i.title), why: real(i.why), linkedItem: real(i.linkedItem) })).filter((i) => i.title)
  const ny = data.nextYear
  const plan: ActivityPlan = {
    id: newId(),
    studentId,
    createdAt: Date.now(),
    aiProvider: provider,
    topics: ideas(data.topics, 3),
    books: (data.books ?? []).slice(0, 3).map((b) => ({ title: real(b.title), author: real(b.author), why: real(b.why) })).filter((b) => b.title),
    activities: ideas(data.activities, 3),
    nextYear: isFirstGrade
      ? {
          extensions: ideas(ny?.extensions, 3),
          supplements: ideas(ny?.supplements, 3),
          electiveInquiries: (ny?.electiveInquiries ?? []).slice(0, 4).map((e) => ({ subject: real(e.subject), direction: real(e.direction) })),
        }
      : { extensions: [], supplements: [], electiveInquiries: [] },
    state: 'draft',
  }
  await db.transaction('rw', db.activityPlans, async () => {
    await db.activityPlans.where('studentId').equals(studentId).delete()
    await db.activityPlans.add(plan)
  })
  return plan
}

export const saveActivityPlan = (plan: ActivityPlan) => db.activityPlans.put(plan)

export const hasNextYear = (p: ActivityPlan) =>
  p.nextYear.extensions.length + p.nextYear.supplements.length + p.nextYear.electiveInquiries.length > 0
