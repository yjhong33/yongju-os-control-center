# Daily weather — WEATHER-DAILY-01 / WEATHER-DAILY-02

`GET /api/weather/daily?from=YYYY-MM-DD&to=YYYY-MM-DD` requires the existing OIDC session.
Both inclusive KST dates are required, real dates >=1940-01-01, ordered and at most 62 days. Unknown/duplicate query keys: 400 invalid_contract.
200 `{ "ok":true, "location":{"label":"Seoul"}, "days":[{"date":"2026-11-19","code":3,"tempMax":15,"tempMin":5,"precipitationMm":0,"sunshineHours":6.5,"daylightHours":10.2,"cloudCoverMean":40,"precipitationHours":0.5}] }`.
Days are ascending. Today and future days are omitted (no request and no immutable cache entry); absent/incomplete closed-day provider data is negatively cached and omitted.
No saved owner location: 404 weather_location_missing. Anonymous: 401 unauthenticated before DB access. Another owner's location/cache is never read.
503 weather_unavailable/storage_unavailable/weather_daily_pending; upstream rate limit: 429 rate_limited. Response is private, no-store; errors never include upstream bodies.

## Provider, free-use evidence and limitations

Same Open-Meteo provider as current weather, fixed keyless public endpoints only:

- Closed days >= KST today-5: `https://api.open-meteo.com/v1/forecast` with start_date/end_date.
- Earlier days: `https://archive-api.open-meteo.com/v1/archive` with start_date/end_date.
- Both use latitude/longitude from the owner's saved setting, `timezone=Asia/Seoul`, and daily weather_code, temperature_2m_max, temperature_2m_min, precipitation_sum, sunshine_duration, daylight_duration, cloud_cover_mean, precipitation_hours. User IDs, journals, check records and titles are never sent.
- Recent closed days are model data; old days use archive/reanalysis. Values are not guaranteed to be station observations or final corrected measurements.

Official source checked at commit `d46beaf363a43b67e975ef5510f2c09388f00c4e`:

- [README](https://github.com/open-meteo/open-meteo/blob/d46beaf363a43b67e975ef5510f2c09388f00c4e/README.md): free non-commercial use, no API key, 80 years Historical Weather API, CC BY 4.0 data.
- [Free quotas](https://github.com/open-meteo/open-meteo/blob/d46beaf363a43b67e975ef5510f2c09388f00c4e/docs/api-rate-limiting.md): 600 weighted calls/minute, 5,000/hour, 10,000/day. Shared outbound-IP quotas can cause 429; free availability is not guaranteed.
- [Routes](https://github.com/open-meteo/open-meteo/blob/d46beaf363a43b67e975ef5510f2c09388f00c4e/Sources/App/routes.swift) and [controller](https://github.com/open-meteo/open-meteo/blob/d46beaf363a43b67e975ef5510f2c09388f00c4e/Sources/App/Controllers/ForecastapiController.swift) implement archive and forecast hosts; forecast start range is the previous 93 days, archive begins in 1940.
- Reference docs: https://open-meteo.com/en/docs/historical-weather-api and https://open-meteo.com/en/pricing . Direct website access was blocked by the environment's network policy; the official GitHub source above supplied the evidence. WEATHER-DAILY-02 attempted one public archive probe with synthetic coordinates; it returned HTTP 403, so live provider values were not verified. No production DB location was used.

This implementation assumes this private personal OS uses the **non-commercial free API**. There is no customer endpoint, key, subscription, paid fallback or automatic upgrade. Commercial deployment needs a separate licensing decision; no such change is made here. Frontend must retain Open-Meteo / CC BY 4.0 attribution when displaying daily results.

## Immutable cache and concurrency

`weather_daily(user_id,date,location_version,payload,fetched_at)` has a composite primary key.
Completed v2 successful/negative rows are never fetched or rewritten. Location changes retain the previous revision and use a new key.
Consecutive claimed dates using one provider endpoint are fetched as a single range; cached holes split ranges so completed dates are never fetched incidentally.
A durable unique row with SQL NULL payload claims each missing date before the request. Concurrent callers return 503 weather_daily_pending rather than duplicate the provider request.

Payload schema is internal: positive v2 rows contain the public day fields plus `v:2`; negative v2 rows contain `{v:2,data:null}`. Legacy unversioned rows, JSON null and explicit v:1 rows are upgraded once per owner/date/location revision. A compare-and-swap UPDATE of the exact old payload claims the enrichment, storing v:2 and state pending before calling the provider. Existing five fields remain unchanged even if the provider revised them; only the four new fields are enriched. Internal v/state/data are not returned by the API.
A failed legacy enrichment records v:2/state upgrade_failed, retains original observations and stores null extras; the failing request reports its normal error, later reads do not retry. A negative legacy result is also enriched at most once. This deliberately prefers bounded requests over eventual enrichment; null extras alone never trigger a refresh.

There is no automatic network retry. On explicit failure, fresh misses retain WEATHER-DAILY-01 behavior: only this request's still-NULL claims are removed, permitting a later call. Completed groups are preserved by guarded writes. A crash can leave SQL NULL or a v2 pending marker; neither automatically expires. Operator inspection/repair is separate. Exactly-once network delivery cannot be guaranteed after an indeterminate transport failure.

## Additional measurements and recommended classification

The original date/code/tempMax/tempMin/precipitationMm fields, order and units are unchanged. Four fields are appended in this order:

| Field | Source | Conversion |
| --- | --- | --- |
| sunshineHours | sunshine_duration | seconds / 3600, rounded to one decimal |
| daylightHours | daylight_duration | seconds / 3600, rounded to one decimal |
| cloudCoverMean | cloud_cover_mean | percent, rounded integer |
| precipitationHours | precipitation_hours | hours, provider precision retained |

Absent/null, malformed arrays, non-finite or out-of-range optional values become null without dropping a valid core observation. Zero remains zero. Durations accept 0–86400 seconds, cloud cover 0–100%, precipitation duration 0–24 hours.

All four variables are supported for both endpoint paths in the pinned official implementation: [daily enum/aggregation](https://github.com/open-meteo/open-meteo/blob/d46beaf363a43b67e975ef5510f2c09388f00c4e/Sources/App/Controllers/VariableDaily.swift) lists all four; the shared [forecast/archive controller](https://github.com/open-meteo/open-meteo/blob/d46beaf363a43b67e975ef5510f2c09388f00c4e/Sources/App/Controllers/ForecastapiController.swift) computes daylight duration specially. [Hourly derivation](https://github.com/open-meteo/open-meteo/blob/d46beaf363a43b67e975ef5510f2c09388f00c4e/Sources/App/Controllers/VariableHourly.swift) computes sunshine from direct radiation; [ERA5 variables](https://github.com/open-meteo/open-meteo/blob/d46beaf363a43b67e975ef5510f2c09388f00c4e/Sources/App/Era5/Era5Variables.swift) include cloud cover and direct radiation. No variable is intentionally omitted for archive. Availability still depends on model/date; unavailable measurements return null. Source support does not establish that every historical day has values.

Frontend recommendation, applied in priority order (no server classification is added):

1. Rain/snow when precipitationMm >= 1; precipitationHours >= 1 is auxiliary context. It must not alone turn trace precipitation into rain/snow. Existing code can distinguish snow.
2. Clear when daylightHours > 0 and sunshineHours/daylightHours >= 0.5, or available cloudCoverMean <= 40.
3. Otherwise cloudy. If both sunshine ratio and cloud cover are unavailable, the UI may show unknown rather than infer sunshine from the daily worst-weather code.


## Migration / frontend handoff

WEATHER-DAILY-01 introduced additive `0034_weather_daily.sql`, schema and Drizzle metadata after CAL-CHECK-01's `0033_calendar_event_checks.sql`. Existing schema prerequisites remain; their remote application status was not checked or changed by WEATHER-DAILY-02.
WEATHER-DAILY-02 needs no additional migration: versioning lives inside payload. Rollback: disable the GET or retain a v2-aware reader; older readers do not understand v2 negative/pending markers. Retain cache rows. Frontend remains unchanged; Claude can use this one request for weather icons/patterns after approved migration and merge.
Tests: weather-daily.test.mjs covers cached/overlapping dates, location revisions, recent endpoint, today omission, date limits, missing location, 401, failure cleanup and concurrent claims. migration-metadata.test.mjs covers additive schema metadata.

WEATHER-DAILY-02 tests additionally cover both endpoint variable lists, unit/precision/null handling, original field order and values, legacy positive/negative upgrade exactly once, atomic concurrent upgrade, failed upgrade consumption and empty-provider preservation. Claude can switch classification after merge using the new measurements; no UI is changed here.
