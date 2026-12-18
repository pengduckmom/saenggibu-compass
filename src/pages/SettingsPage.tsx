// 설정 화면 (PRD 4.12): AI 연결 / 교사 정보 / 추가로 가릴 단어 / 데이터 관리
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { AiSettingsPanel } from '../components/AiSettingsPanel'
import { CriteriaEditor } from '../components/CriteriaEditor'
import { DataManagement } from '../components/DataManagement'
import { Button, Card, Field, Input, PageTitle } from '../components/ui'
import { db, DEFAULT_SETTINGS, updateSettings } from '../lib/db'
import type { Settings } from '../lib/types'

export default function SettingsPage() {
  // undefined = 아직 읽는 중, 저장된 설정이 없으면 기본값
  const settings = useLiveQuery(async () => (await db.settings.get('app')) ?? DEFAULT_SETTINGS)
  if (!settings) return null

  return (
    <>
      <PageTitle title="설정" sub="AI 연결, 교사 정보, 데이터 관리를 합니다. 모든 설정은 이 컴퓨터의 브라우저에만 저장됩니다." />
      <div className="space-y-6">
        <Card>
          <SectionTitle title="AI 연결" desc="학생부 분석에 쓸 AI를 고르고 API 키를 입력합니다." />
          <AiSettingsPanel settings={settings} />
        </Card>
        <Card>
          <SectionTitle
            title="교사 정보"
            desc="AI로 보내기 전에 학교명과 선생님 이름을 자동으로 가립니다. 보고서 머리글에도 쓰입니다."
          />
          <TeacherInfoForm key={`${settings.teacherName}|${settings.schoolName}`} settings={settings} />
        </Card>
        <Card>
          <SectionTitle
            title="추가로 가릴 단어"
            desc="학생 별명, 학생부에 나오는 다른 학생 이름, 동네 이름처럼 AI로 보내면 안 되는 단어를 등록하면 [가림]으로 바꿔 보냅니다."
          />
          <MaskWordsForm words={settings.maskWords} />
        </Card>
        <Card>
          <SectionTitle
            title="평가 기준"
            desc="AI 진단에 쓰는 평가 항목입니다. 기본 3대 역량 항목은 숨길 수 있고, 학교 자체 항목을 추가할 수 있습니다."
          />
          <CriteriaEditor settings={settings} />
        </Card>
        <Card>
          <SectionTitle title="데이터 관리" desc="자료는 이 컴퓨터의 브라우저에만 있으므로, 백업 파일로 따로 보관해 주세요." />
          <DataManagement settings={settings} />
        </Card>
      </div>
    </>
  )
}

function SectionTitle({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-xl font-bold text-navy-700">{title}</h2>
      <p className="mt-1 text-navy-500">{desc}</p>
    </div>
  )
}

export function TeacherInfoForm({ settings, onSaved }: { settings: Settings; onSaved?: () => void }) {
  const [teacherName, setTeacherName] = useState(settings.teacherName ?? '')
  const [schoolName, setSchoolName] = useState(settings.schoolName ?? '')
  const [saved, setSaved] = useState(false)

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        await updateSettings({ teacherName: teacherName.trim() || undefined, schoolName: schoolName.trim() || undefined })
        setSaved(true)
        onSaved?.()
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="교사 이름" hint="AI 전송 시 '담당교사'로 바뀝니다.">
          <Input value={teacherName} onChange={(e) => (setTeacherName(e.target.value), setSaved(false))} />
        </Field>
        <Field label="학교명" hint="학생부에 적힌 정식 이름 — AI 전송 시 '○○고'로 바뀝니다.">
          <Input value={schoolName} onChange={(e) => (setSchoolName(e.target.value), setSaved(false))} />
        </Field>
      </div>
      <div className="flex items-center gap-2">
        <Button type="submit">저장</Button>
        {saved && <span className="text-sm text-accent-700">✓ 저장했습니다.</span>}
      </div>
    </form>
  )
}

function MaskWordsForm({ words }: { words: string[] }) {
  const [input, setInput] = useState('')

  async function add(e: React.FormEvent) {
    e.preventDefault()
    const newWords = input
      .split(/[,\n]/)
      .map((w) => w.trim())
      .filter((w) => w && !words.includes(w))
    if (newWords.length) await updateSettings({ maskWords: [...words, ...newWords] })
    setInput('')
  }

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="flex max-w-xl gap-2">
        <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="단어 입력 (쉼표로 여러 개)" />
        <Button type="submit" variant="secondary">
          추가
        </Button>
      </form>
      {words.length === 0 ? (
        <p className="text-sm text-stone-500">등록한 단어가 없습니다.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {words.map((w) => (
            <li key={w} className="inline-flex items-center gap-1 rounded-full border border-navy-100 bg-navy-50 py-1 pl-3 pr-1 text-navy-700">
              {w}
              <button
                type="button"
                aria-label={`${w} 삭제`}
                className="rounded-full px-2 text-stone-500 hover:bg-white hover:text-red-700"
                onClick={() => updateSettings({ maskWords: words.filter((x) => x !== w) })}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
