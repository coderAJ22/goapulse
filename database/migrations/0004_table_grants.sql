-- PlacePulse Table Grants
-- Migration: 0004_table_grants.sql
-- Purpose: Let the request roles use the application tables. Row level security,
-- enabled on every table in 0001, still decides which rows each caller may use.

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on
  public.destinations, public.zones, public.profiles, public.places,
  public.facilities, public.pressure_snapshots, public.incidents,
  public.incident_updates, public.recommendations, public.tasks,
  public.task_evidence, public.saved_itineraries
to anon, authenticated, service_role;
