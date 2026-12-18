// 삭제처럼 되돌릴 수 없는 일 앞에 띄우는 확인 창
import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from './ui'

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = '확인',
  danger = false,
  confirmDisabled = false,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  children?: ReactNode
  confirmLabel?: string
  danger?: boolean
  confirmDisabled?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
      className="m-auto w-full max-w-md rounded-lg p-0 shadow-xl backdrop:bg-navy-900/40"
    >
      <div className="p-6">
        <h2 className="text-lg font-bold text-navy-900">{title}</h2>
        {children && <div className="mt-3 leading-relaxed text-navy-700">{children}</div>}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel}>
            취소
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={confirmDisabled} autoFocus={!confirmDisabled}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  )
}
