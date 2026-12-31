# PlacePulse Intelligence

Turns zone, incident and facility data into an explainable pressure score, calmer alternatives, incident suggestions and before/after comparisons. Everything is rule-based; no AI model is called.

> The weights and thresholds are prototype assumptions, not calibrated values. The Goa data is simulated and marked `is_demo: true`.

## Pressure score

| Signal | Weight | How it is measured |
| --- | --- | --- |
| Visitors | 40% | Visitors / recommended capacity, reaching the maximum at 150% |
| Incidents | 25% | Active incidents weighted by severity; repeat reports of one event count once |
| Facilities | 20% | Degraded or offline facilities / facilities with a known status |
| Traffic | 15% | Access congestion index, 0 to 1 |

Bands: low 0-29, moderate 30-49, elevated 50-69, high 70-84, critical 85+. A missing signal is left out and the other weights are rescaled.

**The latest row in `pressure_snapshots` is the current score everywhere.** New incidents or facility changes affect it only when staff call `POST /api/intelligence/pressure` with `persist: true`. Visitor and traffic values carry over from the last snapshot because there is no live feed; the response warns when they are over 6 hours old.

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

## Alternatives

Suggestions appear for places in zones at 50 or above. They must be flagged `is_alternative_candidate`, sit in another zone below 50, be at least 10 points calmer and be within 80 km in a straight line. Suitability is 40% lower pressure, 25% similarity, 20% distance and 15% working facilities.

## Short-term outlook

Continues the change between the last two readings (at least an hour apart) for 3 hours. The range shows where the score lands if the fastest recent fall or rise repeats. Level changes are reported only within 6 hours. It needs 3 readings from the last 12 hours, gives no estimate when the latest is over 6 hours old, and its confidence is always low.

## Redirect simulator

Moves a share of one zone's visitors to another and rescores both. Incidents, facilities and traffic stay the same, and nothing is saved. It warns when the receiving zone would pass 100% of its recommended capacity or reach a score of 50, and gives the largest share that avoids both.

## Page

There is no separate Intelligence page; `/intelligence` redirects to Command. Intelligence shows up where people work:

- **Command:** "What to do now" on the overview, priorities and suggested responses on incidents, pre-filled task forms, zone conditions on tasks and the map, and the outlook and redirect simulator under Analytics.
- **Field:** current conditions on each assignment, with a message to tell visitors.
- **Explore:** "Before you go" on each place page.

All of it reads `GET /api/intelligence/briefing?destination=` (rules in `briefing.ts`, no AI). Visitors get zone wording only; signed-in staff also get actions. The walkthrough below predates this change where it mentions the page.

## Demo

### Prepare

Run this shortly before presenting, because readings count as stale after 6 hours. The first command only reports what would change. The second deletes rows marked `is_demo` and reloads `supabase/seed.sql`.

```powershell
node --env-file=.env.local --experimental-strip-types lib/intelligence/demo/refresh-demo.ts
node --env-file=.env.local --experimental-strip-types lib/intelligence/demo/refresh-demo.ts --confirm <project-ref>
```

To keep the readings moving during the demo, leave this running in a second terminal. It updates each zone's current demo reading every minute, and `/intelligence` picks up changes within 30 seconds. Other pages show them on reload.

```powershell
node --env-file=.env.local --experimental-strip-types lib/intelligence/demo/live-demo.ts --confirm <project-ref>
```

Visitors and traffic drift by up to 12% and 0.08 around the seeded values, so scores move a few points and will not match the walkthrough numbers below exactly. Stop it and refresh again to get those back. After a long pause, such as the laptop sleeping, refresh first and then restart it.

Staff steps need an authority account; see `supabase/DEMO_ROLES.md`.

### Suggested walkthrough

1. **What is happening?** `GET /api/intelligence/zones`: North Coast Hub leads at 74 (high) and South Coast Calm is at 18. Open `factors` to show why.
2. **Help a visitor.** `GET /api/intelligence/recommendations?place=33333333-3333-3333-3333-000000000001`: Baga Beach visitors are pointed to Benaulim, with reasons.
3. **Help the authority.** `GET /api/intelligence/recommendations?audience=authority`: crews, traffic control and facility repairs in priority order.
4. **Spot a repeat report.** `POST /api/intelligence/classify-incident` with `{ "incident_id": "77777777-7777-7777-7777-000000000002" }`: classified as waste and matched to a report 31 m away.
5. **Show it on screen.** Open `/intelligence`. Moving 20% from North Coast Hub to South Coast Calm changes them from 74 to 68 and 18 to 33. At 30% the page warns that South Coast Calm would be at 119% of capacity.
6. **Ask "what if?"** `POST /api/intelligence/pressure` with `{ "zone_id": "22222222-2222-2222-2222-000000000001", "occupancy_ratio": 1.45 }`: the score rises to 78 and nothing is saved.
7. **Did it help?** `GET /api/analytics/interventions`: the average went from 78 to 74 after the Baga cleanup, but other zones fell by a similar amount, so the result is "no clear change".

Recalculating without changes moves the seeded scores (North Coast Hub 74 to 71, Anjuna-Chapora 54 to 65), because the seed's incident and facility values were written by hand rather than derived from its rows.

## Tests

`npm test` needs Node 22.18 or later. On older Node 22 versions:

```powershell
node --experimental-strip-types --test tests/live-reading.test.ts tests/outlook-redirect.test.ts tests/intelligence.test.ts tests/pressure-engine.test.ts tests/incident-duplicates.test.ts
```

## Limitations

- Incident rules understand English keywords only.
- Distances are straight lines, not travel times.
- Outcomes compare averages and cannot show cause.
- There is no live visitor or traffic feed.
