# Safe AI · Service Usage Dashboard

A full-stack take-home for an operations lead reviewing 30 days of traffic across eight services. The dashboard answers a morning question: **Which service should I investigate first?**

In the supplied data, **`search` is the first place to look**. Its error rate rose from **0.84% to 2.70%** from October 17–23 to October 24–30, 2026. Select **View service** on the callout to see its daily trend and request totals.

## Quick start

**Prerequisite** · Node.js 22 or newer. No dependency installation is required.

From the repository root, run:

```sh
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

## What to check

1. Open the dashboard. The full snapshot shows **44,229,319 requests**, **167,518 failed requests**, and a **0.38% error rate**.
2. Select **View service** on the callout. The dashboard switches to `search` and keeps the date range.
3. Select `web-gateway` and set both dates to October 19. The error rate displays a dash, and the daily data table shows **0/1 services reported**.

The error rate is total errors divided by total requests for the selected period. The alert compares the final seven days of the selected range with the preceding seven days and ranks increases by percentage points. A service needs observations on all 14 days to qualify. The chart leaves gaps on incomplete days, while the totals use available observations.

## Data handling

The supplied fixture is kept in [data/service-usage.json](data/service-usage.json). The API starts with 241 records and uses 239 observations after normalization.

| Finding | Decision |
| --- | --- |
| Identical `payments-api` records on October 12 | Count the observation once. |
| Conflicting `payments-api` and `Payments-API` records on October 19 | Group by date, normalized service name, and region. Keep the uniquely canonical record and exclude the conflicting one. If there is no unique canonical record, exclude the group. |
| Missing `web-gateway` observation on October 19 | Keep the gap visible and exclude this service from the affected weekly comparison. The fixture does not establish which service the conflicting record belongs to. |
| Two missing p95 values and one negative cost | Preserve the supplied values. These rows still contribute valid request and failure counts. |

## Implementation and tests

- [server.js](server.js) serves the page and `GET /api/usage` on one local port.
- [usage.js](usage.js) normalizes the fixture and computes totals, coverage, and weekly comparisons.
- [public/](public/) contains the browser UI, which fetches the API for each filter change.

Try the [filtered API response](http://127.0.0.1:3000/api/usage?service=search&from=2026-10-24&to=2026-10-30) while the app is running. The endpoint accepts optional `service`, `from`, and `to` parameters. Dates are inclusive (`YYYY-MM-DD`). Invalid filters return HTTP 400.

```sh
npm test
```

The two tests cover duplicate and conflict handling regardless of input order, missing daily observations, aggregated error rate, and eligibility for the weekly alert. The optional date filter and automatic callout are included. Text search was left out of the take-home scope.

## One thing I’d change

I’d add an ingestion-time reconciliation report for the data owner. It would surface conflicting records and missing service-days together so the owner could confirm the October 19 observation and correct it at the source.
