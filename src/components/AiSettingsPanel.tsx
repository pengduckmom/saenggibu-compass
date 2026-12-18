// AI 선택 · API 키 입력 · 연결 테스트 (PRD 4.12). 설정 화면과 첫 실행 안내에서 함께 씁니다.
import { useState } from 'react'
import { PROVIDER_ORDER, PROVIDERS } from '../data/models'
import { testConnection } from '../lib/ai'
import { AiError } from '../lib/ai/types'
import { updateSettings } from '../lib/db'
import type { AiProvider, Settings } from '../lib/types'
import { Button, ErrorText, Field, Input } from './ui'

type TestState = { kind: 'idle' } | { kind: 'testing' } | { kind: 'ok'; model: string } | { kind: 'error'; message: string }

export function AiSettingsPanel({ settings, onSaved }: { settings: Settings; onSaved?: () => void }) {
  const [provider, setProvider] = useState<AiProvider>(settings.aiProvider ?? 'gemini')
  const [keys, setKeys] = useState(settings.apiKeys)
  const [models, setModels] = useState(settings.models)
  const [showKey, setShowKey] = useState(false)
  const [test, setTest] = useState<TestState>({ kind: 'idle' })
  const [saved, setSaved] = useState(false)

  const info = PROVIDERS[provider]
  const key = keys[provider]?.trim() ?? ''
  const model = models[provider]?.trim() || info.defaultModel
  const keyLooksWrong = key.length > 0 && !looksLikeKey(provider, key)

  function change(fn: () => void) {
    fn()
    setTest({ kind: 'idle' })
    setSaved(false)
  }

  async function save() {
    await updateSettings({
      aiProvider: provider,
      apiKeys: trimAll(keys),
      models: trimAll(models),
    })
    setSaved(true)
    onSaved?.()
  }

  async function runTest() {
    if (!key) return setTest({ kind: 'error', message: 'API 키를 먼저 입력해 주세요.' })
    setTest({ kind: 'testing' })
    try {
      await testConnection(provider, key, model)
      setTest({ kind: 'ok', model })
    } catch (err) {
      setTest({ kind: 'error', message: err instanceof AiError ? err.message : '알 수 없는 오류가 났습니다.' })
    }
  }

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-navy-700">사용할 AI</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {PROVIDER_ORDER.map((id) => {
            const p = PROVIDERS[id]
            const selected = provider === id
            return (
              <label
                key={id}
                className={`cursor-pointer rounded-lg border-2 p-4 transition-colors ${
                  selected ? 'border-navy-700 bg-navy-50' : 'border-stone-200 bg-white hover:border-navy-100'
                }`}
              >
                <input
                  type="radio"
                  name="ai-provider"
                  value={id}
                  checked={selected}
                  onChange={() => change(() => setProvider(id))}
                  className="sr-only"
                />
                <span className="block text-lg font-bold text-navy-700">{p.label}</span>
                <span className="block text-sm text-stone-500">{p.company}</span>
                <span className="mt-2 block text-sm text-navy-500">{keys[id] ? '✓ 키 입력됨' : '키 없음'}</span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <details className="rounded-lg border border-paper-dark bg-paper px-4 py-3">
        <summary className="cursor-pointer font-semibold text-navy-700">{info.label} API 키 받는 방법</summary>
        <ol className="mt-3 list-decimal space-y-1 pl-5 leading-relaxed text-navy-700">
          {info.keyGuide.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="mt-3">
          <a href={info.keyPageUrl} target="_blank" rel="noreferrer" className="text-accent-700 underline">
            {info.label} API 키 발급 페이지 열기 ↗
          </a>
        </p>
        <p className="mt-3 text-sm text-stone-600">💳 {info.pricingNote}</p>
      </details>

      <Field label={`${info.label} API 키`} hint={`${info.keyPrefixHint}. 이 컴퓨터의 브라우저에만 저장되며, 백업 파일에도 들어가지 않습니다.`}>
        <div className="flex gap-2">
          <Input
            type={showKey ? 'text' : 'password'}
            value={keys[provider] ?? ''}
            onChange={(e) => change(() => setKeys({ ...keys, [provider]: e.target.value }))}
            placeholder="여기에 API 키를 붙여 넣으세요"
            autoComplete="off"
            spellCheck={false}
          />
          <Button variant="secondary" onClick={() => setShowKey(!showKey)}>
            {showKey ? '가리기' : '보기'}
          </Button>
        </div>
      </Field>
      {keyLooksWrong && (
        <p className="text-sm text-level-4">
          키 모양이 {info.label} 키와 다릅니다({info.keyPrefixHint}). 다른 서비스의 키를 넣지 않았는지 확인해 주세요.
        </p>
      )}

      <details>
        <summary className="cursor-pointer text-sm font-semibold text-navy-500">고급 설정: 모델 바꾸기</summary>
        <div className="mt-3 max-w-md">
          <Field label="모델 이름" hint={`비워 두면 기본 모델(${info.defaultModel})을 씁니다.`}>
            <Input
              value={models[provider] ?? ''}
              onChange={(e) => change(() => setModels({ ...models, [provider]: e.target.value }))}
              placeholder={info.defaultModel}
              spellCheck={false}
            />
          </Field>
        </div>
      </details>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={save}>저장</Button>
        <Button variant="secondary" onClick={runTest} disabled={test.kind === 'testing'}>
          {test.kind === 'testing' ? '연결 확인 중…' : '연결 테스트'}
        </Button>
        {saved && <span className="text-sm text-accent-700">✓ 저장했습니다.</span>}
      </div>

      {test.kind === 'ok' && (
        <p className="rounded-md bg-teal-50 px-3 py-2 text-sm text-accent-700">
          ✓ {info.label} 연결에 성공했습니다. (모델: {test.model}){!saved && ' [저장]을 눌러 설정을 저장해 주세요.'}
        </p>
      )}
      {test.kind === 'error' && <ErrorText>{test.message}</ErrorText>}
    </div>
  )
}

function looksLikeKey(provider: AiProvider, key: string) {
  if (provider === 'gemini') return key.startsWith('AIza')
  if (provider === 'claude') return key.startsWith('sk-ant-')
  return key.startsWith('sk-') && !key.startsWith('sk-ant-')
}

function trimAll(obj: Partial<Record<AiProvider, string>>) {
  const out: Partial<Record<AiProvider, string>> = {}
  for (const [k, v] of Object.entries(obj)) if (v?.trim()) out[k as AiProvider] = v.trim()
  return out
}
