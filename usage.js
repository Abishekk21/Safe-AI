const day = 86400000;
export const shift = (date, offset) => new Date(Date.parse(date) + offset * day).toISOString().slice(0, 10);
export const validDate = date => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && shift(date, 0) === date;

export function normalize(records) {
  const groups = new Map();
  let duplicates = 0;
  let conflicts = 0;
  for (const record of records) {
    const service = record.service.trim().toLowerCase();
    const key = JSON.stringify([record.date, service, record.region]);
    const matches = groups.get(key) ?? [];
    if (matches.some(row => JSON.stringify(row) === JSON.stringify(record))) {
      duplicates++;
      continue;
    }
    matches.push(record);
    groups.set(key, matches);
  }
  const rows = [];
  for (const matches of groups.values()) {
    const service = matches[0].service.trim().toLowerCase();
    const canonical = matches.filter(row => row.service === service);
    const record = matches.length === 1 ? matches[0] : canonical.length === 1 ? canonical[0] : null;
    conflicts += matches.length - Number(record !== null);
    if (record) rows.push({ ...record, service });
  }
  return { rows, duplicates, conflicts };
}

export function totals(rows) {
  const { requests, errors } = rows.reduce((sum, row) => ({
    requests: sum.requests + row.requests,
    errors: sum.errors + row.errors,
  }), { requests: 0, errors: 0 });
  return { requests, errors, rate: requests ? errors / requests : null };
}

export function summarize(data, services, { from, to, service }) {
  const { rows } = data;
  const selected = rows.filter(row => (service === 'all' || row.service === service) && row.date >= from && row.date <= to);
  const expected = service === 'all' ? services.length : 1;
  const daily = [];
  for (let date = from; date <= to; date = shift(date, 1)) {
    const observed = selected.filter(row => row.date === date);
    daily.push({ date, observed: new Set(observed.map(row => row.service)).size, expected, ...totals(observed) });
  }
  const lastWeek = shift(to, -6);
  const previousWeek = shift(to, -13);
  const comparisons = (service === 'all' ? services : [service]).flatMap(name => {
    const days = selected.filter(row => row.service === name);
    const current = days.filter(row => row.date >= lastWeek);
    const previous = days.filter(row => row.date >= previousWeek && row.date < lastWeek);
    const after = totals(current).rate;
    const before = totals(previous).rate;
    if ([current, previous].some(period => new Set(period.map(row => row.date)).size !== 7) || after === null || before === null) return [];
    return [{ service: name, before, after, change: after - before }];
  });
  const alert = comparisons.filter(item => item.change > 0).sort((a, b) => b.change - a.change)[0] ?? null;
  return { ...totals(selected), daily, alert, comparedServices: comparisons.length, missing: daily.reduce((sum, item) => sum + item.expected - item.observed, 0), from, to, service };
}
