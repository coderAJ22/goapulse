# PlacePulse — Database Schema

**Engine:** PostgreSQL (PGlite, local)  
**Source migration:** `database/migrations/0001_initial_schema.sql`  
**Demo seed:** `database/seed.sql`  
**TypeScript mirror:** `types/database.ts`

All tables use UUID primary keys (`gen_random_uuid()`), UTC `timestamptz` timestamps, and Row Level Security (RLS). All operational tables include `destination_id` so PlacePulse scales beyond Goa without schema changes.

---

## Entity Relationship Overview

```text
destinations
  ├── zones
  │     ├── places
  │     │     └── facilities (optional place_id)
  │     ├── facilities
  │     ├── pressure_snapshots
  │     ├── incidents ── incident_updates
  │     ├── recommendations (source_place_id / suggested_place_id)
  │     └── tasks (optional incident_id / facility_id / recommendation_id)
  │           └── task_evidence
  └── saved_itineraries (user_id -> profiles)

auth.users ──1:1── profiles (role: tourist | authority | field_worker | admin)
```

---

## Core Tables (12)

### 1. `profiles`
1:1 extension of `auth.users`. Auto-created via trigger `on_auth_user_created` with safe default role `'tourist'`.
- **Key fields:** `id` (PK/FK `auth.users`), `email`, `full_name`, `role`, `phone`, `avatar_url`, `assigned_destination_id`, `assigned_zone_id`, `created_at`, `updated_at`
- **Access:** User reads/updates own profile; `authority`/`admin` read all. Role elevation must be performed by an admin or server-side setup script — never via public signup payload.

### 2. `destinations`
Top-level tourism destinations (pilot: Goa).
- **Key fields:** `id`, `slug` (unique), `name`, `region`, `country`, `description`, `center_lat`, `center_lng`, `default_zoom`, `timezone`, `is_active`, `is_demo`, `created_at`, `updated_at`
- **Access:** Public read where `is_active = true`; admin/server writes.

### 3. `zones`
Operational sub-regions inside a destination used for pressure analysis and task dispatch.
- **Key fields:** `id`, `destination_id` (FK), `slug` (unique per destination), `name`, `zone_type`, `description`, `center_lat`, `center_lng`, `boundary_geojson` (jsonb), `recommended_capacity`, `is_active`, `created_at`, `updated_at`
- **Index:** `(destination_id)`
- **Access:** Public read where `is_active = true`.

### 4. `places`
Tourist-discoverable points of interest (beaches, heritage sites, viewpoints, etc.).
- **Key fields:** `id`, `destination_id` (FK), `zone_id` (FK), `slug` (unique per destination), `name`, `category`, `description`, `lat`, `lng`, `address`, `recommended_capacity`, `best_visit_window`, `avg_visit_duration_min`, `image_url`, `tags` (text[]), `is_alternative_candidate`, `is_active`, `created_at`, `updated_at`
- **Index:** `(destination_id, zone_id)`
- **Access:** Public read where `is_active = true`.

### 5. `facilities`
Physical destination infrastructure monitored for strain and maintenance.
- **Key fields:** `id`, `destination_id` (FK), `zone_id` (FK), `place_id` (nullable FK), `name`, `facility_type`, `status` (`operational | degraded | offline | unknown`), `lat`, `lng`, `capacity_notes`, `last_checked_at`, `created_at`, `updated_at`
- **Index:** `(zone_id, status)`
- **Access:** Public read; staff updates via API/RLS.

### 6. `pressure_snapshots`
Time-series explainable pressure readings per zone (and optionally per place).
- **Key fields:** `id`, `destination_id` (FK), `zone_id` (FK), `place_id` (nullable FK), `pressure_score` (`0–100`), `pressure_level` (`low | moderate | elevated | high | critical`), `occupancy_ratio`, `incident_weight`, `facility_strain`, `traffic_index`, `signal_breakdown` (jsonb), `source`, `confidence`, `is_demo`, `recorded_at`, `created_at`
- **Indexes:** `(zone_id, recorded_at desc)`, `(destination_id, recorded_at desc)`
- **Access:** Public read; computed/inserted by Intelligence service or staff.

### 7. `incidents`
Issues reported by tourists, field workers, or authorities.
- **Key fields:** `id`, `destination_id` (FK), `zone_id` (FK), `place_id` (nullable FK), `reporter_id` (nullable FK `profiles`), `title`, `description`, `category`, `severity`, `status` (`reported | triaged | assigned | in_progress | resolved | dismissed`), `lat`, `lng`, `photo_url`, `ai_classification` (jsonb), `source`, `is_demo`, `resolved_at`, `created_at`, `updated_at`
- **Indexes:** `(destination_id, status)`, `(zone_id, created_at desc)`
- **Access:** Authenticated insert; reporter reads own; `authority`, `field_worker`, `admin` read all; `authority`/`admin` update.

### 8. `incident_updates`
Audit trail of status changes and notes on an incident.
- **Key fields:** `id`, `incident_id` (FK), `author_id` (nullable FK `profiles`), `previous_status`, `new_status`, `note`, `created_at`
- **Index:** `(incident_id, created_at asc)`
- **Access:** Staff and original incident reporter read; staff insert.

### 9. `tasks`
Operational assignments dispatched from Command to Field workers.
- **Key fields:** `id`, `destination_id` (FK), `zone_id` (FK), `incident_id` (nullable FK), `facility_id` (nullable FK), `recommendation_id` (nullable FK), `assigned_to` (nullable FK `profiles`), `assigned_by` (nullable FK `profiles`), `title`, `instructions`, `priority`, `status` (`pending | accepted | in_progress | submitted | verified | reopened | cancelled`), `due_at`, `started_at`, `completed_at`, `verified_at`, `verified_by`, `is_demo`, `created_at`, `updated_at`
- **Indexes:** `(assigned_to, status)`, `(destination_id, status)`
- **Access:** `authority`/`admin` full manage; assigned `field_worker` reads and updates own tasks.

### 10. `task_evidence`
Proof of work submitted by field workers and reviewed by authorities.
- **Key fields:** `id`, `task_id` (FK), `submitted_by` (FK `profiles`), `evidence_type` (`photo | note | measurement | checklist`), `media_url`, `notes`, `lat`, `lng`, `verified` (nullable bool), `review_notes`, `created_at`
- **Index:** `(task_id, created_at desc)`
- **Access:** Submitter, assigned worker, and `authority`/`admin` read; `field_worker`/`authority`/`admin` insert; `authority`/`admin` verify.

### 11. `recommendations`
Actionable suggestions produced by the Intelligence Engine for either tourists or authorities.
- **Key fields:** `id`, `destination_id` (FK), `zone_id` (FK), `source_place_id` (nullable FK), `suggested_place_id` (nullable FK), `target_audience` (`tourist | authority`), `recommendation_type`, `title`, `rationale` (deterministic rule explanation), `ai_summary` (optional LLM prose), `priority_score` (`0–100`), `status`, `source`, `confidence`, `is_demo`, `valid_from`, `valid_until`, `created_at`, `updated_at`
- **Index:** `(zone_id, target_audience, status)`
- **Access:** Public read where `target_audience = 'tourist'`; `authority`/`admin` read both audiences.

### 12. `saved_itineraries`
Tourist-saved trip plans scoped strictly to the owning user.
- **Key fields:** `id`, `user_id` (FK `profiles`), `destination_id` (FK), `title`, `visit_date`, `preferences` (jsonb), `stops` (jsonb array of `{ place_id, order, suggested_time, duration_min, note }`), `notes`, `created_at`, `updated_at`
- **Index:** `(user_id, created_at desc)`
- **Access:** Owner-only (`user_id = auth.uid()`).

---

## Storage Buckets (Created by `0003_storage_buckets.sql`; files in `.data/files/`)

| Bucket | Visibility | Purpose |
| --- | --- | --- |
| `incident-photos` | Authenticated upload; signed/scoped read | Optional images attached to tourist incident reports |
| `task-evidence` | Authenticated upload (field/staff); staff read | Completion proof photos submitted from PlacePulse Field |
| `place-media` | Public read; admin upload | Destination and place cover photos |

## Schema Change Rule

Do **not** edit `0001_initial_schema.sql` once shared with teammates. Add sequential migrations (`0002_...sql`) coordinated with Member 4 and update `types/database.ts` in the same PR.
