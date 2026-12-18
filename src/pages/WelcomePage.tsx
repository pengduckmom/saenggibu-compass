// 첫 실행 안내 (PRD 5장): 환영 → 개인정보 처리 방식 → AI 선택·키 입력·연결 테스트 → 교사 정보 → 첫 학급 만들기
import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { AiSettingsPanel } from '../components/AiSettingsPanel'
import { Button, Card } from '../components/ui'
import { db, DEFAULT_SETTINGS, updateSettings } from '../lib/db'
import { TeacherInfoForm } from './SettingsPage'

const STEPS = ['환영합니다', '개인정보 처리 방식', 'AI 연결', '교사 정보'] as const

export default function WelcomePage() {
  const settings = useLiveQuery(async () => (await db.settings.get('app')) ?? DEFAULT_SETTINGS)
  const [step, setStep] = useState(0)
  const navigate = useNavigate()
  if (!settings) return null

  async function finish() {
    await updateSettings({ onboardingDone: true })
    navigate('/?new=1')
  }

  const hasKey = !!(settings.aiProvider && settings.apiKeys[settings.aiProvider])

  return (
    <div className="mx-auto max-w-3xl">
      <ol className="mb-6 flex flex-wrap gap-2 text-sm">
        {STEPS.map((s, i) => (
          <li
            key={s}
            className={`rounded-full px-3 py-1 ${i === step ? 'bg-navy-700 text-white' : i < step ? 'bg-navy-100 text-navy-700' : 'bg-white text-stone-400'}`}
          >
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <Step
          title="생기부 나침반에 오신 것을 환영합니다"
          next={<Button onClick={() => setStep(1)}>시작하기</Button>}
        >
          <p>담임 선생님이 학생부를 넣으면, AI가 <b>학업·진로·공동체 3대 역량</b>을 기준으로 진단 초안을 만들어 드립니다.</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>AI 결과는 언제나 <b>초안</b>입니다. 선생님이 검토하고 확정한 내용만 상담 보고서에 인쇄됩니다.</li>
            <li>모든 진단에는 학생부의 어느 부분에서 나왔는지 근거가 붙습니다.</li>
            <li>처음 한 번만 AI 연결을 설정하면 바로 쓸 수 있습니다. 약 5분 걸립니다.</li>
          </ul>
        </Step>
      )}

      {step === 1 && (
        <Step
          title="학생 개인정보는 이렇게 다룹니다"
          back={() => setStep(0)}
          next={<Button onClick={() => setStep(2)}>확인했습니다</Button>}
        >
          <ul className="space-y-3">
            <Point title="이 컴퓨터에만 저장">
              학생 이름과 학생부는 이 컴퓨터의 브라우저 안에만 저장됩니다. 우리 서버는 없으며, 다른 곳으로 올라가지 않습니다.
            </Point>
            <Point title="가명으로 바꿔서 AI에 전송">
              AI로 보내기 전에 학생 이름은 &lsquo;학생A&rsquo;로, 학교명은 &lsquo;○○고&rsquo;로 바꾸고, 전화번호·주소 등은 지웁니다. 보내기
              전에 실제로 나가는 내용을 미리 볼 수 있습니다.
            </Point>
            <Point title="API 키도 이 컴퓨터에만">
              AI 서비스 키는 이 브라우저에만 저장되고, 백업 파일에도 들어가지 않습니다.
            </Point>
            <Point title="백업은 선생님이 직접">
              브라우저 기록을 지우거나 컴퓨터를 바꾸면 자료가 사라질 수 있습니다. 설정 화면에서 가끔 백업 파일을 내려받아 주세요.
            </Point>
          </ul>
        </Step>
      )}

      {step === 2 && (
        <Step
          title="분석에 쓸 AI를 연결합니다"
          back={() => setStep(1)}
          next={
            <>
              {!hasKey && (
                <Button variant="ghost" onClick={() => setStep(3)}>
                  나중에 하기
                </Button>
              )}
              <Button onClick={() => setStep(3)} disabled={!hasKey}>
                다음
              </Button>
            </>
          }
        >
          <p>
            AI를 하나 고르고, 안내를 따라 API 키를 받아 붙여 넣은 뒤 <b>[연결 테스트]</b>와 <b>[저장]</b>을 눌러 주세요. 어느 AI를
            골라도 같은 기준으로 진단합니다.
          </p>
          <AiSettingsPanel settings={settings} />
        </Step>
      )}

      {step === 3 && (
        <Step
          title="선생님 정보를 입력합니다 (선택)"
          back={() => setStep(2)}
          next={<Button onClick={finish}>완료하고 첫 학급 만들기</Button>}
        >
          <p>학교명과 선생님 이름은 AI로 보낼 때 자동으로 가려지고, 상담 보고서 머리글에 쓰입니다. 나중에 설정에서 바꿀 수 있습니다.</p>
          <TeacherInfoForm settings={settings} />
        </Step>
      )}
    </div>
  )
}

function Step({ title, children, back, next }: { title: string; children: ReactNode; back?: () => void; next: ReactNode }) {
  return (
    <Card className="space-y-5">
      <h1 className="font-serif text-2xl font-bold text-navy-700">{title}</h1>
      <div className="space-y-4 leading-relaxed text-navy-900">{children}</div>
      <div className="flex justify-between border-t border-paper-dark pt-5">
        <div>
          {back && (
            <Button variant="secondary" onClick={back}>
              이전
            </Button>
          )}
        </div>
        <div className="flex gap-2">{next}</div>
      </div>
    </Card>
  )
}

function Point({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="rounded-lg border border-paper-dark bg-paper p-4">
      <p className="font-semibold text-navy-700">🔒 {title}</p>
      <p className="mt-1 text-navy-700">{children}</p>
    </li>
  )
}
