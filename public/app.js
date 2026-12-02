const get = id => document.getElementById(id);
const form = get('filters');
const fields = form.elements;
const number = new Intl.NumberFormat('en-US');
const date = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const label = value => date.format(new Date(value));
const percent = value => value === null ? '—' : (value * 100).toFixed(2) + '%';
let series = [];
let activeRequest;

function drawChart() {
  if (!series.length) return;
  const canvas = get('chart');
  const { clientWidth: width, clientHeight: height } = canvas;
  if (width < 80 || height < 60) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const left = 53;
  const right = width - 22;
  const bottom = height - 30;
  const top = 12;
  const values = series.map(day => day.observed === day.expected ? day.rate : null);
  const max = Math.max(.0025, Math.ceil(Math.max(...values.filter(value => value !== null), 0) / .0025) * .0025);
  const x = i => series.length === 1 ? (left + right) / 2 : left + i * (right - left) / (series.length - 1);
  const y = value => bottom - value / max * (bottom - top);
  ctx.font = '13px system-ui';
  ctx.fillStyle = '#475a70';
  for (let i = 0; i <= 4; i++) {
    const value = max * i / 4;
    ctx.fillText(percent(value), 0, y(value) + 4);
    ctx.strokeStyle = '#d2dde5';
    ctx.beginPath();
    ctx.moveTo(left, y(value));
    ctx.lineTo(right, y(value));
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  const steps = Math.min(series.length - 1, width < 500 ? 3 : 5);
  for (let i = 0; i <= steps; i++) {
    const index = steps ? Math.round(i * (series.length - 1) / steps) : 0;
    ctx.fillText(label(series[index].date), x(index), bottom + 23);
  }
  ctx.strokeStyle = ctx.fillStyle = '#087368';
  ctx.lineWidth = 2.5;
  values.forEach((value, index) => {
    if (value === null) return;
    if (index && values[index - 1] !== null) {
      ctx.beginPath();
      ctx.moveTo(x(index - 1), y(values[index - 1]));
      ctx.lineTo(x(index), y(value));
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x(index), y(value), 3, 0, Math.PI * 2);
    ctx.fill();
  });
}

function render({ services, min, max, usage, quality }) {
  if (fields.service.options.length === 1) {
    for (const name of services) fields.service.add(new Option(name, name));
    for (const field of [fields.from, fields.to]) {
      field.min = min;
      field.max = max;
    }
  }
  fields.service.value = usage.service;
  fields.from.value = usage.from;
  fields.to.value = usage.to;
  get('period').textContent = (usage.service === 'all' ? 'All services' : usage.service) + ' · ' + label(usage.from) + '–' + label(usage.to) + ', ' + usage.to.slice(0, 4);
  for (const metric of ['requests', 'errors']) get(metric).textContent = number.format(usage[metric]);
  get('rate').textContent = percent(usage.rate);
  const alert = usage.alert;
  get('alert').hidden = !alert;
  if (alert) {
    get('alert-text').textContent = alert.service + ' rose from ' + percent(alert.before) + ' to ' + percent(alert.after) + ' in the last 7 days vs. the prior 7. Compared ' + usage.comparedServices + (usage.comparedServices === 1 ? ' complete service history.' : ' complete service histories.');
    const inspect = get('inspect');
    inspect.hidden = usage.service !== 'all';
    inspect.onclick = () => load(new URLSearchParams({ service: alert.service, from: usage.from, to: usage.to }));
  }
  const body = get('daily');
  body.replaceChildren();
  for (const day of usage.daily) {
    const row = body.insertRow();
    const values = [label(day.date), day.observed ? number.format(day.requests) : '—', day.observed ? number.format(day.errors) : '—', percent(day.rate), day.observed + '/' + day.expected];
    for (const value of values) row.insertCell().textContent = value;
  }
  const missing = usage.missing ? usage.missing + (usage.missing === 1 ? ' missing service-day observation in this view. ' : ' missing service-day observations in this view. ') : '';
  get('quality').textContent = missing + 'Across the dataset, excluded ' + quality.duplicates + ' duplicate and ' + quality.conflicts + ' conflicting record.';
  form.hidden = get('results').hidden = false;
  series = usage.daily;
  drawChart();
}

async function load(params = new URLSearchParams()) {
  activeRequest?.abort();
  const request = new AbortController();
  activeRequest = request;
  get('status').textContent = 'Loading usage…';
  get('status').hidden = false;
  get('results').hidden = true;
  try {
    const response = await fetch('/api/usage?' + params, { signal: request.signal });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    if (request.signal.aborted) return;
    render(data);
    get('status').hidden = true;
  } catch (error) {
    if (!request.signal.aborted) get('status').textContent = error.message;
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  load(new URLSearchParams(new FormData(form)));
});
new ResizeObserver(drawChart).observe(get('chart'));
load();
