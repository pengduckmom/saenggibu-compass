// 모든 화면의 공통 틀: 위쪽 메뉴 + 본문
import { NavLink, Outlet } from 'react-router-dom'

export function Layout() {
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-3 py-2 font-medium ${isActive ? 'bg-navy-50 text-navy-700' : 'text-navy-500 hover:text-navy-700'}`

  return (
    <div className="min-h-screen">
      <header className="border-b border-paper-dark bg-white print:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3">
          <NavLink to="/" className="flex items-center gap-2">
            <img src="./favicon.svg" alt="" className="h-7 w-7" />
            <span className="font-serif text-xl font-bold text-navy-700">생기부 나침반</span>
          </NavLink>
          <nav className="flex gap-1">
            <NavLink to="/" end className={navClass}>
              학급 목록
            </NavLink>
            <NavLink to="/settings" className={navClass}>
              설정
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">
        <Outlet />
      </main>
    </div>
  )
}

/** 화면 위쪽 경로 표시 (학급 목록 › 2학년 3반 › 5번 학생) */
export function Breadcrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav aria-label="현재 위치" className="mb-4 text-sm text-navy-500">
      {items.map((item, i) => (
        <span key={i}>
          {i > 0 && <span className="mx-2 text-stone-400">›</span>}
          {item.to ? (
            <NavLink to={item.to} className="hover:text-navy-700 hover:underline">
              {item.label}
            </NavLink>
          ) : (
            <span className="text-navy-700">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  )
}
