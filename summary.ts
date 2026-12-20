import type { Row, Usage } from './usage.ts'

function totals(rows: Row[]) {
  const requests = rows.reduce((n, r) => n + r.requests, 0)
  const errors = rows.reduce((n, r) => n + r.errors, 0)
  const slowest = rows.filter((r) => r.p95_ms !== null).sort((a, b) => b.p95_ms! - a.p95_ms!)[0]
  return {
    requests: rows.length ? requests : null,
    errors: rows.length ? errors : null,
    rate: requests ? (100 * errors) / requests : null,
    latency: slowest?.p95_ms ?? null,
    slowest: slowest?.service,
    coverage: new Set(rows.map((r) => r.service)).size,
  }
}

export type View = ReturnType<typeof summarize>

export function summarize(
  data: Usage,
  service = '',
  region = '',
  from = data.days[0],
  to = data.days.at(-1)!,
) {
  const services = data.services.filter(
    (s) => (!region || data.regions[s] === region) && (!service || service === s),
  )
  const dates = data.days.filter((date) => date >= from && date <= to)
  if (!dates.length || !services.length) throw Error('No matching dates or services')
  const byService = Object.groupBy(data.rows, (r) => r.service)
  const series = services.map((label) => {
    const group = Object.groupBy(byService[label] ?? [], (r) => r.date)
    return { label, days: dates.map((date) => ({ date, ...totals(group[date] ?? []) })) }
  })
  const byDay = Object.groupBy(
    data.rows.filter((r) => services.includes(r.service)),
    (r) => r.date,
  )
  const days = dates.map((date) => ({ date, ...totals(byDay[date] ?? []) }))
  const latest = days.at(-1)!
  const expected = services.length
  const prior = days.slice(-8, -1)
  const baseline =
    prior.length === 7 && prior.every((d) => d.coverage === expected)
      ? totals(prior.flatMap((d) => byDay[d.date]!)).rate
      : null
  const table = service
    ? days.toReversed().map((d) => ({ ...d, label: d.date }))
    : series
        .map((s) => ({ label: s.label, ...s.days.at(-1)! }))
        .sort((a, b) => (b.errors ?? -1) - (a.errors ?? -1))
  const issues = data.issues.filter((i) => services.includes(i.service) && dates.includes(i.date))
  const leader = table[0]
  const majority =
    expected > 1 &&
    latest.coverage === expected &&
    latest.errors &&
    (leader.errors ?? 0) > latest.errors / 2
      ? leader
      : null
  return { latest, days, expected, baseline, table, issues, series, majority }
}
