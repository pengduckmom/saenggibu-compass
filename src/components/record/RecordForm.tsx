// 항목별 입력 폼: 한 학년의 학생부를 영역별 칸에 직접 입력합니다. (PRD 4.2)
// 붙여넣기·PDF로 가져온 내용도 여기서 확인하고 고칩니다.
import { useEffect, useMemo, useState } from 'react'
import { SECTION_LABELS } from '../../lib/labels'
import { replaceGradeEntries, type DraftEntry } from '../../lib/records'
import type { RecordEntry, RecordSection, Student } from '../../lib/types'
import { Button, Input } from '../ui'

const SINGLE_SECTIONS: { section: RecordSection; hint: string; rows: number }[] = [
  { section: 'attendance', hint: '예: 결석 0, 지각 1(질병), 조퇴 0, 결과 0 — 특기사항이 있으면 함께', rows: 2 },
  { section: 'autonomy', hint: '자율·자치활동 특기사항', rows: 4 },
  { section: 'club', hint: '동아리명과 특기사항', rows: 4 },
  { section: 'career', hint: '진로활동 특기사항 (희망 분야 포함)', rows: 4 },
  { section: 'volunteer', hint: '봉사 시간과 활동 내용 요약', rows: 2 },
]
const TAIL_SECTIONS: { section: RecordSection; hint: string; rows: number }[] = [
  { section: 'reading', hint: '해당 학년도에 기재된 경우만: 과목·영역별 책 제목(저자)', rows: 3 },
  { section: 'behavior', hint: '행동특성 및 종합의견', rows: 5 },
]

interface SubjectRow {
  rowId: string
  subjectName: string
  achievement: string
  rank: string
  credits: string
  content: string
}

function toState(entries: RecordEntry[]) {
  const single: Partial<Record<RecordSection, string>> = {}
  const subjects: SubjectRow[] = []
  for (const e of entries) {
    if (e.section === 'subject')
      subjects.push({
        rowId: e.id,
        subjectName: e.subjectName ?? '',
        achievement: e.achievement ?? '',
        rank: e.rank ?? '',
        credits: e.credits ?? '',
        content: e.content,
      })
    else single[e.section] = e.content
  }
  return { single, subjects }
}

function emptySubject(): SubjectRow {
  return { rowId: crypto.randomUUID(), subjectName: '', achievement: '', rank: '', credits: '', content: '' }
}

export function RecordForm({ student, grade, entries }: { student: Student; grade: number; entries: RecordEntry[] }) {
  const initial = useMemo(() => toState(entries), [entries])
  const [single, setSingle] = useState(initial.single)
  const [subjects, setSubjects] = useState<SubjectRow[]>(initial.subjects.length ? initial.subjects : [emptySubject()])
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [error, setError] = useState('')

  const drafts: DraftEntry[] = useMemo(
    () => [
      ...Object.entries(single).map(([section, content]) => ({ grade, section: section as RecordSection, content: content ?? '' })),
      ...subjects.map((s) => ({
        grade,
        section: 'subject' as const,
        subjectName: s.subjectName.trim(),
        achievement: s.achievement.trim() || undefined,
        rank: s.rank.trim() || undefined,
        credits: s.credits.trim() || undefined,
        content: s.content,
      })),
    ],
    [single, subjects, grade],
  )
  const entriesSig = useMemo(() => signature(entriesToDrafts(entries)), [entries])
  const draftsSig = useMemo(() => signature(drafts), [drafts])
  const dirty = draftsSig !== entriesSig

  // 저장된 내용이 밖에서 바뀌면(붙여넣기·PDF·CSV 가져오기) 고치던 내용이 없을 때만 새 내용으로 다시 채웁니다.
  const [prevEntriesSig, setPrevEntriesSig] = useState(entriesSig)
  if (prevEntriesSig !== entriesSig) {
    setPrevEntriesSig(entriesSig)
    if (draftsSig === prevEntriesSig) {
      const next = toState(entries)
      setSingle(next.single)
      setSubjects(next.subjects.length ? next.subjects : [emptySubject()])
    }
  }

  // 저장하지 않고 창을 닫으려 하면 브라우저가 한 번 묻도록 합니다.
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  async function save() {
    const unnamed = subjects.find((s) => !s.subjectName.trim() && (s.content.trim() || s.achievement || s.rank))
    if (unnamed) return setError('과목명이 비어 있는 교과 칸이 있습니다. 과목명을 입력해 주세요.')
    setError('')
    await replaceGradeEntries(student.id, grade, drafts)
    setSavedAt(Date.now())
  }

  const rankHint = student.gradingSystem === 'rank5' ? '1~5' : '1~9'

  return (
    <div className="space-y-6">
      {SINGLE_SECTIONS.map(({ section, hint, rows }) => (
        <TextBlock
          key={section}
          label={SECTION_LABELS[section]}
          hint={hint}
          rows={rows}
          value={single[section] ?? ''}
          onChange={(v) => setSingle({ ...single, [section]: v })}
        />
      ))}

      <section>
        <h3 className="mb-1 font-bold text-navy-700">교과학습발달상황 · 세특</h3>
        <p className="mb-3 text-sm text-stone-500">
          과목마다 성취도·등급과 세부능력 및 특기사항을 입력합니다. 등급은 {rankHint} 사이 숫자, 성취도는 A~E입니다.
        </p>
        <div className="space-y-3">
          {subjects.map((s, i) => (
            <div key={s.rowId} className="rounded-lg border border-paper-dark bg-paper/60 p-4">
              <div className="grid gap-2 sm:grid-cols-[1.6fr_0.8fr_0.8fr_0.8fr_auto]">
                <Input
                  aria-label="과목명"
                  placeholder="과목명 (예: 공통국어1)"
                  value={s.subjectName}
                  onChange={(e) => updateSubject(i, { subjectName: e.target.value })}
                />
                <Input aria-label="성취도" placeholder="성취도" value={s.achievement} onChange={(e) => updateSubject(i, { achievement: e.target.value.toUpperCase() })} />
                <Input aria-label="등급" placeholder={`등급(${rankHint})`} value={s.rank} onChange={(e) => updateSubject(i, { rank: e.target.value })} />
                <Input aria-label="학점·단위" placeholder="학점" value={s.credits} onChange={(e) => updateSubject(i, { credits: e.target.value })} />
                <Button variant="ghost" className="text-sm" onClick={() => setSubjects(subjects.filter((_, j) => j !== i))}>
                  삭제
                </Button>
              </div>
              <TextArea
                ariaLabel={`${s.subjectName || '과목'} 세부능력 및 특기사항`}
                placeholder="세부능력 및 특기사항"
                rows={4}
                value={s.content}
                onChange={(v) => updateSubject(i, { content: v })}
              />
            </div>
          ))}
        </div>
        <Button variant="secondary" className="mt-3" onClick={() => setSubjects([...subjects, emptySubject()])}>
          + 과목 추가
        </Button>
      </section>

      {TAIL_SECTIONS.map(({ section, hint, rows }) => (
        <TextBlock
          key={section}
          label={SECTION_LABELS[section]}
          hint={hint}
          rows={rows}
          value={single[section] ?? ''}
          onChange={(v) => setSingle({ ...single, [section]: v })}
        />
      ))}

      <div className="sticky bottom-0 -mx-6 flex flex-wrap items-center gap-3 border-t border-paper-dark bg-white/95 px-6 py-3 backdrop-blur">
        <Button onClick={save} disabled={!dirty}>
          {grade}학년 학생부 저장
        </Button>
        {dirty ? (
          <span className="text-sm text-level-4">저장하지 않은 변경이 있습니다.</span>
        ) : (
          savedAt && <span className="text-sm text-accent-700">✓ 저장했습니다.</span>
        )}
        {error && <span className="text-sm text-red-700">{error}</span>}
      </div>
    </div>
  )

  function updateSubject(i: number, patch: Partial<SubjectRow>) {
    setSubjects(subjects.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  }
}

function TextBlock(props: { label: string; hint: string; rows: number; value: string; onChange: (v: string) => void }) {
  return (
    <section>
      <h3 className="mb-1 font-bold text-navy-700">{props.label}</h3>
      <TextArea ariaLabel={props.label} placeholder={props.hint} rows={props.rows} value={props.value} onChange={props.onChange} />
    </section>
  )
}

function TextArea(props: { ariaLabel: string; placeholder: string; rows: number; value: string; onChange: (v: string) => void }) {
  return (
    <div className="mt-2">
      <textarea
        aria-label={props.ariaLabel}
        placeholder={props.placeholder}
        rows={props.rows}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        className="field-sizing-content w-full rounded-md border border-stone-300 bg-white px-3 py-2 leading-relaxed focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/20"
      />
      {props.value && <p className="text-right text-xs text-stone-400">{props.value.length}자</p>}
    </div>
  )
}

function entriesToDrafts(entries: RecordEntry[]): DraftEntry[] {
  return entries.map((e) => ({
    grade: e.grade,
    section: e.section,
    subjectName: e.subjectName,
    achievement: e.achievement,
    rank: e.rank,
    credits: e.credits,
    content: e.content,
  }))
}

/** 내용이 있는 칸만 비교해 바뀐 것이 있는지 판단합니다. */
function signature(drafts: DraftEntry[]) {
  return JSON.stringify(
    drafts
      .filter((d) => d.content.trim() || d.achievement || d.rank || d.credits || (d.section === 'subject' && d.subjectName))
      .map((d) => [d.section, d.subjectName?.trim() ?? '', d.achievement ?? '', d.rank ?? '', d.credits ?? '', d.content.trim()])
      .sort(),
  )
}
