// 화면 이동 구성 (PRD 5장). GitHub Pages에서도 새로고침이 되도록 주소에 #을 쓰는 방식(HashRouter)을 씁니다.
import { HashRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import ClassroomPage from './pages/ClassroomPage'
import HomePage from './pages/HomePage'
import ReportPage from './pages/ReportPage'
import NotFoundPage from './pages/NotFoundPage'
import OverviewPage from './pages/OverviewPage'
import SettingsPage from './pages/SettingsPage'
import StudentPage from './pages/StudentPage'
import WelcomePage from './pages/WelcomePage'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/class/:classroomId" element={<ClassroomPage />} />
          <Route path="/student/:studentId" element={<StudentPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/welcome" element={<WelcomePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        {/* 보고서는 인쇄용이라 위쪽 메뉴 없이 따로 엽니다 */}
        <Route path="/student/:studentId/report" element={<ReportPage />} />
        <Route path="/class/:classroomId/overview" element={<OverviewPage />} />
      </Routes>
    </HashRouter>
  )
}
