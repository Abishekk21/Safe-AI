import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { normalize, summarize, validDate } from './usage.js';

const data = normalize(JSON.parse(await readFile(new URL('./data/service-usage.json', import.meta.url), 'utf8')));
const services = [...new Set(data.rows.map(row => row.service))].sort();
const dates = data.rows.map(row => row.date).sort();
const min = dates[0];
const max = dates.at(-1);
const files = new Map();
for (const [path, file, type] of [
  ['/', 'index.html', 'text/html'],
  ['/app.js', 'app.js', 'text/javascript'],
  ['/style.css', 'style.css', 'text/css'],
]) {
  files.set(path, [type, await readFile(new URL('./public/' + file, import.meta.url))]);
}

const json = (response, status, value) => {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(value));
};

const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return json(response, 405, { error: 'Method not allowed.' });
  }
  if (url.pathname === '/api/usage') {
    const service = url.searchParams.get('service') ?? 'all';
    const from = url.searchParams.get('from') ?? min;
    const to = url.searchParams.get('to') ?? max;
    if (service !== 'all' && !services.includes(service)) return json(response, 400, { error: 'Choose a known service.' });
    if (!validDate(from) || !validDate(to) || from < min || to > max || from > to) {
      return json(response, 400, { error: 'Choose an ordered date range within the dataset.' });
    }
    return json(response, 200, {
      services, min, max, usage: summarize(data, services, { from, to, service }),
      quality: { duplicates: data.duplicates, conflicts: data.conflicts },
    });
  }
  const file = files.get(url.pathname);
  if (!file) return json(response, 404, { error: 'Page not found.' });
  response.writeHead(200, { 'Content-Type': file[0] + '; charset=utf-8' });
  response.end(file[1]);
});

server.listen(Number(process.env.PORT ?? 3000), '127.0.0.1', () => {
  console.log('Service usage dashboard: http://127.0.0.1:' + server.address().port);
});
