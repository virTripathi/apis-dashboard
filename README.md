# Service health

A daily review of eight services from 1–30 October 2026. On the last day, search accounted for 9,911 of 12,884 errors. Select **search** to see its error rate climb from 1.28% on 23 October to 3.59% on 30 October.

## Run locally

With Node 24 installed through nvm, run from the repository root.

```sh
source ~/.nvm/nvm.sh && nvm use 24 && npm ci && npm run dev
```

Open [the dashboard](http://127.0.0.1:5173) or inspect [the API response](http://127.0.0.1:5173/api/usage). The Node process serves both the JSON API and the React page through Vite in development. The app uses the supplied local snapshot.

Run `npm test` for the data checks and `npm run build` to type-check the project and build the client.

## Reading the dashboard

- **Requests** show daily traffic. The overview ranks services by error count so the largest contributor appears first.
- **Error rate** divides total errors by total requests. The change in percentage points (pp) compares the latest day with the prior seven days combined. Hover over the chart or focus it and use arrow keys to inspect a day.
- **Highest P95 latency** identifies the largest reported service P95. Computing a combined percentile would require latency distributions. Selecting a service shows its own P95.

## Data handling

Of 241 source rows, 238 are usable. The API counts the duplicate payments row on 12 October once. On 19 October two payments rows disagree after case normalization, and web-gateway is absent. Both conflicting rows are excluded. The overall trend has a gap that day. No records are reassigned or filled with zeros.

Two missing P95 values leave request and error counts intact. The negative search cost remains unchanged in the source file. Cost is outside the dashboard metrics. See [architecture and data decisions](ARCHITECTURE.md) for details.

## What I would change

The browser receives the full history once for instant filtering. If the history grew enough to slow the first load, I would move the pure summary functions behind the API and return only the requested view.
