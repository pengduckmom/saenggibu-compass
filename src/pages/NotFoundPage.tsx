import { Link } from 'react-router-dom'
import { EmptyState } from '../components/ui'

export default function NotFoundPage({ message = '찾는 화면이 없습니다.' }: { message?: string }) {
  return (
    <EmptyState title={message}>
      <Link to="/" className="text-accent-700 underline">
        학급 목록으로 돌아가기
      </Link>
    </EmptyState>
  )
}
