// 설정 > 데이터 관리: 백업 내보내기·불러오기, 전체 삭제(두 번 확인) (PRD 4.12)
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BACKUP_REMIND_DAYS,
  BackupFormatError,
  deleteEverything,
  exportBackup,
  parseBackup,
  restoreBackup,
  summaryOf,
  type BackupFile,
} from '../lib/backup'
import type { Settings } from '../lib/types'
import { ConfirmDialog } from './ConfirmDialog'
import { Button, ErrorText, Input } from './ui'

const when = (t: number) => new Date(t).toLocaleString('ko-KR', { dateStyle: 'long', timeStyle: 'short' })

export function DataManagement({ settings }: { settings: Settings }) {
  const navigate = useNavigate()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState<BackupFile | null>(null)
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0)
  const [typed, setTyped] = useState('')

  async function onExport() {
    setError('')
    const s = await exportBackup()
    setMessage(`백업 파일을 내려받았습니다. (학급 ${s.classrooms}개, 학생 ${s.students}명, 학생부 ${s.records}칸, 진단 ${s.analyses}건) 다운로드 폴더에서 확인하고, USB나 개인 클라우드 등 안전한 곳에 보관하세요.`)
  }

  async function onFile(file: File) {
    setError('')
    setMessage('')
    try {
      setPending(parseBackup(await file.text()))
    } catch (err) {
      setError(err instanceof BackupFormatError ? err.message : '백업 파일을 읽는 중 오류가 났습니다.')
    }
  }

  async function onRestore() {
    if (!pending) return
    try {
      await restoreBackup(pending)
      const s = summaryOf(pending)
      const hasKey = !!(settings.aiProvider && settings.apiKeys[settings.aiProvider])
      setMessage(
        `백업을 불러왔습니다. (학급 ${s.classrooms}개, 학생 ${s.students}명) ` +
          (hasKey ? 'API 키는 이 컴퓨터에 저장된 것을 그대로 씁니다.' : 'API 키는 백업에 들어 있지 않으니 위의 ‘AI 연결’에서 다시 입력해 주세요.'),
      )
    } catch {
      setError('백업을 불러오지 못했습니다. 지금 자료는 바뀌지 않았습니다.')
    } finally {
      setPending(null)
    }
  }

  async function onDeleteAll() {
    await deleteEverything()
    setDeleteStep(0)
    navigate('/welcome')
  }

  const summary = pending && summaryOf(pending)

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-semibold text-navy-700">백업 내보내기</h3>
        <p className="mt-1 text-navy-500">
          학급·학생·학생부·진단 결과를 파일 하나로 저장합니다. 브라우저 기록을 지우거나 컴퓨터를 바꾸면 자료가 사라지므로 자주 백업해 주세요.{' '}
          <b>API 키는 백업 파일에 들어가지 않습니다.</b>
        </p>
        <p className="mt-1 text-sm text-stone-500">
          {settings.lastBackupAt ? `마지막 백업: ${when(settings.lastBackupAt)}` : '아직 백업한 적이 없습니다.'} ({BACKUP_REMIND_DAYS}일이 지나면 첫
          화면에서 알려 드립니다.)
        </p>
        <Button className="mt-3" onClick={() => void onExport()}>
          백업 파일 내려받기
        </Button>
      </div>

      <div>
        <h3 className="font-semibold text-navy-700">백업 불러오기</h3>
        <p className="mt-1 text-navy-500">
          백업 파일로 자료를 되살립니다. <b>지금 이 컴퓨터에 있는 학급·학생 자료는 모두 백업 내용으로 바뀝니다.</b>
        </p>
        <label className="mt-3 inline-flex cursor-pointer items-center rounded-md border border-navy-100 bg-white px-4 py-2 font-medium text-navy-700 hover:bg-navy-50">
          백업 파일 고르기
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void onFile(f)
              e.target.value = ''
            }}
          />
        </label>
      </div>

      {message && <p className="rounded-md bg-teal-50 px-3 py-2 text-sm text-accent-700">✓ {message}</p>}
      <ErrorText>{error}</ErrorText>

      <div className="border-t border-paper-dark pt-5">
        <h3 className="font-semibold text-red-700">전체 삭제</h3>
        <p className="mt-1 text-navy-500">
          이 브라우저에 저장된 모든 자료(학급·학생·학생부·진단·설정·API 키)를 지웁니다. 다른 사람과 함께 쓰는 컴퓨터를 떠날 때 사용하세요.
        </p>
        <Button variant="danger" className="mt-3" onClick={() => setDeleteStep(1)}>
          전체 삭제
        </Button>
      </div>

      <ConfirmDialog
        open={!!pending}
        title="백업을 불러올까요?"
        confirmLabel="불러오기"
        danger
        onConfirm={() => void onRestore()}
        onCancel={() => setPending(null)}
      >
        {summary && (
          <>
            <p>
              {summary.exportedAt ? `${when(summary.exportedAt)}에 만든 ` : ''}백업: 학급 {summary.classrooms}개, 학생 {summary.students}명, 학생부{' '}
              {summary.records}칸, 진단 {summary.analyses}건
            </p>
            <p className="mt-2">지금 이 컴퓨터의 자료는 모두 이 백업 내용으로 바뀝니다. 필요하면 먼저 지금 자료를 백업해 두세요.</p>
          </>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={deleteStep === 1}
        title="모든 자료를 지울까요?"
        confirmLabel="다음"
        danger
        onConfirm={() => {
          setTyped('')
          setDeleteStep(2)
        }}
        onCancel={() => setDeleteStep(0)}
      >
        학급·학생·학생부·진단 결과와 설정, API 키까지 모두 지워지며 되돌릴 수 없습니다. 백업 파일이 없다면 먼저 ‘백업 파일 내려받기’를 해 주세요.
      </ConfirmDialog>

      <ConfirmDialog
        open={deleteStep === 2}
        title="정말 지우려면 ‘전체 삭제’라고 입력하세요"
        confirmLabel="모두 지우기"
        danger
        confirmDisabled={typed.trim() !== '전체 삭제'}
        onConfirm={() => void onDeleteAll()}
        onCancel={() => setDeleteStep(0)}
      >
        <Input aria-label="확인 문구" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="전체 삭제" autoFocus />
      </ConfirmDialog>
    </div>
  )
}
