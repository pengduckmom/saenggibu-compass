// 설정 화면: AI 선택·API 키, 교사 정보, 데이터 백업은 1단계 다음 작업에서 채웁니다.
import { Card, PageTitle } from '../components/ui'

export default function SettingsPage() {
  return (
    <>
      <PageTitle title="설정" sub="AI 연결, 교사 정보, 데이터 백업을 관리합니다." />
      <Card>
        <p className="text-navy-500">설정 화면은 다음 작업(AI 선택·API 키 입력·연결 테스트)에서 만들어집니다.</p>
      </Card>
    </>
  )
}
