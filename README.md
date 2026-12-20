# Service health

A daily review of eight services from 1–30 October 2026. On the last day, search accounted for 9,911 of 12,884 errors. Select **search** to see its error rate climb from 1.28% on 23 October to 3.59% on 30 October.

## Run with Docker

From the repository root, with Docker and Compose v2 running, use

```sh
docker compose up
```

Open [the dashboard](http://127.0.0.1:8080) or [the API](http://127.0.0.1:8080/api/usage). The first build installs dependencies, runs the tests and builds the React client with Node 24. One container serves the client and API. Stop it with Ctrl+C. After source changes, use `docker compose up --build`.

## Run without Docker

With Node 24 installed through nvm, run from the repository root.

```sh
source ~/.nvm/nvm.sh && nvm use 24 && npm ci && npm run dev
```

Open [the dashboard](http://127.0.0.1:5173) or inspect [the API response](http://127.0.0.1:5173/api/usage). The Node process serves both the JSON API and the React page through Vite in development. The app uses the supplied local snapshot.

Run `npm test` for the data checks and `npm run build` to type-check the project and build the client.

## Reading the dashboard

The date range includes both endpoints. The overview and service ranking use the end date. Choose a metric to chart each service over the full range. For a single day, numbered points match services in the legend. Horizontal spacing keeps close values distinct. The vertical axis shows the metric. For trends, select a legend entry to highlight its line. Region and service filters apply across the page. Search matches service names case-insensitively in the table only.

Warnings identify missing or conflicting data in the selected range. The payments link opens both original JSON records. The seven-day comparison requires eight complete dates within the range.

- **Requests** show daily traffic. The overview ranks services by error count so the largest contributor appears first.
- **Error rate** divides total errors by total requests. The change in percentage points (pp) compares the latest day with the prior seven days combined. Hover over the chart or focus it and use arrow keys to inspect a day.
- **Highest P95 latency** identifies the largest reported service P95. Computing a combined percentile would require latency distributions. Selecting a service shows its own P95.

## Data handling

Of 241 source rows, 239 are used. The API counts the duplicate payments row on 12 October once. On 19 October it provisionally keeps the lowercase payments-api record (95,398 requests) because that spelling matches the other days. It flags and excludes the conflicting Payments-API record. Matching regions cannot establish which is correct.

Web-gateway has no record on 19 October. Dashed lines connect observations across a gap. Missing values never contribute to totals. The source has one region per service. The API rejects changes to that assumption to avoid misrepresenting regional coverage.

Two missing P95 values leave request and error counts intact. The negative search cost remains unchanged in the source file. Cost is outside the dashboard metrics.

## Going Forward

Hovering over the trend chart updates the legend for that day. I'd add a tooltip beside the nearest point showing the service, date and metric value. For error rate, I'd include the failed request count and total requests so the reader can judge the size of a spike without looking away from the chart. The same details should be available by tap and keyboard.

The browser receives the full history once for instant filtering. If the history grew enough to slow the first load, we can move the pure summary functions behind the API and return only the requested view.
