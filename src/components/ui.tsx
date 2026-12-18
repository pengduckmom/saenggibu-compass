// 공통 화면 요소: 버튼, 카드, 입력칸, 상태 표시
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'
import { LEVEL_LABELS, STATUS_LABELS } from '../lib/labels'
import type { ItemState, StudentStatus } from '../lib/types'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'

const VARIANT_CLASS: Record<Variant, string> = {
  primary: 'bg-mint-600 text-white shadow-sm shadow-mint-600/20 hover:bg-mint-700 disabled:bg-mint-100 disabled:text-mint-700 disabled:shadow-none',
  secondary: 'border border-mint-100 bg-white text-mint-700 hover:border-mint-300 hover:bg-mint-50',
  danger: 'border border-red-200 bg-white text-red-700 hover:bg-red-50',
  ghost: 'text-mint-700 hover:bg-mint-50',
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASS[variant]} ${className}`}
      {...props}
    />
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-lg border border-paper-dark bg-white p-6 ${className}`}>{children}</section>
}

export function PageTitle({ title, sub, actions }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-serif text-3xl font-bold text-navy-700">{title}</h1>
        {sub && <p className="mt-1 text-navy-500">{sub}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-navy-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-stone-500">{hint}</span>}
    </label>
  )
}

const INPUT_CLASS =
  'w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-navy-900 focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/20'

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${INPUT_CLASS} ${props.className ?? ''}`} />
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${INPUT_CLASS} ${props.className ?? ''}`} />
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
      {children}
    </p>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-stone-300 bg-white/60 px-6 py-12 text-center">
      <p className="font-semibold text-navy-700">{title}</p>
      {children && <div className="mt-2 text-navy-500">{children}</div>}
    </div>
  )
}

/** 학생 분석 상태: 미입력 / 입력 완료 / AI 분석됨 / 교사 확정 */
export function StatusBadge({ status }: { status: StudentStatus }) {
  const style: Record<StudentStatus, string> = {
    empty: 'border-stone-300 bg-stone-50 text-stone-500',
    entered: 'border-navy-100 bg-navy-50 text-navy-500',
    analyzed: 'border-dashed border-accent-500 bg-teal-50 text-accent-700',
    confirmed: 'border-navy-700 bg-navy-700 text-white',
  }
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-sm font-medium ${style[status]}`}>
      {status === 'confirmed' && <span aria-hidden>✓</span>}
      {STATUS_LABELS[status]}
    </span>
  )
}

/** AI 초안(점선, 연한 배경) / 교사 확정(실선, 확정 아이콘) — PRD 6장 */
export function StateBox({ state, children }: { state: ItemState; children: ReactNode }) {
  const isDraft = state === 'draft'
  return (
    <div
      className={`rounded-lg p-4 ${isDraft ? 'border-2 border-dashed border-stone-300 bg-stone-50' : 'border-2 border-navy-700 bg-white'}`}
    >
      <span
        className={`mb-2 inline-block rounded px-2 py-0.5 text-xs font-bold ${isDraft ? 'bg-stone-200 text-stone-600' : 'bg-navy-700 text-white'}`}
      >
        {isDraft ? 'AI 초안' : '✓ 교사 확정'}
      </span>
      {children}
    </div>
  )
}

/** 역량 수준: 색과 글자를 함께 표시 (흑백 인쇄 대비) */
export function LevelBadge({ level }: { level: 1 | 2 | 3 | 4 }) {
  const color = { 1: 'bg-level-1', 2: 'bg-level-2', 3: 'bg-level-3', 4: 'bg-level-4' }[level]
  return (
    <span className={`inline-block rounded px-2 py-0.5 text-sm font-semibold text-white ${color}`}>
      {LEVEL_LABELS[level]}
    </span>
  )
}
