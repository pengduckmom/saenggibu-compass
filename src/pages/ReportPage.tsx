// 인쇄용 상담 보고서 (PRD 4.5): A4 세로, 교사가 확정한 내용만 싣습니다.
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { RadarChart } from '../components/report/RadarChart'
import { COUNSEL_TYPE_LABELS, counselLogsOf } from '../lib/counsel'
import { Button } from '../components/ui'
import { COMPETENCY_LABELS, itemNameOf } from '../data/criteria'
import { progressOf } from '../lib/analysis'
import { db, getSettings } from '../lib/db'
import { LEVEL_LABELS, SECTION_LABELS } from '../lib/labels'
import type { Analysis, Competency, CompetencyResult } from '../lib/types'

const COMPETENCY_ORDER: Competency[] = ['academic', 'career', 'community', 'custom']

/** 레이더 차트 축에 쓰는 짧은 이름 */
const SHORT_NAMES: Record<string, string> = {
  'academic-achievement': '학업성취도',
  'academic-attitude': '학업태도',
  'academic-inquiry': '탐구력',
  'career-courses': '전공 교과 이수',
  'career-achievement': '전공 교과 성취',
  'career-exploration': '진로 탐색',
  'community-collaboration': '협업·소통',
  'community-caring': '나눔·배려',
  'community-integrity': '성실·규칙준수',
  'community-leadership': '리더십',
}

const LEVEL_TEXT_CLASS = { 1: 'text-level-1', 2: 'text-level-2', 3: 'text-level-3', 4: 'text-level-4' } as const

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function ReportPage() {
  const { studentId = '' } = useParams()
  const data = useLiveQuery(async () => {
    const student = await db.students.get(studentId)
    if (!student) return { student: undefined }
    const [classroom, analyses, settings, recs] = await Promise.all([
      db.classrooms.get(student.classroomId),
      db.analyses.where('studentId').equals(studentId).sortBy('createdAt'),
      getSettings(),
      db.recommendations.where('studentId').equals(studentId).sortBy('createdAt'),
    ])
    const rec = recs.at(-1)
    const plan = (await db.activityPlans.where('studentId').equals(studentId).sortBy('createdAt')).at(-1)
    return {
      student,
      classroom,
      analysis: analyses.at(-1),
      settings,
      rec: rec?.state === 'confirmed' ? rec : undefined,
      plan: plan?.state === 'confirmed' ? plan : undefined,
      counsels: (await counselLogsOf(studentId)).slice(0, 3),
    }
  }, [studentId])
  const [withCounsel, setWithCounsel] = useState(true)
  const [date, setDate] = useState(today)
  const [askPrint, setAskPrint] = useState(false)

  if (!data) return null
  const { student, classroom, analysis, settings, rec, plan, counsels = [] } = data
  const showCounsel = withCounsel && counsels.length > 0
  if (!student || !classroom || !settings)
    return <Shell back="/">학생을 찾을 수 없습니다. 삭제되었을 수 있습니다.</Shell>
  if (!analysis)
    return <Shell back={`/student/${student.id}`}>아직 역량 진단 결과가 없습니다. 학생 화면의 ‘역량 진단’ 탭에서 먼저 분석하고 확정해 주세요.</Shell>

  const { done, total } = progressOf(analysis)
  const missing = total - done
  const confirmed = analysis.competencies.filter((c) => c.state === 'confirmed')
  const s = analysis.summaryState

  return (
    <div className="min-h-screen bg-paper-dark/60 py-6 print:bg-white print:py-0">
      {/* 화면 전용 도구줄 */}
      <div className="mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-3 px-2 print:hidden">
        <Link to={`/student/${student.id}`} className="text-navy-500 hover:text-navy-700 hover:underline">
          ‹ {student.number}번 {student.realName} 화면으로
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {counsels.length > 0 && (
            <label className="flex items-center gap-1.5 text-sm text-navy-700">
              <input type="checkbox" checked={withCounsel} onChange={(e) => setWithCounsel(e.target.checked)} />
              최근 상담 요약 넣기
            </label>
          )}
          <label className="flex items-center gap-2 text-sm text-navy-700">
            상담일
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-md border border-stone-300 bg-white px-2 py-1"
            />
          </label>
          <Button onClick={() => (missing > 0 ? setAskPrint(true) : window.print())}>인쇄 · PDF 저장</Button>
        </div>
      </div>
      {missing > 0 && (
        <p className="mx-auto mb-4 max-w-[210mm] rounded-md bg-amber-50 px-4 py-2 text-sm text-amber-900 print:hidden">
          아직 확정하지 않은 곳이 {missing}곳 있습니다. 확정하지 않은 내용은 보고서에 실리지 않습니다.{' '}
          <Link to={`/student/${student.id}`} className="underline">
            역량 진단에서 확정하기
          </Link>
        </p>
      )}

      {/* A4 용지 */}
      <article className="report mx-auto w-[210mm] min-h-[297mm] bg-white px-[16mm] py-[14mm] text-[11pt] leading-relaxed text-navy-900 shadow-md print:w-auto print:min-h-0 print:p-0 print:shadow-none">
        <header className="border-b-2 border-navy-700 pb-3">
          <h1 className="text-center font-serif text-[20pt] font-bold tracking-tight text-navy-900">학생 역량 진단 상담 보고서</h1>
          <table className="mt-3 w-full border-collapse text-[10pt]">
            <tbody>
              <tr>
                <Th>학교</Th>
                <Td>{settings.schoolName || ' '}</Td>
                <Th>학년·반·번호</Th>
                <Td>
                  {classroom.grade}학년 {classroom.classNo}반 {student.number}번
                </Td>
                <Th>이름</Th>
                <Td>{student.realName}</Td>
              </tr>
              <tr>
                <Th>희망 진로</Th>
                <Td>{student.desiredCareer || '미정'}</Td>
                <Th>상담일</Th>
                <Td>{date ? date.replaceAll('-', '. ') + '.' : ' '}</Td>
                <Th>담임</Th>
                <Td>{settings.teacherName || ' '}</Td>
              </tr>
            </tbody>
          </table>
        </header>

        {/* 1. 역량 진단 요약 */}
        <Section title="1. 3대 역량 진단 요약">
          {confirmed.length === 0 ? (
            <Empty />
          ) : (
            <div className="grid grid-cols-[1fr_1fr] items-center gap-4">
              {confirmed.length >= 3 ? (
                <RadarChart points={confirmed.map((c) => ({ label: SHORT_NAMES[c.itemId] ?? c.itemId, level: c.level }))} />
              ) : (
                <p className="text-[9.5pt] text-stone-500">확정한 항목이 3개 이상이면 레이더 차트가 그려집니다.</p>
              )}
              <table className="w-full border-collapse text-[10pt]">
                <tbody>
                  {COMPETENCY_ORDER.map((comp) => {
                    const items = confirmed.filter((c) => c.competency === comp)
                    return items.map((c, i) => (
                      <tr key={c.itemId} className="border-b border-stone-200">
                        {i === 0 && (
                          <th rowSpan={items.length} className="w-[22mm] border-r border-stone-200 py-1 pr-2 text-left align-top font-semibold text-navy-700">
                            {COMPETENCY_LABELS[comp]}
                          </th>
                        )}
                        <td className="py-1 pl-2">{nameOf(c)}</td>
                        <td className={`py-1 text-right font-semibold whitespace-nowrap ${LEVEL_TEXT_CLASS[c.level]}`}>
                          {LEVEL_LABELS[c.level]}
                        </td>
                      </tr>
                    ))
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        {/* 2. 항목별 진단과 근거 */}
        <Section title="2. 항목별 진단과 근거">
          {confirmed.length === 0 ? (
            <Empty />
          ) : (
            COMPETENCY_ORDER.map((comp) => {
              const items = confirmed.filter((c) => c.competency === comp)
              if (!items.length) return null
              return (
                <div key={comp} className="mt-2">
                  <h3 className="font-serif text-[12pt] font-bold text-navy-700">{COMPETENCY_LABELS[comp]}</h3>
                  {items.map((c) => (
                    <div key={c.itemId} className="mt-1.5 break-inside-avoid">
                      <p>
                        <b>{nameOf(c)}</b>{' '}
                        <span className={`font-semibold ${LEVEL_TEXT_CLASS[c.level]}`}>[{LEVEL_LABELS[c.level]}]</span> {c.comment}
                      </p>
                      {c.evidence.slice(0, 2).map((e, i) => (
                        <p key={i} className="pl-3 text-[9.5pt] text-stone-600">
                          근거: {e.grade}학년 {SECTION_LABELS[e.section]}
                          {e.subjectName ? `·${e.subjectName}` : ''} “{e.quote}”
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
              )
            })
          )}
        </Section>

        {/* 3. 강점과 보완점 */}
        {(s.strengths === 'confirmed' || s.weaknesses === 'confirmed') && (
          <Section title="3. 강점과 보완점">
            <div className="grid grid-cols-2 gap-5">
              {s.strengths === 'confirmed' && <ListBox title="핵심 강점" items={analysis.strengths} />}
              {s.weaknesses === 'confirmed' && <ListBox title="성장을 위한 보완점" items={analysis.weaknesses} />}
            </div>
          </Section>
        )}

        {/* 4. 진로 일관성·키워드 */}
        {(s.careerConsistency === 'confirmed' || s.keywords === 'confirmed') && (
          <Section title="4. 진로 일관성과 대표 키워드">
            {s.careerConsistency === 'confirmed' && <p>{analysis.careerConsistency}</p>}
            {s.keywords === 'confirmed' && (
              <p className="mt-2 flex flex-wrap gap-1.5">
                {analysis.keywords.map((k) => (
                  <span key={k} className="rounded-full border border-navy-100 px-2.5 py-0.5 text-[10pt] text-navy-700">
                    #{k}
                  </span>
                ))}
              </p>
            )}
          </Section>
        )}

        {/* 5. 학과·계열 추천 (확정한 경우만) */}
        {rec && (
          <Section title="5. 추천 계열과 학과">
            <p>
              <b>추천 계열</b> {rec.fields.join(', ')}
            </p>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              {rec.majors.map((m, i) => (
                <li key={i} className="break-inside-avoid">
                  <b>{m.name}</b> — {m.reason}
                  <span className="block text-[9.5pt] text-stone-600">
                    관련 과목: {m.relatedSubjects.join(', ')} · 더 준비할 점: {m.toPrepare}
                  </span>
                </li>
              ))}
            </ol>
            {rec.electives.length > 0 && (
              <p className="mt-2">
                <b>2·3학년 추천 선택과목</b> {rec.electives.map((e) => e.name).join(', ')}
              </p>
            )}
          </Section>
        )}

        {/* 보완 활동 (확정한 경우만) */}
        {plan && (
          <Section title={`${rec ? 6 : 5}. 보완 활동 제안`}>
            <ReportIdeas title="탐구 주제" items={plan.topics.map((a) => `${a.title} — ${a.why}`)} />
            <ReportIdeas title="관련 도서" items={plan.books.map((b) => `${b.title} (${b.author})`)} />
            <ReportIdeas title="교내 활동" items={plan.activities.map((a) => `${a.title} — ${a.why}`)} />
            <ReportIdeas title="2학년 추가 활동" items={plan.nextYear.extensions.map((a) => `${a.title} — ${a.why}`)} />
            <ReportIdeas title="2학년 보완 활동" items={plan.nextYear.supplements.map((a) => `${a.title} — ${a.why}`)} />
            <ReportIdeas title="선택과목 탐구 방향" items={plan.nextYear.electiveInquiries.map((e) => `${e.subject}: ${e.direction}`)} />
          </Section>
        )}

        {/* 최근 상담 요약 (선택) */}
        {showCounsel && (
          <Section title={`${5 + (rec ? 1 : 0) + (plan ? 1 : 0)}. 최근 상담 요약`}>
            <ul className="space-y-1">
              {counsels.map((l) => (
                <li key={l.id} className="break-inside-avoid">
                  <b>
                    {l.date.replaceAll('-', '. ')}. {COUNSEL_TYPE_LABELS[l.type]} · {l.topic}
                  </b>
                  {l.content && <span className="block whitespace-pre-wrap">{l.content}</span>}
                  {l.followUp && <span className="block text-[9.5pt] text-stone-600">후속 조치: {l.followUp}</span>}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {/* 교사 의견 */}
        <Section title={`${5 + (rec ? 1 : 0) + (plan ? 1 : 0) + (showCounsel ? 1 : 0)}. 담임교사 의견`}>
          <TeacherNote analysis={analysis} />
        </Section>

        <footer className="mt-6 border-t border-stone-200 pt-2 text-[8.5pt] text-stone-500">
          이 보고서는 학교생활기록부를 바탕으로 한 AI 분석 초안을 담임교사가 검토·확정한 상담 자료이며, 대학 합격 가능성을 판단하는 자료가 아닙니다.
        </footer>
      </article>

      <ConfirmDialog
        open={askPrint}
        title="확정하지 않은 곳이 있습니다"
        confirmLabel="그대로 인쇄"
        onConfirm={() => {
          setAskPrint(false)
          setTimeout(() => window.print(), 100) // 확인 창이 닫힌 뒤 인쇄
        }}
        onCancel={() => setAskPrint(false)}
      >
        {missing}곳을 아직 확정하지 않아 보고서에서 빠집니다. 그대로 인쇄할까요?
      </ConfirmDialog>
    </div>
  )
}

const nameOf = (c: CompetencyResult) => itemNameOf(c)

function Shell({ back, children }: { back: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-6 py-16 text-center">
      <p className="text-navy-700">{children}</p>
      <Link to={back} className="mt-4 inline-block text-navy-500 underline">
        돌아가기
      </Link>
    </div>
  )
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="w-[20mm] border border-stone-300 bg-navy-50 px-2 py-1 text-left font-semibold whitespace-nowrap text-navy-700">{children}</th>
}
function Td({ children }: { children: React.ReactNode }) {
  return <td className="border border-stone-300 px-2 py-1">{children}</td>
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5">
      <h2 className="mb-2 border-l-4 border-accent-500 pl-2 font-serif text-[13pt] font-bold text-navy-900 break-after-avoid">{title}</h2>
      {children}
    </section>
  )
}

function Empty() {
  return <p className="text-[10pt] text-stone-500">확정한 내용이 없습니다.</p>
}

function ReportIdeas({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div className="mt-1.5 break-inside-avoid">
      <b className="text-navy-700">{title}</b>
      <ul className="list-disc pl-5">
        {items.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
    </div>
  )
}

function ListBox({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="break-inside-avoid">
      <h3 className="font-semibold text-navy-700">{title}</h3>
      <ol className="mt-1 list-decimal space-y-0.5 pl-5">
        {items.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ol>
    </div>
  )
}

/** 화면에서는 입력칸, 인쇄에서는 글(비어 있으면 손으로 쓸 빈칸) */
function TeacherNote({ analysis }: { analysis: Analysis }) {
  const [text, setText] = useState(analysis.teacherNote ?? '')
  const save = () => {
    if ((analysis.teacherNote ?? '') !== text) void db.analyses.update(analysis.id, { teacherNote: text.trim() || undefined })
  }
  return (
    <>
      <textarea
        aria-label="담임교사 의견"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        rows={4}
        placeholder="상담 내용이나 당부의 말을 적으세요. 비워 두면 인쇄할 때 손으로 쓸 빈칸이 나옵니다. (입력칸을 벗어나면 저장됩니다)"
        className="field-sizing-content w-full rounded-md border border-dashed border-stone-300 px-3 py-2 print:hidden"
      />
      {text.trim() ? (
        <p className="hidden whitespace-pre-wrap print:block">{text.trim()}</p>
      ) : (
        <div className="hidden h-[32mm] rounded border border-stone-300 print:block" />
      )}
    </>
  )
}
