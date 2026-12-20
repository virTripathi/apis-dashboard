# Service usage dashboard

## UX audit and decision

The operations lead needs to decide which service to investigate first. On 30 October 2026 the overall error rate was **0.76%**, but **search** had a **3.59%** error rate and accounted for **9,911 of 12,884 errors**. A monthly summary would bury that signal.

Open on the latest date in the file. Show the date explicitly so nobody mistakes this snapshot for live monitoring. Rank services by error count to prioritize impact. This can push a small service with a high failure rate down the list, so show its rate alongside the count. Errors measure failed requests, not unique people affected.

## One screen

- Show daily requests, error rate and the highest reported service P95. Identify the service beside the latency value. Daily percentiles cannot establish a combined P95.
- Divide total errors by total requests. Compare the latest rate with the weighted rate over the prior seven complete calendar days. Express the difference in percentage points and round only for display. A zero denominator gives an unavailable rate.
- Show the full error rate trend with gaps for incomplete coverage. Keep the latest date fixed when filtering. A single service selection switches the ranked table to daily history and scopes all metrics, charts and data quality notes to that service.
- Keep missing records visible as unavailable. Report partial coverage and suppress comparisons when either period is incomplete.

## Data decisions

The supplied file has 241 rows covering 1–30 October 2026. Keep the original JSON unchanged. Assume one daily record per service and region.

| Finding | Handling |
| --- | --- |
| Identical payments-api records on 12 Oct | Count once. |
| payments-api and Payments-API on 19 Oct share a region but disagree on metrics | Trim and lowercase service names before grouping by date, service and region. Exclude both conflicting rows and report the conflict. |
| web-gateway missing on 19 Oct | Report a gap. There is insufficient evidence to reassign the mixed-case record to it. |
| Missing p95_ms for media-resize on 5 Oct and auth-api on 15 Oct | Retain valid counts. Leave latency unknown. |
| search cost_usd is −130.28 on 9 Oct | Preserve the signed value. Its meaning is unclear. Cost and latency are outside the three metrics. |

Expected result is **238 usable rows** and **6 of 8 services** on 19 October. Derive the service list and calendar from the full input before excluding conflicts. Validate dates, nonempty service and region, and integer counts with `0 ≤ errors ≤ requests`. Reject malformed input with the row and reason. Return explicit issues for known exclusions.

## Architecture

Use **Node 24, TypeScript, React and Vite** in one package. One Node process handles `GET /api/usage` and passes page requests to Vite middleware. This keeps the local assessment on one origin with one startup command. Vite middleware is for local review only.

| File | Responsibility |
| --- | --- |
| `server.ts` | Read `data/service-usage.json` on request, call the normalizer and return JSON. Own HTTP and file errors. |
| `usage.ts` | Pure transformation from unknown JSON to validated rows, service names, calendar days and issues. Export the response type. |
| `summary.ts` | Pure filtering, grouping, coverage and metric calculations shared by the headline and table. |
| `src/App.tsx` | Fetch once, own selection and request state, render the summary and table. Import the API contract as a type. |
| `src/Trend.tsx` | Render SVG trends and expose daily values by pointer or keyboard. |
| `usage.test.ts` | Exercise both pure modules with the supplied file using Node’s test runner. |

The API returns only date, service, region, requests, errors and nullable P95 per accepted row, plus the metadata above. For file, parsing or validation failures return HTTP 500 with the actual error message. The page checks HTTP status and displays the API or network error in place of metrics. Keep loading and empty results distinct.

At this size one response lets the selector update immediately. Pass data into pure functions so storage and UI can change independently. No database, state library, dependency injection container or separate shared package is needed.

## Development ground rules

- Implement only agreed scope. Audit user friction and present trade-offs before planning UX changes.
- Keep code, comments and UI copy brief. Omit decorative claims, badges and unrelated controls.
- Use real records only. Surface failures and exclusions. Never fabricate fallback values or success.
- Apply SOLID through focused modules, small contracts and explicit inputs. Keep implementations substitutable and add abstractions only where behavior varies.
- Run all tooling under Node 24.
