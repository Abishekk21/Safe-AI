import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { normalize, summarize } from './usage.js';

const source = JSON.parse(readFileSync(new URL('./data/service-usage.json', import.meta.url), 'utf8'));
const data = normalize(source);
const services = [...new Set(data.rows.map(row => row.service))];

test('removes the duplicate and resolves the conflicting case variant independent of input order', () => {
  for (const records of [source, [...source].reverse()]) {
    const cleaned = normalize(records);
    assert.equal(cleaned.duplicates, 1);
    assert.equal(cleaned.conflicts, 1);
    assert.equal(cleaned.rows.length, 239);
    const payments = date => cleaned.rows.filter(row => row.date === date && row.service === 'payments-api');
    assert.deepEqual(payments('2026-10-12').map(row => row.requests), [92895]);
    assert.deepEqual(payments('2026-10-19').map(row => row.requests), [95398]);
  }
});

test('keeps a missing day visible and ranks only complete weekly comparisons', () => {
  const period = { from: '2026-10-01', to: '2026-10-30' };
  const fleet = summarize(data, services, { ...period, service: 'all' });
  assert.equal(fleet.missing, 1);
  assert.equal(fleet.rate, fleet.errors / fleet.requests);
  assert.equal(fleet.comparedServices, 7);
  assert.equal(fleet.alert.service, 'search');
  assert.equal((fleet.alert.change * 100).toFixed(2), '1.85');
  const gateway = summarize(data, services, { ...period, service: 'web-gateway' });
  assert.equal(gateway.daily.find(day => day.date === '2026-10-19').rate, null);
  assert.equal(gateway.comparedServices, 0);
});
