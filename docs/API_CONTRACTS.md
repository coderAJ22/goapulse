# PlacePulse — Shared API Contracts

All API endpoints live under `app/api/` in this single Next.js application and use helpers from `lib/utils/api-response.ts`.

---

## Standard Response Envelope

### Success Response
```json
{
  "success": true,
  "data": {},
  "message": "Request completed",
  "meta": {
    "timestamp": "2026-12-27T12:00:00.000Z",
    "source": "demo",
    "confidence": "low"
  }
}
```

### Error Response
```json
{
  "success": false,
  "data": null,
  "message": "Human-readable explanation",
  "error": {
    "code": "VALIDATION_ERROR",
    "details": {}
  },
  "meta": {
    "timestamp": "2026-12-27T12:00:00.000Z"
  }
}
```

Standard `error.code` values: `BAD_REQUEST`, `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `SERVICE_UNAVAILABLE`, `INTERNAL_ERROR`.

---

## Endpoint Groups & Ownership

> **Implemented today:** only `GET /api/health`. All other routes below are the agreed contract to be built by their owning members.

### 0. System (Owner: Member 4)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | App status & configuration check |

### 1. Authentication (Owner: Member 4)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/auth/me` | Required | Return current user + `profiles` row |
| `POST` | `/api/auth/signout` | Required | Clear session cookies |
| `PATCH` | `/api/auth/profile` | Required | Update own `full_name`, `phone`, `avatar_url` (never `role`) |

**Local platform routes**

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/signin` | Public | `{ email, password }`; sets the session cookie |
| `POST` | `/api/auth/signup` | Public | `{ email, password, full_name? }`; always a tourist |
| `GET` | `/api/zones` | Public | Every active zone |
| `GET` | `/api/command/workspace?destination=<id>` | authority, admin | Zones, facilities, places and field workers |
| `GET` | `/api/command/stored?destination=<id>` | authority, admin | Saved readings and advice, used if Intelligence fails |
| `POST` | `/api/tasks/[id]/photo` | Assigned worker, authority, admin | Form field `photo`; returns the path for the evidence request |
| `GET` | `/api/files/[bucket]/[...path]` | By file access rules | Opens an uploaded file |

### 2. Destinations (Owner: Member 4)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/destinations` | Public | List active destinations (`?includeDemo=true`) |
| `GET` | `/api/destinations/[slug]` | Public | Destination details, zones, and latest zone pressure |
| `GET` | `/api/destinations/[slug]/zones` | Public | Zones + latest `pressure_snapshots` for a destination |

### 3. Places (Owner: Member 4, consumed by Member 1)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/places` | Public | Filter by `destination`, `zone`, `category`, `alternativeOnly`, `q` |
| `GET` | `/api/places/[id]` | Public | Place detail, nearby facilities, latest pressure, tourist alternatives |

### 4. Itineraries (Owner: Member 1 / backend support Member 4)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/itineraries` | Required | List current user's `saved_itineraries` |
| `POST` | `/api/itineraries` | Required | Create itinerary `{ destination_id, title, visit_date?, preferences?, stops[] }` |
| `PATCH` | `/api/itineraries/[id]` | Required (owner) | Update itinerary title/stops/notes |
| `DELETE` | `/api/itineraries/[id]` | Required (owner) | Delete itinerary |

### 5. Reports (Tourist Intake) (Owner: Member 1 → persists to `incidents`)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/reports` | Required | Tourist-facing report submission `{ destination_id, zone_id, place_id?, title, description, category, lat?, lng?, photo_url? }` — server assigns `reporter_id`, `status: 'reported'`, and optionally invokes Intelligence classification |
| `GET` | `/api/reports/mine` | Required | List reports submitted by the signed-in tourist |

### 6. Incidents (Authority Operations) (Owner: Member 3 / backend Member 4)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/incidents` | `authority \| field_worker \| admin` | Filter by `destination`, `zone`, `status`, `severity`, `category` |
| `GET` | `/api/incidents/[id]` | Staff or reporter | Incident detail + `incident_updates` timeline |
| `PATCH` | `/api/incidents/[id]` | `authority \| admin` | Update `status`, `severity`, or add `note` (records `incident_updates` row) |

### 7. Tasks (Owner: Member 3)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/tasks` | `authority \| field_worker \| admin` | Authority sees all (filterable); field worker sees own assigned tasks |
| `POST` | `/api/tasks` | `authority \| admin` | Create & assign task `{ destination_id, zone_id, title, instructions?, priority, incident_id?, facility_id?, recommendation_id?, assigned_to?, due_at? }` |
| `GET` | `/api/tasks/[id]` | Assignee or staff | Task detail + linked incident/facility + evidence |
| `PATCH` | `/api/tasks/[id]` | Assignee (status) or `authority \| admin` | Transition status (`pending → accepted → in_progress → submitted → verified/reopened`) |

### 8. Evidence (Owner: Member 3)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/tasks/[id]/evidence` | Assigned `field_worker` or staff | Submit completion evidence `{ evidence_type, media_url?, notes?, lat?, lng? }` |
| `PATCH` | `/api/evidence/[id]/verify` | `authority \| admin` | Verify or reject evidence `{ verified: boolean, review_notes? }` |

### 9. Intelligence (Owner: Member 2)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/intelligence/pressure` | `authority \| admin` or internal | Compute deterministic `PressureScoreResult` from signals (`calculatePressureScore`) |
| `GET` | `/api/intelligence/zones` | Public (summary) / Staff (full) | Current zone pressure rankings, factor breakdowns, `source`, `confidence` |
| `GET` | `/api/intelligence/recommendations` | Public (`tourist`) / Staff (`authority`) | Filter by `destination`, `zone`, `audience` (`tourist \| authority`), `status` |
| `POST` | `/api/intelligence/classify-incident` | Authenticated / internal | Optional incident category/severity suggestion stored in `ai_classification` |

### 10. Analytics (Owner: Member 2 & Member 3)
| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/analytics/overview` | `authority \| admin` | KPI summary (active incidents, open tasks, high-pressure zones, facility health) |
| `GET` | `/api/analytics/pressure-trends` | `authority \| admin` | Time-series `pressure_snapshots` grouped by zone/interval for Recharts |
| `GET` | `/api/analytics/interventions` | `authority \| admin` | Before/after pressure comparison linked to resolved tasks |

---

## Contract Change Protocol

If you need to add or rename a field in an endpoint shared with another member:
1. Post in team chat before editing.
2. Update `docs/API_CONTRACTS.md` and `types/` in the same PR.
3. Preserve backward compatibility during the hackathon whenever possible.
