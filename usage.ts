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
  const groups = new Map<string, Row[]>()
  const issues: {
    date: string
    service: string
    message: string
    warning?: boolean
    source?: string
  }[] = []
  const regions = new Map<string, string>()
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
    if (regions.has(name) && regions.get(name) !== region)
      throw Error(`Row ${i + 1}: expected one region per service for ${name}`)
    regions.set(name, region)
    dates.add(date)
    const key = JSON.stringify([date, name, region])
    const group = groups.get(key) ?? []
    const record = { date, service: service.trim(), region, requests, errors, p95_ms }
    if (group.some((r) => r.requests === requests && r.errors === errors && r.p95_ms === p95_ms))
      issues.push({
        date,
        service: name,
        message: 'Two reports arrived.',
      })
    else group.push(record)
    groups.set(key, group)
    if (cost_usd < 0)
      issues.push({
        date,
        service: name,
        message: 'Reported cost was negative.',
      })
  }

  const rows: Row[] = []
  const recorded = new Set<string>()
  for (const group of groups.values()) {
    const { date } = group[0]
    const service = group[0].service.toLowerCase()
    recorded.add(date + service)
    let row = group[0]
    if (group.length > 1) {
      const exact = group.filter((r) => r.service === service)
      const variant = group.find((r) => r.service !== service)
      if (group.length !== 2 || exact.length !== 1 || !variant) {
        issues.push({
          date,
          service,
          warning: true,
          message: 'The reports disagree. This service is excluded from the day’s totals.',
        })
        continue
      }
      row = exact[0]
      issues.push({
        date,
        service,
        warning: true,
        message: 'Two records were reported for ' + service + '.',
        source: '/api/records?' + new URLSearchParams({ date, service }),
      })
    }
    rows.push({ ...row, service })
    if (row.p95_ms === null)
      issues.push({
        date,
        service,
        message: 'Response time unavailable.',
      })
  }
  const services = [...regions.keys()].sort()
  const sorted = [...dates].sort()
  const days: string[] = []
  for (let t = Date.parse(sorted[0]); t <= Date.parse(sorted.at(-1)!); t += 86400000) {
    const date = new Date(t).toISOString().slice(0, 10)
    days.push(date)
    for (const service of services)
      if (!recorded.has(date + service))
        issues.push({
          date,
          service,
          warning: true,
          message: 'No data was reported.',
        })
  }
  return {
    rows,
    services,
    regions: Object.fromEntries(regions),
    days,
    issues: issues.sort((a, b) => a.date.localeCompare(b.date)),
  }
}
