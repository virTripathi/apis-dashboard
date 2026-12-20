export type Row = {
  date: string
  service: string
  region: string
  requests: number
  errors: number
  p95_ms: number | null
}

export type Usage = ReturnType<typeof normalize>

export function normalize(input: unknown) {
  if (!Array.isArray(input)) throw Error('Expected an array of usage records')
  const groups = new Map<string, Map<string, Row>>()
  const issues: { date: string; service: string; message: string }[] = []
  const names = new Set<string>()
  const dates = new Set<string>()

  for (const [i, raw] of input.entries()) {
    const { date, service, region, requests, errors, p95_ms, cost_usd } = raw ?? {}
    if (
      typeof date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      typeof service !== 'string' ||
      !service.trim() ||
      typeof region !== 'string' ||
      !region.trim()
    )
      throw Error(`Row ${i + 1}: invalid date, service or region`)
    if (
      !Number.isSafeInteger(requests) ||
      !Number.isSafeInteger(errors) ||
      errors < 0 ||
      requests < errors
    )
      throw Error(`Row ${i + 1}: expected integer counts with 0 ≤ errors ≤ requests`)
    if (p95_ms !== null && (!Number.isFinite(p95_ms) || p95_ms < 0))
      throw Error(`Row ${i + 1}: invalid p95_ms`)

    const name = service.trim().toLowerCase()
    names.add(name)
    dates.add(date)
    const key = JSON.stringify([date, name, region])
    const group = groups.get(key) ?? new Map<string, Row>()
    const values = JSON.stringify([requests, errors, p95_ms, cost_usd])
    if (group.has(values)) issues.push({ date, service: name, message: 'Duplicate counted once' })
    group.set(values, { date, service: name, region, requests, errors, p95_ms })
    groups.set(key, group)
  }

  const rows: Row[] = []
  const recorded = new Set<string>()
  for (const group of groups.values()) {
    const [row] = group.values()
    const { date, service } = row
    recorded.add(date + service)
    if (group.size > 1) issues.push({ date, service, message: 'Conflicting records excluded' })
    else {
      rows.push(row)
      if (row.p95_ms === null) issues.push({ date, service, message: 'Missing P95 latency' })
    }
  }
  const services = [...names].sort()
  const sorted = [...dates].sort()
  const days: string[] = []
  for (let t = Date.parse(sorted[0]); t <= Date.parse(sorted.at(-1)!); t += 86400000) {
    const date = new Date(t).toISOString().slice(0, 10)
    days.push(date)
    for (const service of services)
      if (!recorded.has(date + service)) issues.push({ date, service, message: 'Missing record' })
  }
  return { rows, services, days, issues: issues.sort((a, b) => a.date.localeCompare(b.date)) }
}
