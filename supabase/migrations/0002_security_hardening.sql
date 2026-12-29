-- PlacePulse Security Hardening Migration
-- Migration: 0002_security_hardening.sql
-- Purpose: Close RLS privilege-escalation gaps without modifying 0001_initial_schema.sql.

-- 1. Prevent users from escalating their own profile role or assignments.
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow server-side service_role and direct SQL Editor maintenance (auth.uid() is null)
  if auth.uid() is null or auth.role() = 'service_role' then
    return new;
  end if;

  -- Allow admins to manage role and assignment changes
  if public.current_user_role() = 'admin' then
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'Only administrators can change user roles.'
      using errcode = '42501';
  end if;

  if new.assigned_destination_id is distinct from old.assigned_destination_id
     or new.assigned_zone_id is distinct from old.assigned_zone_id then
    raise exception 'Only administrators can change destination or zone assignments.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_profile_privilege_escalation on public.profiles;
create trigger guard_profile_privilege_escalation
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
  for update
  using (id = auth.uid() or public.current_user_role() = 'admin')
  with check (id = auth.uid() or public.current_user_role() = 'admin');

-- 2. Harden incident inserts: reporters must attribute themselves and start as 'reported'.
drop policy if exists "Authenticated users report incidents" on public.incidents;
create policy "Authenticated users report incidents" on public.incidents
  for insert
  with check (
    auth.uid() is not null
    and reporter_id = auth.uid()
    and status = 'reported'
    and is_demo = false
  );

-- 3. Restrict field workers to safe task status transitions only.
create or replace function public.enforce_task_worker_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow service_role, direct SQL Editor maintenance, and authority/admin roles
  if auth.uid() is null
     or auth.role() = 'service_role'
     or public.current_user_role() in ('authority', 'admin') then
    return new;
  end if;

  if old.assigned_to is distinct from auth.uid() then
    raise exception 'You can only update tasks assigned to you.'
      using errcode = '42501';
  end if;

  if new.destination_id is distinct from old.destination_id
     or new.zone_id is distinct from old.zone_id
     or new.incident_id is distinct from old.incident_id
     or new.facility_id is distinct from old.facility_id
     or new.recommendation_id is distinct from old.recommendation_id
     or new.assigned_to is distinct from old.assigned_to
     or new.assigned_by is distinct from old.assigned_by
     or new.title is distinct from old.title
     or new.instructions is distinct from old.instructions
     or new.priority is distinct from old.priority
     or new.due_at is distinct from old.due_at
     or new.verified_at is distinct from old.verified_at
     or new.verified_by is distinct from old.verified_by
     or new.is_demo is distinct from old.is_demo then
    raise exception 'Field workers may only update task progress status and timestamps.'
      using errcode = '42501';
  end if;

  if new.status not in ('accepted', 'in_progress', 'submitted')
     and new.status is distinct from old.status then
    raise exception 'Invalid task status transition for field worker.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists guard_task_worker_update on public.tasks;
create trigger guard_task_worker_update
  before update on public.tasks
  for each row execute function public.enforce_task_worker_update();

drop policy if exists "Assigned worker update task status" on public.tasks;
create policy "Assigned worker update task status" on public.tasks
  for update
  using (assigned_to = auth.uid())
  with check (
    assigned_to = auth.uid()
    and status in ('accepted', 'in_progress', 'submitted')
  );

-- 4. Keep task_evidence verification strictly authority/admin-only.
drop policy if exists "Assigned worker submit evidence" on public.task_evidence;
create policy "Assigned worker submit evidence" on public.task_evidence
  for insert
  with check (
    public.current_user_role() in ('field_worker', 'authority', 'admin')
    and submitted_by = auth.uid()
    and verified is null
  );

