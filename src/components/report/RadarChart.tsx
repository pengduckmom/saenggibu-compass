// 역량 레이더 차트 (인쇄용, 한 학생 한 계열이라 범례 없음). 바깥으로 갈수록 우수합니다.
// 수준 1(매우 우수)~4(보완 필요)을 점수 4~1로 바꿔 그립니다. 확정한 항목만 축으로 씁니다.
import { LEVEL_LABELS } from '../../lib/labels'

export interface RadarPoint {
  label: string
  level: 1 | 2 | 3 | 4
}

const SIZE = 340
const C = SIZE / 2
const R = 110 // 가장 바깥 원(매우 우수) 반지름. viewBox 좌우에 40씩 여백을 두어 긴 축 이름이 잘리지 않게 함

const polar = (i: number, n: number, r: number) => {
  const a = -Math.PI / 2 + (2 * Math.PI * i) / n
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const
}

export function RadarChart({ points }: { points: RadarPoint[] }) {
  const n = points.length
  const score = (l: number) => (5 - l) / 4 // 매우 우수 = 1.0, 보완 필요 = 0.25
  const ring = (k: number) =>
    Array.from({ length: n }, (_, i) => polar(i, n, (R * k) / 4).join(',')).join(' ')
  const shape = points.map((p, i) => polar(i, n, R * score(p.level)).join(',')).join(' ')

  return (
    <svg
      viewBox={`-40 0 ${SIZE + 80} ${SIZE}`}
      className="h-auto w-full max-w-[92mm]"
      role="img"
      aria-label={`역량 레이더 차트: ${points.map((p) => `${p.label} ${LEVEL_LABELS[p.level]}`).join(', ')}`}
    >
      {/* 눈금: 안쪽부터 보완 필요·보통·우수·매우 우수 */}
      {[1, 2, 3, 4].map((k) => (
        <polygon key={k} points={ring(k)} fill="none" stroke="#d6d3d1" strokeWidth={k === 4 ? 1.2 : 0.8} />
      ))}
      {points.map((_, i) => {
        const [x, y] = polar(i, n, R)
        return <line key={i} x1={C} y1={C} x2={x} y2={y} stroke="#e7e5e4" strokeWidth={0.8} />
      })}
      <polygon points={shape} fill="#1f3461" fillOpacity={0.12} stroke="#1f3461" strokeWidth={2} strokeLinejoin="round" />
      {points.map((p, i) => {
        const [x, y] = polar(i, n, R * score(p.level))
        return <circle key={i} cx={x} cy={y} r={4} fill="#1f3461" stroke="#fff" strokeWidth={2} />
      })}

      {/* 눈금 이름은 첫 축과 마지막 축 사이 빈자리에 둡니다 (선·점과 겹치지 않게) */}
      {[1, 2, 3, 4].map((k) => {
        const a = -Math.PI / 2 - Math.PI / n
        const r = (R * k) / 4
        return (
          <text key={k} x={C + r * Math.cos(a)} y={C + r * Math.sin(a) + 3} fontSize={7.5} fill="#78716c" textAnchor="middle" stroke="#fff" strokeWidth={2.5} paintOrder="stroke">
            {LEVEL_LABELS[(5 - k) as 1 | 2 | 3 | 4]}
          </text>
        )
      })}

      {points.map((p, i) => {
        const [x, y] = polar(i, n, R + 16)
        const anchor = Math.abs(x - C) < 6 ? 'middle' : x > C ? 'start' : 'end'
        return (
          <text key={i} x={x} y={y + 3.5} textAnchor={anchor} fontSize={10} fill="#14213d" fontWeight={600}>
            {p.label}
          </text>
        )
      })}
    </svg>
  )
}
