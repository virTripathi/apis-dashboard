import { useState } from 'react'
import type { View } from '../summary.ts'

export const dateLabel = (date: string, year = false) =>
  new Date(date).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: year ? 'numeric' : undefined,
    timeZone: 'UTC',
  })
export const percent = (value: number | null) =>
  value === null ? 'Unavailable' : value.toFixed(2) + '%'

type Metric = 'requests' | 'rate' | 'latency'
export function Trend({
  view,
  metric = 'rate',
  mini = false,
}: {
  view: View
  metric?: Metric
  mini?: boolean
}) {
  const [hover, setHover] = useState<number | null>(null)
  const { days, expected } = view
  const values = days.map((d) => (d.coverage === expected ? d[metric] : null))
  const valid = values.filter((v) => v !== null)
  if (!valid.length) return mini ? null : <p>Trend unavailable</p>
  const high = Math.max(...valid)
  const low = mini ? Math.min(...valid) : 0
  const unit = 10 ** Math.floor(Math.log10(high || 1))
  const top = mini ? high : Math.ceil((high || 1) / unit) * unit
  const x = (i: number) => (days.length === 1 ? 50 : (i * 100) / (days.length - 1))
  const y = (v: number) => (top === low ? 50 : 100 - (100 * (v - low)) / (top - low))
  const segments: string[] = []
  values.forEach((v, i) => {
    if (v === null) return
    if (values[i - 1] == null) segments.push('')
    segments[segments.length - 1] += ` ${x(i)},${y(v)}`
  })
  const id = mini ? metric : 'daily'
  const index = hover ?? days.length - 1
  const value = values[index]
  return (
    <div className={mini ? 'spark' : 'plot'} aria-hidden={mini}>
      {!mini &&
        [0, 1, 2, 3, 4].map((i) => (
          <div className="gridline" key={i} style={{ bottom: i * 25 + '%' }}>
            <span>{Number(((top * i) / 4).toFixed(3))}%</span>
          </div>
        ))}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".19" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
        </linearGradient>
        {segments.map((points) => {
          const ends = points
            .trim()
            .split(' ')
            .map((p) => p.split(',')[0])
          return (
            <g key={points}>
              <polygon
                points={ends[0] + ',100 ' + points + ' ' + ends.at(-1) + ',100'}
                fill={`url(#${id})`}
              />
              <polyline
                points={points}
                stroke="currentColor"
                strokeWidth={mini ? 1.7 : 2.6}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                fill="none"
              />
            </g>
          )
        })}
      </svg>
      {!mini && (
        <>
          {days.map((d, i) => (
            <div
              key={d.date}
              className={(i + 1) % 10 === 5 ? 'tick minor' : 'tick'}
              style={{ left: x(i) + '%' }}
            >
              {values[i] === null && <div className="gap" />}
              {(i === 0 || (i + 1) % 5 === 0 || i === days.length - 1) && (
                <span>{dateLabel(d.date)}</span>
              )}
            </div>
          ))}
          {value !== null && (
            <div className="dot" style={{ left: x(index) + '%', top: y(value) + '%' }} />
          )}
          {hover !== null && (
            <div
              className="tip"
              style={{
                left: x(index) + '%',
                transform: index > days.length / 2 ? 'translateX(-100%)' : '',
              }}
            >
              {dateLabel(days[index].date)} ·{' '}
              {days[index].coverage === expected
                ? percent(value)
                : days[index].coverage + ' of ' + expected + ' services'}
            </div>
          )}
          <input
            aria-label="Inspect daily error rate"
            type="range"
            min="0"
            max={days.length - 1}
            value={index}
            aria-valuetext={dateLabel(days[index].date) + ' ' + percent(value)}
            onChange={(e) => setHover(+e.target.value)}
            onBlur={() => setHover(null)}
            onPointerLeave={() => setHover(null)}
            onFocus={() => setHover(index)}
            onPointerMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect()
              setHover(
                Math.round(
                  Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * (days.length - 1),
                ),
              )
            }}
          />
        </>
      )}
    </div>
  )
}
