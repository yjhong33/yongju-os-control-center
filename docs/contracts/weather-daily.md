# Daily weather — Implemented (WEATHER-DAILY-01)

`GET /api/weather/daily?from=YYYY-MM-DD&to=YYYY-MM-DD` requires the existing OIDC session.
Both inclusive KST dates are required, real dates >=1940-01-01, ordered and at most 62 days. Unknown/duplicate query keys: 400 invalid_contract.
200 `{ "ok":true, "location":{"label":"Seoul"}, "days":[{"date":"2026-11-19","code":3,"tempMax":15,"tempMin":5,"precipitationMm":0}] }`.
Days are ascending. Today and future days are omitted (no request and no immutable cache entry); absent/incomplete closed-day provider data is negatively cached and omitted.
No saved owner location: 404 weather_location_missing. Anonymous: 401 unauthenticated before DB access. Another owner's location/cache is never read.
503 weather_unavailable/storage_unavailable/weather_daily_pending; upstream rate limit: 429 rate_limited. Response is private, no-store; errors never include upstream bodies.

## Provider, free-use evidence and limitations

Same Open-Meteo provider as current weather, fixed keyless public endpoints only:

- Closed days >= KST today-5: `https://api.open-meteo.com/v1/forecast` with start_date/end_date.
- Earlier days: `https://archive-api.open-meteo.com/v1/archive` with start_date/end_date.
- Both use latitude/longitude from the owner's saved setting, `timezone=Asia/Seoul`, and daily weather_code, temperature_2m_max, temperature_2m_min, precipitation_sum. User IDs, journals, check records and titles are never sent.
- Recent closed days are model data; old days use archive/reanalysis. Values are not guaranteed to be station observations or final corrected measurements.

Official source checked at commit `d46beaf363a43b67e975ef5510f2c09388f00c4e`:

- [README](https://github.com/open-meteo/open-meteo/blob/d46beaf363a43b67e975ef5510f2c09388f00c4e/README.md): free non-commercial use, no API key, 80 years Historical Weather API, CC BY 4.0 data.
- [Free quotas](https://github.com/open-meteo/open-meteo/blob/d46beaf363a43b67e975ef5510f2c09388f00c4e/docs/api-rate-limiting.md): 600 weighted calls/minute, 5,000/hour, 10,000/day. Shared outbound-IP quotas can cause 429; free availability is not guaranteed.
- [Routes](https://github.com/open-meteo/open-meteo/blob/d46beaf363a43b67e975ef5510f2c09388f00c4e/Sources/App/routes.swift) and [controller](https://github.com/open-meteo/open-meteo/blob/d46beaf363a43b67e975ef5510f2c09388f00c4e/Sources/App/Controllers/ForecastapiController.swift) implement archive and forecast hosts; forecast start range is the previous 93 days, archive begins in 1940.
- Reference docs: https://open-meteo.com/en/docs/historical-weather-api and https://open-meteo.com/en/pricing . Direct website access was blocked by the environment's network policy; the official GitHub source above supplied the evidence. No production/provider weather request was performed in validation.

This implementation assumes this private personal OS uses the **non-commercial free API**. There is no customer endpoint, key, subscription, paid fallback or automatic upgrade. Commercial deployment needs a separate licensing decision; no such change is made here. Frontend must retain Open-Meteo / CC BY 4.0 attribution when displaying daily results.

## Immutable cache and concurrency

`weather_daily(user_id,date,location_version,payload,fetched_at)` has a composite primary key.
Existing successful/negative-cache rows are never fetched or rewritten. Location changes retain the previous revision and use a new key.
Consecutive uncached dates using one provider endpoint are fetched as a single range; cached holes split ranges so cached dates are never fetched incidentally.
A durable unique row with SQL NULL payload claims each missing date before the request. Concurrent callers return 503 weather_daily_pending rather than duplicate the provider request. Completed payload JSON `null` is the negative cache, distinct from SQL NULL.
There is no automatic network retry. On an explicit fetch/validation failure, only this request's still-NULL claims are removed, allowing a later caller to retry; previously completed groups stay cached. A process crash before completion can leave a pending claim: it deliberately does not expire/re-fetch automatically, to prevent duplicate requests. Operator inspection/repair of an abandoned claim is separate from this task. Exactly-once network delivery cannot be guaranteed after an indeterminate transport failure; successful persisted dates are never re-requested.

## Migration / frontend handoff

Additive `0034_weather_daily.sql`, schema and Drizzle metadata. Branch stacks on CAL-CHECK-01's `0033_calendar_event_checks.sql` so migration numbering is conflict-free. **Remote application of 0033 then 0034 is required and was not executed.**
Rollback: disable the new GET and retain cache rows. Frontend remains unchanged; Claude can use this one request for weather icons/patterns after approved migration and merge.
Tests: weather-daily.test.mjs covers cached/overlapping dates, location revisions, recent endpoint, today omission, date limits, missing location, 401, failure cleanup and concurrent claims. migration-metadata.test.mjs covers additive schema metadata.
