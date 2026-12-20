import { useState } from 'react'
import type { View } from '../summary.ts'

export const dateLabel = (date: string, year = false) =>
  new Date(date).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: year ? 'numeric' : undefined,
    timeZone: 'UTC',
  })
export const number = (v: number | null) => v?.toLocaleString('en-US') ?? '—'
export const percent = (v: number | null) => (v === null ? '—' : v.toFixed(2) + '%')
export const ms = (v: number | null) => (v === null ? '—' : number(v) + ' ms')
const format = { requests: number, rate: percent, latency: ms }
export type Metric = keyof typeof format
const colors = ['#008474', '#8855cb', '#d05d13', '#c03265', '#56677c', '#305fe6', '#087da4', '#936a08']

export function Trend({ view, metric, names }: { view: View; metric: Metric; names: string[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const [highlight, setHighlight] = useState('')
  const { days, series } = view
  const last = days.length - 1
  const index = hover ?? last
  const x = (i: number) => (last ? (i * 100) / last : 50)
  const values = series.flatMap((s) => s.days.map((d) => d[metric]))
  if (values.every((v) => v === null))
    return <p>No values reported for this metric in the selected range.</p>
  const max = Math.max(...values.map((v) => v ?? 0)) || 1
  const unit = 10 ** Math.floor(Math.log10(max))
  const top = Math.ceil(max / unit) * unit
  const y = (v: number) => 100 - (100 * v) / top
  const color = (label: string) => colors[names.indexOf(label) % colors.length]
  const ticks = Array.from(
    new Set(
      Array.from({ length: Math.min(last + 1, 6) }, (_, i) =>
        Math.round((i * last) / Math.max(1, Math.min(last, 5))),
      ),
    ),
  )
  return (
    <div className="trends">
      <div className="plot">
        {[0, 1, 2, 3, 4].map((i) => (
          <div className="gridline" key={i} style={{ bottom: i * 25 + '%' }}>
            <span>
              {Number(((top * i) / 4 / (top >= 10000 ? 1000 : 1)).toFixed(3))}
              {top >= 10000 && i ? 'k' : metric === 'rate' ? '%' : ''}
            </span>
          </div>
        ))}
        {ticks.map((i, n) => (
          <span
            key={i}
            className={'tick ' + (n % 2 && n < ticks.length - 1 ? 'minor' : '')}
            style={{ left: x(i) + '%' }}
          >
            {dateLabel(days[i].date)}
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {series.map((s) => {
            let prev: number | undefined
            let solid = '',
              dashed = ''
            s.days.forEach((d, i) => {
              const value = d[metric]
              if (value === null) return
              const point = x(i) + ' ' + y(value)
              if (prev === undefined || i !== prev + 1) {
                if (prev !== undefined)
                  dashed += 'M' + x(prev) + ' ' + y(s.days[prev][metric]!) + 'L' + point
                solid += 'M' + point
              } else solid += 'L' + point
              prev = i
            })
            return (
              <g
                key={s.label}
                stroke={color(s.label)}
                opacity={highlight && highlight !== s.label ? 0.14 : 1}
              >
                <path d={solid} strokeWidth={highlight === s.label ? 3 : 2} />
                <path d={dashed} strokeDasharray="5 5" strokeWidth="2" />
              </g>
            )
          })}
        </svg>
        <div className="cursor" style={{ left: x(index) + '%' }} />
        {series.map((s) => {
          const v = s.days[index][metric]
          return v === null || (highlight && highlight !== s.label) ? null : (
            <div
              className="dot"
              key={s.label}
              style={{ left: x(index) + '%', top: y(v) + '%', background: color(s.label) }}
            />
          )
        })}
        <input
          type="range"
          aria-label="Inspect date"
          aria-valuetext={dateLabel(days[index].date)}
          min="0"
          max={last}
          value={index}
          onChange={(e) => setHover(+e.target.value)}
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect()
            setHover(Math.round(Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * last))
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') setHover(null)
          }}
          onBlur={() => setHover(null)}
        />
      </div>
      <div className="legend">
        <div className="heading">
          <b>Service</b>
          <b>{dateLabel(days[index].date, true)}</b>
        </div>
        {series.map((s) => (
          <button
            type="button"
            key={s.label}
            aria-pressed={highlight === s.label}
            onClick={() => setHighlight(highlight === s.label ? '' : s.label)}
          >
            <span style={{ background: color(s.label) }} />
            {s.label}
            <b>{format[metric](s.days[index][metric])}</b>
          </button>
        ))}
      </div>
    </div>
  )
}
