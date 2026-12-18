// 0단계 확인용 첫 화면. 1단계에서 실제 화면(홈·학급·학생 상세·설정)으로 바뀝니다.
export default function App() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-20">
      <p className="text-sm font-semibold tracking-wide text-accent-700">담임교사용 진로진학지도</p>
      <h1 className="mt-2 font-serif text-4xl font-bold text-navy-700">생기부 나침반</h1>
      <p className="mt-6 text-lg leading-relaxed">
        개발 환경 준비가 끝났습니다. 이 화면이 보이면 0단계 성공입니다.
      </p>
      <div className="mt-10 rounded-lg border border-paper-dark bg-white p-6">
        <h2 className="font-semibold text-navy-700">다음 단계</h2>
        <p className="mt-2 text-navy-500">1단계(MVP): 입력 → 진단 → 확정 → 보고서</p>
      </div>
    </main>
  )
}
