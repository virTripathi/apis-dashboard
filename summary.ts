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

export function summarize(data: Usage, service = '') {
  const selected = (r: { service: string }) => !service || r.service === service
  const byDay = Object.groupBy(data.rows.filter(selected), (r) => r.date)
  const expected = service ? 1 : data.services.length
  const days = data.days.map((date) => ({ date, ...totals(byDay[date] ?? []) }))
  const latest = days.at(-1)!
  const prior = days.slice(-8, -1)
  const baseline =
    prior.length === 7 && prior.every((d) => d.coverage === expected)
      ? totals(prior.flatMap((d) => byDay[d.date]!)).rate
      : null
  const table = service
    ? days.toReversed().map((d) => ({ ...d, label: d.date }))
    : data.services
        .map((label) => ({
          label,
          ...totals((byDay[latest.date] ?? []).filter((r) => r.service === label)),
        }))
        .sort((a, b) => (b.errors ?? -1) - (a.errors ?? -1))
  return { latest, days, expected, baseline, table, issues: data.issues.filter(selected) }
}
