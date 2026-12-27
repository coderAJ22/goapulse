-- PlacePulse Initial Database Schema (PostgreSQL / Supabase)
-- Migration: 0001_initial_schema.sql
-- Pilot destination: Goa (multi-destination ready)

create extension if not exists "pgcrypto";

-- Helper trigger function for updated_at
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- Enums
create type public.user_role as enum ('tourist', 'authority', 'field_worker', 'admin');
create type public.data_source_type as enum ('demo', 'manual', 'sensor', 'partner_api', 'computed');
create type public.confidence_level as enum ('low', 'medium', 'high');
create type public.pressure_level as enum ('low', 'moderate', 'elevated', 'high', 'critical');
create type public.place_category as enum (
  'beach', 'heritage', 'nature', 'market', 'viewpoint', 'cultural', 'transit', 'other'
);
create type public.facility_type as enum (
  'restroom', 'parking', 'medical', 'lifeguard', 'waste_station',
  'drinking_water', 'info_desk', 'transit_stop'
);
create type public.facility_status as enum ('operational', 'degraded', 'offline', 'unknown');
create type public.incident_category as enum (
  'overcrowding', 'waste', 'safety', 'infrastructure', 'traffic',
  'environment', 'facility_issue', 'other'
);
create type public.incident_severity as enum ('low', 'medium', 'high', 'critical');
create type public.incident_status as enum (
  'reported', 'triaged', 'assigned', 'in_progress', 'resolved', 'dismissed'
);
create type public.task_priority as enum ('low', 'medium', 'high', 'urgent');
create type public.task_status as enum (
  'pending', 'accepted', 'in_progress', 'submitted', 'verified', 'reopened', 'cancelled'
);
create type public.evidence_type as enum ('photo', 'note', 'measurement', 'checklist');
create type public.recommendation_target as enum ('tourist', 'authority');
create type public.recommendation_type as enum (
  'alternative_place', 'visit_timing', 'resource_deployment',
  'traffic_control', 'facility_action', 'alert'
);
create type public.recommendation_status as enum ('active', 'accepted', 'dismissed', 'expired');

-- 1. destinations
create table public.destinations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  region text not null,
  country text not null,
  description text,
  center_lat double precision not null,
  center_lng double precision not null,
  default_zoom integer not null default 11,
  timezone text not null default 'UTC',
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 2. zones
create table public.zones (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations(id) on delete cascade,
  slug text not null,
  name text not null,
  zone_type text not null default 'general',
  description text,
  center_lat double precision not null,
  center_lng double precision not null,
  boundary_geojson jsonb,
  recommended_capacity integer,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (destination_id, slug)
);

-- 3. profiles (linked 1:1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role public.user_role not null default 'tourist',
  phone text,
  avatar_url text,
  assigned_destination_id uuid references public.destinations(id) on delete set null,
  assigned_zone_id uuid references public.zones(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 4. places
create table public.places (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations(id) on delete cascade,
  zone_id uuid not null references public.zones(id) on delete cascade,
  slug text not null,
  name text not null,
  category public.place_category not null,
  description text,
  lat double precision not null,
  lng double precision not null,
  address text,
  recommended_capacity integer,
  best_visit_window text,
  avg_visit_duration_min integer,
  image_url text,
  tags text[] not null default '{}',
  is_alternative_candidate boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (destination_id, slug)
);

-- 5. facilities
create table public.facilities (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations(id) on delete cascade,
  zone_id uuid not null references public.zones(id) on delete cascade,
  place_id uuid references public.places(id) on delete set null,
  name text not null,
  facility_type public.facility_type not null,
  status public.facility_status not null default 'operational',
  lat double precision not null,
  lng double precision not null,
  capacity_notes text,
  last_checked_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 6. pressure_snapshots
create table public.pressure_snapshots (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations(id) on delete cascade,
  zone_id uuid not null references public.zones(id) on delete cascade,
  place_id uuid references public.places(id) on delete set null,
  pressure_score integer not null check (pressure_score >= 0 and pressure_score <= 100),
  pressure_level public.pressure_level not null,
  occupancy_ratio double precision,
  incident_weight double precision,
  facility_strain double precision,
  traffic_index double precision,
  signal_breakdown jsonb not null default '{}'::jsonb,
  source public.data_source_type not null default 'demo',
  confidence public.confidence_level not null default 'low',
  is_demo boolean not null default false,
  recorded_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now())
);

-- 7. incidents
create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations(id) on delete cascade,
  zone_id uuid not null references public.zones(id) on delete cascade,
  place_id uuid references public.places(id) on delete set null,
  reporter_id uuid references public.profiles(id) on delete set null,
  title text not null,
  description text not null,
  category public.incident_category not null,
  severity public.incident_severity not null default 'medium',
  status public.incident_status not null default 'reported',
  lat double precision,
  lng double precision,
  photo_url text,
  ai_classification jsonb,
  source public.data_source_type not null default 'manual',
  is_demo boolean not null default false,
  resolved_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 8. incident_updates
create table public.incident_updates (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null,
  previous_status public.incident_status,
  new_status public.incident_status not null,
  note text,
  created_at timestamptz not null default timezone('utc', now())
);

-- 9. recommendations
create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations(id) on delete cascade,
  zone_id uuid not null references public.zones(id) on delete cascade,
  source_place_id uuid references public.places(id) on delete set null,
  suggested_place_id uuid references public.places(id) on delete set null,
  target_audience public.recommendation_target not null,
  recommendation_type public.recommendation_type not null,
  title text not null,
  rationale text not null,
  ai_summary text,
  priority_score integer not null default 50 check (priority_score >= 0 and priority_score <= 100),
  status public.recommendation_status not null default 'active',
  source public.data_source_type not null default 'computed',
  confidence public.confidence_level not null default 'low',
  is_demo boolean not null default false,
  valid_from timestamptz not null default timezone('utc', now()),
  valid_until timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 10. tasks
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null references public.destinations(id) on delete cascade,
  zone_id uuid not null references public.zones(id) on delete cascade,
  incident_id uuid references public.incidents(id) on delete set null,
  facility_id uuid references public.facilities(id) on delete set null,
  recommendation_id uuid references public.recommendations(id) on delete set null,
  assigned_to uuid references public.profiles(id) on delete set null,
  assigned_by uuid references public.profiles(id) on delete set null,
  title text not null,
  instructions text,
  priority public.task_priority not null default 'medium',
  status public.task_status not null default 'pending',
  due_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  verified_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  is_demo boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 11. task_evidence
create table public.task_evidence (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  submitted_by uuid references public.profiles(id) on delete set null,
  evidence_type public.evidence_type not null,
  media_url text,
  notes text,
  lat double precision,
  lng double precision,
  verified boolean,
  review_notes text,
  created_at timestamptz not null default timezone('utc', now())
);

-- 12. saved_itineraries
create table public.saved_itineraries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  destination_id uuid not null references public.destinations(id) on delete cascade,
  title text not null,
  visit_date date,
  preferences jsonb not null default '{}'::jsonb,
  stops jsonb not null default '[]'::jsonb,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Indexes
create index idx_zones_destination on public.zones(destination_id);
create index idx_places_destination_zone on public.places(destination_id, zone_id);
create index idx_facilities_zone_status on public.facilities(zone_id, status);
create index idx_pressure_zone_recorded on public.pressure_snapshots(zone_id, recorded_at desc);
create index idx_pressure_destination_recorded on public.pressure_snapshots(destination_id, recorded_at desc);
create index idx_incidents_destination_status on public.incidents(destination_id, status);
create index idx_incidents_zone_created on public.incidents(zone_id, created_at desc);
create index idx_incident_updates_incident on public.incident_updates(incident_id, created_at asc);
create index idx_tasks_assignee_status on public.tasks(assigned_to, status);
create index idx_tasks_destination_status on public.tasks(destination_id, status);
create index idx_task_evidence_task on public.task_evidence(task_id, created_at desc);
create index idx_recommendations_zone_audience on public.recommendations(zone_id, target_audience, status);
create index idx_saved_itineraries_user on public.saved_itineraries(user_id, created_at desc);

-- updated_at triggers
create trigger set_updated_at_destinations before update on public.destinations for each row execute function public.handle_updated_at();
create trigger set_updated_at_zones before update on public.zones for each row execute function public.handle_updated_at();
create trigger set_updated_at_profiles before update on public.profiles for each row execute function public.handle_updated_at();
create trigger set_updated_at_places before update on public.places for each row execute function public.handle_updated_at();
create trigger set_updated_at_facilities before update on public.facilities for each row execute function public.handle_updated_at();
create trigger set_updated_at_incidents before update on public.incidents for each row execute function public.handle_updated_at();
create trigger set_updated_at_recommendations before update on public.recommendations for each row execute function public.handle_updated_at();
create trigger set_updated_at_tasks before update on public.tasks for each row execute function public.handle_updated_at();
create trigger set_updated_at_saved_itineraries before update on public.saved_itineraries for each row execute function public.handle_updated_at();

-- Helper function for role checks in RLS
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- Enable Row Level Security on all tables
alter table public.destinations enable row level security;
alter table public.zones enable row level security;
alter table public.profiles enable row level security;
alter table public.places enable row level security;
alter table public.facilities enable row level security;
alter table public.pressure_snapshots enable row level security;
alter table public.incidents enable row level security;
alter table public.incident_updates enable row level security;
alter table public.recommendations enable row level security;
alter table public.tasks enable row level security;
alter table public.task_evidence enable row level security;
alter table public.saved_itineraries enable row level security;

-- Public read policies for non-sensitive destination discovery data
create policy "Public read destinations" on public.destinations for select using (is_active = true);
create policy "Public read zones" on public.zones for select using (is_active = true);
create policy "Public read places" on public.places for select using (is_active = true);
create policy "Public read facilities" on public.facilities for select using (true);
create policy "Public read pressure_snapshots" on public.pressure_snapshots for select using (true);
create policy "Public read tourist recommendations" on public.recommendations
  for select using (
    target_audience = 'tourist'
    or public.current_user_role() in ('authority', 'admin')
  );

-- Profiles: users read/update their own profile; authority/admin read all
create policy "Users view own profile or authority views all" on public.profiles
  for select using (
    id = auth.uid()
    or public.current_user_role() in ('authority', 'admin')
  );
create policy "Users update own profile" on public.profiles
  for update using (id = auth.uid());

-- Saved itineraries: strictly owner-scoped
create policy "Users manage own itineraries" on public.saved_itineraries
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Incidents: authenticated users can report; reporters see their own, staff see all
create policy "View incidents" on public.incidents
  for select using (
    reporter_id = auth.uid()
    or public.current_user_role() in ('authority', 'field_worker', 'admin')
  );
create policy "Authenticated users report incidents" on public.incidents
  for insert with check (auth.uid() is not null);
create policy "Staff update incidents" on public.incidents
  for update using (public.current_user_role() in ('authority', 'admin'));

-- Incident updates: reporters and staff can read; staff can insert
create policy "Read incident updates" on public.incident_updates
  for select using (
    public.current_user_role() in ('authority', 'field_worker', 'admin')
    or exists (
      select 1 from public.incidents i
      where i.id = incident_id and i.reporter_id = auth.uid()
    )
  );
create policy "Staff insert incident updates" on public.incident_updates
  for insert with check (public.current_user_role() in ('authority', 'field_worker', 'admin'));

-- Tasks: assigned field workers and authority/admin
create policy "View tasks" on public.tasks
  for select using (
    assigned_to = auth.uid()
    or public.current_user_role() in ('authority', 'admin')
  );
create policy "Authority manage tasks" on public.tasks
  for all using (public.current_user_role() in ('authority', 'admin'))
  with check (public.current_user_role() in ('authority', 'admin'));
create policy "Assigned worker update task status" on public.tasks
  for update using (assigned_to = auth.uid());

-- Task evidence: submitter and authority/admin
create policy "View task evidence" on public.task_evidence
  for select using (
    submitted_by = auth.uid()
    or public.current_user_role() in ('authority', 'admin')
    or exists (
      select 1 from public.tasks t where t.id = task_id and t.assigned_to = auth.uid()
    )
  );
create policy "Assigned worker submit evidence" on public.task_evidence
  for insert with check (
    public.current_user_role() in ('field_worker', 'authority', 'admin')
    and submitted_by = auth.uid()
  );
create policy "Authority verify evidence" on public.task_evidence
  for update using (public.current_user_role() in ('authority', 'admin'));

-- Auto-create profile row on new auth.users signup (defaults safely to 'tourist')
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    'tourist'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
