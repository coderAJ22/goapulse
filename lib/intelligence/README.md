# PlacePulse Intelligence

Turns zone, incident and facility data into an explainable pressure score, calmer alternatives, incident suggestions and before/after comparisons. All of that is rule-based. Only the optional visitor assistant calls an AI model, and it reads scores without changing them.

> The weights and thresholds are prototype assumptions, not calibrated values. The Goa data is simulated and marked `is_demo: true`.

## Pressure score

| Signal | Weight | How it is measured |
| --- | --- | --- |
| Visitors | 40% | Visitors / recommended capacity, reaching the maximum at 150% |
| Incidents | 25% | Active incidents weighted by severity; repeat reports of one event count once |
| Facilities | 20% | Degraded or offline facilities / facilities with a known status |
| Traffic | 15% | Access congestion index, 0 to 1 |

Bands: low 0-29, moderate 30-49, elevated 50-69, high 70-84, critical 85+. A missing signal is left out and the other weights are rescaled.

**The latest row in `pressure_snapshots` is the current score everywhere.** While the app runs, the demo simulation rewrites each zone's current row every minute from its open incidents, its facilities and simulated visitors, so resolving a report lowers the score within a minute. A score staff save with `POST /api/intelligence/pressure` and `persist: true` stays current for 30 minutes.

Weather from Open-Meteo is shown beside the score and never changes it. If the service is unavailable, `weather` is `null`.

## Endpoints

All use the standard envelope. `destination` defaults to `NEXT_PUBLIC_DEFAULT_DESTINATION`. `zone` accepts a slug or id.

| Method and path | Access | Parameters |
| --- | --- | --- |
| `GET /api/intelligence/zones` | Public; staff also get `operations` | `destination`, `zone` |
| `GET /api/intelligence/overview` (new) | Public; staff also get `operations` | `destination` |
| `GET /api/intelligence/pressure/[zoneId]` (new) | Public; staff also get `operations` | |
| `GET /api/intelligence/outlook` (new) | Public; staff also get `operations` | `destination`, `zone` |
| `GET /api/intelligence/redirect` (new) | Public | `from`, `to`, `share` (1 to 50, default 20), `destination` |
| `POST /api/intelligence/pressure` | authority, admin | `{ zone_id, occupancy_ratio?, traffic_index?, persist? }` or `{ signals }` for a what-if |
| `GET /api/intelligence/recommendations` | Public for `tourist`; authority, admin for `authority` | `destination`, `zone`, `place`, `audience`, `status`, `limit` |
| `POST /api/intelligence/classify-incident` | Signed in; authority, admin for stored incidents | `{ title, description }` or `{ incident_id, persist? }` |
| `GET /api/analytics/pressure-trends` | authority, admin | `destination`, `zone`, `hours`, `interval` (minutes) |
| `GET /api/analytics/interventions` | authority, admin | `destination`, `zone`, `days` |

The endpoints marked "new" are not in `docs/API_CONTRACTS.md` yet.

### Notes for Explore

- `data.zones[].snapshot` is a full `PressureSnapshot` row, so it fits `PressurePanel` as is.
- `data.recommendations[]` extends the `Recommendation` type, so it fits `AlternativesPanel`. Use `?place=<id>` on a place page.

### Notes for Command

- `data.points` from `pressure-trends` goes straight into Recharts: `time` on the x-axis and one line per zone slug.
- Set `tasks.recommendation_id` only when `is_persisted` is `true`. Other recommendation ids are not database ids.
- Setting a stored recommendation to `accepted` or `dismissed` hides the matching suggestion.
- Show the `caveat` with every intervention outcome.

## Visitor assistant

The "Ask anything" button on `/intelligence` opens a chat (`assistant/`) that runs on Groq's free plan with `openai/gpt-oss-120b`. The model is not trained on our data: it reads the current database through read-only lookups (zones, places, place details, facilities, usual busy hours, distances, calmer alternatives) and can use a web search, which runs as a separate request to `openai/gpt-oss-20b`. Lookups always use the public view, so staff data never reaches the chat.

- **Setup:** create a key at https://console.groq.com and put `GROQ_API_KEY=...` in `.env.local`, never in git. Restart the app afterwards.
- **Without the AI** (no key, no quota or no internet), `built-in-answers.ts` answers common crowd, place, facility and distance questions by fixed rules, and the panel labels them.
- **Endpoint:** `POST /api/intelligence/chat` (public, JSON) with `{ messages, zone? }`. It answers with one `AssistantEvent` per line. Errors before the answer starts use the standard envelope.
- **Limits:** 500 characters a question, 15 questions per visitor in 10 minutes and 200 an hour overall, counted in memory. Groq's own limits are lower; see https://console.groq.com/docs/rate-limits.
- **Privacy:** questions, recent chat and lookup results go to Groq. The app stores no chats.
- **Web answers** are current, but the crowd readings stay simulated.

## Everyday wording

`plain-language.ts` turns finished readings into comparisons for visitors. It is fixed rules, not AI, and never feeds back into the score. `/zones`, `/outlook` and `/pressure/[zoneId]` add it to each zone as `plain_language`; `/overview` adds it to `busiest_zone` and `calmest_zone`. All earlier fields are unchanged.

| Field | Example |
| --- | --- |
| `headline` | "Crowded, so expect queues" |
| `analogy` | "Like a packed sunset viewpoint", one per level |
| `signals[]` | `{ key, label, text }`; `text` is `null` without a reading |
| `comparison.across_zones` | "About 4× as full as South Coast Calm" |
| `comparison.versus_usual` | `{ text, difference, usual_score, basis, readings_used }` |
| `tip` | "For a calmer trip, visit before 10:00, when it is usually calmer, or drive ~30 min north to Mandrem Beach." |
| `basis` | Data origin, confidence and limits. Show it wherever you show the wording. |

- "× as full" divides visitors per recommended capacity. Dividing one score by another would mean nothing.
- "Usual" is the average within an hour of the same time of day over the past 7 days, leaving out the last 12 hours. With too few of those it uses the average of the whole week.
- The tip comes from the same history and from the alternatives below.
- 50 people per tour bus, extra travel minutes, and drive times (straight line × 1.4 at 35 km/h) are rules of thumb. Label them as rough.

## Alternatives

Suggestions appear for places in zones at 50 or above. They must be flagged `is_alternative_candidate`, sit in another zone below 50, be at least 10 points calmer and be within 80 km in a straight line. Suitability is 40% lower pressure, 25% similarity, 20% distance and 15% working facilities.

## Short-term outlook

Continues the change between the last two readings (at least an hour apart) for 3 hours. The range shows where the score lands if the fastest recent fall or rise repeats. Level changes are reported only within 6 hours. It needs 3 readings from the last 12 hours, gives no estimate when the latest is over 6 hours old, and its confidence is always low.

## Redirect simulator

Moves a share of one zone's visitors to another and rescores both. Incidents, facilities and traffic stay the same, and nothing is saved. It warns when the receiving zone would pass 100% of its recommended capacity or reach a score of 50, and gives the largest share that avoids both.

## Page

`/intelligence` leads with the everyday wording. Scores, factor points, the formula, raw signals and the outlook chart are under "Show technical breakdown", and the simulator has the same panel. It needs no sign-in and never requests staff data. It is not in the shared navigation, which Member 4 owns.

## Demo data

`demo/` builds the local dataset on first start. Everything in it is marked as demo data.

- **`goa-dataset.ts`** adds 4 zones, 10 places and 18 facilities to `database/seed.sql`, plus two weeks of reports with the field tasks that closed them. The places are real with approximate positions; capacities, facility states and reports are invented. It is the same on every laptop, apart from times, which are relative to the first start.
- **`visitor-model.ts`** simulates visitors and traffic by zone, hour and weekday. Incident load and facility strain are not simulated separately: they come from the reports and facilities in the database.
- **`live-readings.ts`** updates the current reading every minute, adds one history row per hour, and fills in hours missed while the app was closed (up to 14 days). Set `DEMO_LIVE_READINGS=off` to stop it.

Before presenting, run `npm run db:reset -- --yes` with the app stopped, so open reports look recent. Scores follow the time of day in Goa: beaches peak around 6 pm, heritage around 11 am, and everything is quiet at night. Check the numbers shortly before you speak.

### Suggested walkthrough

1. **What is happening?** Open `/intelligence`. North Coast Hub usually leads. Read the everyday view first, then open "Show technical breakdown" to show the exact calculation.
2. **Ask "what if?"** Move 20% of its visitors to a calm zone, then raise the share until the page warns.
3. **Report a problem.** Sign in as the tourist and report overflowing bins at Candolim Beach.
4. **Act on it.** As the authority, open `/command`, create a task for the report and assign Demo Field Crew (North). As that worker, open `/field`, start it and submit a photo. Approve it in Command and resolve the report.
5. **See the effect.** Within about a minute, Candolim & Aguada's incident load falls in `/intelligence`.
6. **Did it help?** `GET /api/analytics/interventions` compares pressure before and after each finished task. The demo rows show how the comparison works, not evidence that it works in reality.

## Tests

`npm test` needs Node 22.18 or later. On older Node 22 versions:

```powershell
node --experimental-strip-types --test (Get-ChildItem tests\*.test.ts | ForEach-Object FullName)
```

## Limitations

- Incident rules understand English keywords only.
- Distances are straight lines, not travel times.
- Outcomes compare averages and cannot show cause.
- There is no live visitor or traffic feed.
