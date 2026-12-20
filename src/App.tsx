import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Usage } from '../usage.ts'
import { summarize } from '../summary.ts'
import { dateLabel, percent, Trend } from './Trend'
import './style.css'

const number = (n: number | null) => n?.toLocaleString('en-US') ?? 'Unavailable'
const ms = (n: number | null) => (n === null ? 'Unavailable' : number(n) + ' ms')
const paths = {
  pulse: 'M2 12h5l3-8 4 16 3-8h5',
  calendar: 'M4 5h16v16H4z M8 3v4m8-4v4M4 10h16',
  layers: 'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5',
  requests: 'M3 7h17l-4-4M21 17H4l4 4',
  rate: 'M12 3L2 21h20z M12 9v5m0 3v.1',
  latency: 'M12 3a9 9 0 1 0 .01 0M12 7v5l3 2',
  down: 'M6 9l6 6 6-6',
}
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  )
}

function App({ data }: { data: Usage }) {
  const [service, setService] = useState('')
  const view = summarize(data, service)
  const { latest, baseline, days, expected, issues, table } = view
  const complete = latest.coverage === expected
  const change = complete && latest.rate !== null && baseline !== null ? latest.rate - baseline : null
  const cards = [
    ['requests', 'Total requests', number(latest.requests), service || expected + ' services'],
    [
      'rate',
      'Error rate',
      percent(latest.rate),
      change === null ? (
        'Comparison unavailable'
      ) : (
        <>
          <b className={change > 0 ? 'up' : 'neutral'}>
            {change > 0 ? '+' : ''}
            {change.toFixed(2)} pp
          </b>{' '}
          vs prior 7 days
        </>
      ),
    ],
    ['latency', service ? 'P95 latency' : 'Highest P95 latency', ms(latest.latency), latest.slowest],
  ] as const
  return (
    <main>
      <header>
        <h1>
          <i>
            <Icon name="pulse" />
          </i>
          Service health
        </h1>
        <div className="date">
          <Icon name="calendar" />
          {dateLabel(latest.date, true)}
        </div>
        <label>
          <Icon name="layers" />
          <select aria-label="Service" value={service} onChange={(e) => setService(e.target.value)}>
            <option value="">All services</option>
            {data.services.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <Icon name="down" />
        </label>
      </header>
      {!complete && (
        <p>
          Partial data · {latest.coverage} of {expected} services reported
        </p>
      )}
      <div className="cards">
        {cards.map(([metric, title, value, detail]) => (
          <section key={metric} className={metric}>
            <div className="metric">
              <Icon name={metric} />
              {title}
            </div>
            <strong>{value}</strong>
            <small>{detail}</small>
            <Trend view={view} metric={metric} mini />
          </section>
        ))}
      </div>
      <section className="chart">
        <div className="heading">
          <h2>Error rate trend</h2>
          <small>
            {dateLabel(days[0].date)} – {dateLabel(latest.date, true)}
          </small>
        </div>
        <Trend key={service} view={view} />
        {days.some((d) => d.coverage !== expected) && (
          <small className="note">Gaps indicate incomplete service data.</small>
        )}
      </section>
      <section className="table">
        <div className="heading">
          <h2>{service ? 'Daily history' : 'Services'}</h2>
          <small>{service || dateLabel(latest.date, true)}</small>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>{service ? 'Date' : 'Service'}</th>
                <th>Requests</th>
                <th>Errors {!service && '↓'}</th>
                <th>Error rate</th>
                <th>P95 latency</th>
              </tr>
            </thead>
            <tbody>
              {table.map((r) => (
                <tr key={r.label}>
                  <th>{service ? dateLabel(r.label) : r.label}</th>
                  <td>{number(r.requests)}</td>
                  <td>{number(r.errors)}</td>
                  <td>{percent(r.rate)}</td>
                  <td>{ms(r.latency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {issues.length > 0 && (
        <details>
          <summary>Data quality notes ({issues.length})</summary>
          {issues.map((issue, i) => (
            <p key={i}>
              {dateLabel(issue.date)} · {issue.service} — {issue.message}
            </p>
          ))}
        </details>
      )}
    </main>
  )
}

const root = createRoot(document.getElementById('root')!)
root.render(<main>Loading usage…</main>)
fetch('/api/usage')
  .then(async (response) => {
    const data = await response.json()
    if (!response.ok) throw Error(data.error)
    root.render(data.days.length ? <App data={data} /> : <main>No usage records.</main>)
  })
  .catch((error) => root.render(<main role="alert">{error.message}</main>))
