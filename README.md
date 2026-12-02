# Service usage dashboard

A morning view for an operations lead reviewing 30 days of traffic and failures across eight services. The default view covers October 1–30, 2026. Start with the error-rate callout, then use the service and date filters to investigate.

## Run locally

With Node.js 22 or newer, run this from the repository root. There are no dependencies to install.

```sh
npm start
```

Open http://127.0.0.1:3000. Run the two data tests with `npm test`.

## How it works

`GET /api/usage` serves the available filters, headline totals, daily observations, coverage and the worsening-service callout. It accepts optional `service`, `from` and `to` parameters. Dates are inclusive and use YYYY-MM-DD. Invalid filters return HTTP 400. The page uses the same API for the initial view and filtered views.

- Requests and failed requests sum the available observations. Error rate divides total errors by total requests. If no requests were observed, the rate is unavailable.
- The chart leaves a gap when a day is missing a service in the current view. The daily table shows coverage and any observed values, and the summary displays the missing service-day count.
- The callout ranks positive error-rate changes in percentage points for the seven days ending on the selected end date versus the preceding seven days. Both weeks must fall inside the selected range and have data for each of the seven days. In the full view, search rose from 0.84% to 2.70%.

## Data decisions

The original assessment fixture lives in `data/service-usage.json`. Normalization groups by date, lowercased and trimmed service name, and region. It removes the identical October 12 payments record. For the October 19 payments conflict, the unique record with the canonical service spelling wins. Conflicts without a unique canonical record are excluded. October 19 still has no web-gateway observation. The resulting dataset has 239 observations. Two missing p95 values and a negative cost are preserved in the source, and the affected rows contribute their requests and errors.

## One thing I’d change

I’d add ingestion-time validation with a reconciliation report for the data owner. The October 19 conflict needs confirmation from the source before anyone can restore the missing observation or correct the conflicting service name.
