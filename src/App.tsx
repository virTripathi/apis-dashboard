import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Usage } from '../usage.ts'
import { summarize } from '../summary.ts'
import { dateLabel, percent, number, ms, Trend, type Metric } from './Trend'
import './style.css'

const paths = {
  pulse: 'M2 12h5l3-8 4 16 3-8h5',
  requests: 'M3 7h17l-4-4M21 17H4l4 4',
  rate: 'M12 3L2 21h20z M12 9v5m0 3v.1',
  latency: 'M12 3a9 9 0 1 0 .01 0M12 7v5l3 2',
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
  const [region, setRegion] = useState('')
  const [service, setService] = useState('')
  const [from, setFrom] = useState(data.days[0])
  const [to, setTo] = useState(data.days.at(-1)!)
  const [query, setQuery] = useState('')
  const [metric, setMetric] = useState<Metric>('rate')
  const services = data.services.filter((s) => !region || data.regions[s] === region)
  const valid = data.days.includes(from) && data.days.includes(to) && from <= to
  return (
    <main>
      <header>
        <h1>
          <i>
            <Icon name="pulse" />
          </i>
          Service health
        </h1>
        <div className="filters">
          <label>
            From
            <input
              type="date"
              min={data.days[0]}
              max={data.days.at(-1)}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            To
            <input
              type="date"
              min={data.days[0]}
              max={data.days.at(-1)}
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <label>
            Region
            <select
              value={region}
              onChange={(e) => {
                const next = e.target.value
                setRegion(next)
                if (next && data.regions[service] !== next) setService('')
                setQuery('')
              }}
            >
              <option value="">All regions</option>
              {[...new Set(Object.values(data.regions))].sort().map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <label>
            Service
            <select
              value={service}
              onChange={(e) => {
                setService(e.target.value)
                setQuery('')
              }}
            >
              <option value="">All services</option>
              {services.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
      </header>
      {valid ? (
        renderDashboard()
      ) : (
        <p role="alert">
          {from && to && from > to ? (
            'The end date must be on or after the start date.'
          ) : (
            <>
              Enter valid dates between {dateLabel(data.days[0])} and{' '}
              {dateLabel(data.days.at(-1)!, true)}.
            </>
          )}
        </p>
      )}
    </main>
  )

  function renderDashboard() {
    const view = summarize(data, service, region, from, to)
    const { latest, baseline, expected, issues, table } = view
    const complete = latest.coverage === expected
    const change = complete && latest.rate !== null && baseline !== null ? latest.rate - baseline : null
    const singleDay = from === to
    const cards = [
      [
        'requests',
        'Total requests',
        number(latest.requests),
        expected === 1
          ? latest.coverage
            ? '1 service reporting'
            : 'No data reported'
          : latest.coverage + ' of ' + expected + ' services reporting',
      ],
      [
        'rate',
        'Error rate',
        percent(latest.rate),
        change === null ? (
          latest.errors === null ? (
            'No data reported'
          ) : (
            number(latest.errors) + ' failed requests'
          )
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
      [
        'latency',
        service ? 'P95 latency' : 'Highest P95 latency',
        ms(latest.latency),
        latest.slowest ?? 'No latency reported',
      ],
    ] as const
    const prominent = issues.filter((i) => i.warning)
    const other = issues.filter((i) => !i.warning)
    const note = (i: (typeof issues)[number]) => (
      <div key={i.date + i.service + i.message}>
        <b>
          {dateLabel(i.date)} · {i.service}
        </b>{' '}
        — {i.message}
        {i.warning && (
          <>
            {' '}
            Please verify with <a href="mailto:team@yourteam.com">team@yourteam.com</a>.
          </>
        )}
        {i.source && (
          <>
            {' '}
            <a href={i.source} target="_blank" rel="noopener noreferrer">
              View both records (JSON)
            </a>
          </>
        )}
      </div>
    )
    const rows = table.filter((r) => r.label.includes(query.trim().toLowerCase()))
    return (
      <>
        {issues.length > 0 && (
          <aside role="status">
            <Icon name="rate" />
            <div>
              {prominent.length > 0 && <b>Limits on these figures</b>}
              {prominent.map(note)}
              {other.length > 0 && (
                <details>
                  <summary>Data quality notes ({other.length})</summary>
                  {other.map(note)}
                </details>
              )}
            </div>
          </aside>
        )}
        <section className="chart">
          <div className="heading">
            <h2>
              {complete ? 'Overview' : 'Partial overview'} · {dateLabel(to, true)}
            </h2>
          </div>
          <div className="cards">
            {cards.map(([key, title, value, detail]) => (
              <button
                className={key}
                key={key}
                aria-pressed={metric === key}
                onClick={() => setMetric(key)}
              >
                <span className="metric">
                  <Icon name={key} />
                  {title}
                </span>
                <strong>{value}</strong>
                <small>{detail}</small>
              </button>
            ))}
          </div>

          <div className="heading">
            <h2>
              {{ requests: 'Requests', rate: 'Error rate', latency: 'P95 latency (ms)' }[metric]} by
              service
            </h2>
            <small>
              {!singleDay && dateLabel(from) + ' – '}
              {dateLabel(to, true)}
            </small>
          </div>
          <Trend
            key={[from, to, region, service].join()}
            view={view}
            metric={metric}
            names={data.services}
          />
          {view.series.some((s) => s.days.some((d) => d[metric] === null)) && (
            <small className="note">
              {singleDay
                ? 'A dash means no value was reported.'
                : 'Dashed lines connect dates across missing data. No values are estimated.'}
            </small>
          )}
        </section>
        <section className="table">
          <div className="heading">
            <h2>{service ? 'Daily history · ' + service : 'Services · ' + dateLabel(to, true)}</h2>
            {!service && (
              <input
                type="search"
                aria-label="Search services"
                placeholder="Search services"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            )}
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>{service ? 'Date' : 'Service'}</th>
                  <th>Region</th>
                  <th>Requests</th>
                  <th>Errors {!service && '↓'}</th>
                  <th>Error rate</th>
                  <th>P95 latency</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label}>
                    <th>{service ? dateLabel(r.label) : r.label}</th>
                    <td>{data.regions[service || r.label]}</td>
                    <td>{number(r.requests)}</td>
                    <td>{number(r.errors)}</td>
                    <td>{percent(r.rate)}</td>
                    <td>{ms(r.latency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!rows.length && <p>No matching services.</p>}
        </section>
      </>
    )
  }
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
