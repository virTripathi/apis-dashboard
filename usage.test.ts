import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { normalize } from './usage.ts'
import { summarize } from './summary.ts'

const raw = JSON.parse(readFileSync('data/service-usage.json', 'utf8'))
const data = normalize(raw)

test('duplicates count once, ambiguous and absent services stay missing', () => {
  assert.equal(data.rows.length, 238)
  assert.equal(data.services.length, 8)
  const payments = summarize(data, 'payments-api')
  assert.equal(payments.days[11].requests, 92895)
  assert.equal(payments.days[18].requests, null)
  assert.equal(summarize(data, 'web-gateway').days[18].rate, null)
  assert.equal(summarize(data).days[18].coverage, 6)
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
