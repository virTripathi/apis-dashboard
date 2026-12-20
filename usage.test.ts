import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { normalize } from './usage.ts'
import { summarize } from './summary.ts'

const raw = JSON.parse(readFileSync('data/service-usage.json', 'utf8'))
const data = normalize(raw)

test('duplicates count once, absent services stay missing', () => {
  assert.equal(data.rows.length, 239)
  assert.equal(data.services.length, 8)
  const payments = summarize(data, 'payments-api')
  assert.equal(payments.days[11].requests, 92895)
  assert.equal(payments.days[18].requests, 95398)
  assert.equal(summarize(data, 'web-gateway').days[18].rate, null)
  assert.equal(summarize(data).days[18].coverage, 7)
  assert.equal(summarize(data, 'auth-api').days[14].latency, null)
})

test('latest totals, highest reported P95 and weighted seven-day comparison', () => {
  const { latest, table } = summarize(data)
  assert.equal(latest.requests, 1693167)
  assert.equal(latest.errors, 12884)
  assert.equal(latest.rate?.toFixed(2), '0.76')
  assert.equal(latest.latency, 1389)
  assert.equal(table[0].label, 'search')
  const search = summarize(data, 'search')
  assert.equal(search.latest.errors, 9911)
  assert.equal(search.latest.rate?.toFixed(2), '3.59')
  assert.equal(search.baseline?.toFixed(2), '2.31')
})

test('invalid counts fail with the source row', () => {
  assert.throws(() => normalize([{ ...raw[0], errors: -1 }]), /Row 1: expected integer counts/)
})

test('October 19 retains lowercase payments provisionally regardless of input order', () => {
  for (const input of [raw, raw.toReversed()]) {
    const view = summarize(normalize(input), 'payments-api', '', '2026-10-19', '2026-10-19')
    assert.equal(view.latest.requests, 95398)
    assert.equal(view.latest.errors, 445)
    assert.equal(view.issues[0].warning, true)
    assert.equal(view.latest.latency, 183)
    assert.equal(view.issues[0].source, '/api/records?date=2026-10-19&service=payments-api')
  }
})
test('region and inclusive dates scope series, gaps, totals and warnings', () => {
  const view = summarize(data, '', 'ap-south-1', '2026-10-18', '2026-10-19')
  assert.equal(view.expected, 5)
  assert.equal(view.latest.coverage, 4)
  assert.equal(view.days.length, 2)
  assert.equal(view.baseline, null)
  assert.equal(view.series.find((s) => s.label === 'web-gateway')?.days[1].requests, null)
  assert.deepEqual(view.issues.map((i) => i.service).sort(), ['payments-api', 'web-gateway'])
  assert.equal(summarize(data, '', 'eu-west-1').issues.length, 0)
})
test('conflicting lowercase records are never resolved by source order', () => {
  const one = raw[0]
  assert.equal(normalize([one, { ...one, requests: one.requests + 1 }]).rows.length, 0)
})

test('a day with complete records has no data quality alert', () => {
  const day = summarize(data, '', '', '2026-10-30', '2026-10-30')
  assert.equal(day.days.length, 1)
  assert.equal(day.issues.length, 0)
  assert.equal(data.issues.filter((i) => !i.warning).length, 4)
  assert.equal(data.issues.filter((i) => i.warning).length, 2)
})
