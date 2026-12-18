// 첫 화면 히어로 + 사용 방법 안내
import hero from '../assets/hero.webp'
import { Button } from './ui'

export function HomeHero({ onCreate }: { onCreate: () => void }) {
  const toGuide = () => document.getElementById('usage-guide')?.scrollIntoView({ behavior: 'smooth' })
  return (
    <section
      className="relative mb-8 overflow-hidden rounded-2xl bg-sky-soft bg-cover bg-[position:70%_center] sm:bg-center"
      style={{ backgroundImage: `url(${hero})` }}
    >
      {/* 좁은 화면에서 글자가 그림 위에 겹칠 때 읽히도록 왼쪽을 옅게 덮음 */}
      <div className="absolute inset-0 bg-gradient-to-r from-sky-soft via-sky-soft/80 to-transparent sm:via-sky-soft/40" />
      <div className="relative max-w-md px-6 py-12 sm:px-10 sm:py-16">
        <p className="text-sm font-semibold tracking-wide text-mint-700">담임교사를 위한 학생부 분석 도우미</p>
        <h1 className="mt-2 font-serif text-3xl font-bold leading-snug text-navy-900 sm:text-4xl">생기부 나침반</h1>
        <p className="mt-3 leading-relaxed text-navy-700">
          학교생활기록부를 넣으면 AI가 3대 역량을 진단하고, 학과 추천과 보완 활동까지 정리해 상담 보고서로 만들어 줍니다. 모든 자료는 이 컴퓨터에만
          저장됩니다.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button onClick={onCreate}>+ 학급 만들기</Button>
          <Button variant="secondary" onClick={toGuide}>
            사용 방법 보기
          </Button>
        </div>
      </div>
    </section>
  )
}

const STEPS: { title: string; body: string; where: string }[] = [
  { title: 'AI 연결하기', where: '설정 → AI 연결', body: 'Gemini·Claude·ChatGPT 중 하나를 고르고 API 키를 붙여 넣은 뒤 ‘연결 테스트’를 누릅니다. 교사 이름과 학교명도 적어 두세요.' },
  { title: '학급과 학생 만들기', where: '학급 목록 → + 학급 만들기', body: '학년·반을 만들고, 학급을 눌러 학생의 번호·이름·희망 진로를 등록합니다.' },
  {
    title: '학생부 넣기',
    where: '학생 화면 → 학생부 입력',
    body: 'NEIS에서 내려받은 PDF를 올리거나, 내용을 복사해 붙여 넣거나, 영역별로 직접 적습니다. 나뉜 결과를 확인하고 저장합니다.',
  },
  {
    title: 'AI 역량 진단',
    where: '학생 화면 → 역량 진단',
    body: '‘AI로 보낼 내용 보기’에서 이름·연락처가 가려졌는지 확인한 뒤 분석을 시작합니다. 항목마다 근거를 읽고 수정하거나 확정합니다.',
  },
  {
    title: '학과 추천 · 보완 활동',
    where: '학생 화면 → 학과 추천 / 보완 활동',
    body: '진단 결과를 바탕으로 추천 학과와 탐구 주제·도서·교내 활동을 받습니다. 맞지 않는 것은 빼고 확정합니다. 도서는 실제 있는 책인지 꼭 확인하세요.',
  },
  { title: '상담 보고서 인쇄', where: '학생 화면 → 보고서 인쇄 미리보기', body: '확정한 내용만 A4 보고서에 실립니다. 담임 의견을 적고 ‘인쇄 · PDF 저장’을 누릅니다.' },
]

export function UsageGuide() {
  return (
    <section id="usage-guide" className="mt-12 scroll-mt-6">
      <h2 className="font-serif text-2xl font-bold text-navy-700">사용 방법</h2>
      <p className="mt-1 text-navy-500">처음 쓰신다면 아래 순서대로 진행하세요.</p>
      <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="rounded-xl border border-mint-100 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-mint-100 text-sm font-bold text-mint-700">{i + 1}</span>
              <h3 className="font-bold text-navy-900">{s.title}</h3>
            </div>
            <p className="mt-1 text-xs font-medium text-mint-700">{s.where}</p>
            <p className="mt-2 text-sm leading-relaxed text-navy-700">{s.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-4 rounded-xl bg-mint-50 p-4 text-sm leading-relaxed text-navy-700">
        <p className="font-bold text-navy-900">꼭 알아 두세요</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          <li>학생 자료는 이 컴퓨터의 브라우저에만 저장됩니다. 설정 → 데이터 관리에서 백업 파일을 정기적으로 내려받아 보관하세요.</li>
          <li>AI에는 이름·학교명·연락처를 가린 내용만 보냅니다. 그래도 보내기 전에 ‘AI로 보낼 내용 보기’로 확인해 주세요.</li>
          <li>AI 진단은 참고 자료입니다. 교사가 근거를 확인하고 확정한 내용만 보고서에 실립니다.</li>
        </ul>
      </div>
    </section>
  )
}
