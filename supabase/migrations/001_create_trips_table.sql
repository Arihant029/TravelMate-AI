-- Phase 8A: Saved trips table, owner-only RLS, and explicit permissions

create extension if not exists pgcrypto;

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  destination text not null check (char_length(trim(destination)) > 0),
  start_date date not null,
  end_date date not null,
  budget integer not null check (budget >= 0),
  trip_inputs jsonb not null default '{}'::jsonb,
  itinerary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint trips_valid_date_range check (end_date >= start_date)
);

create index if not exists trips_user_id_created_at_idx
  on public.trips (user_id, created_at desc);

create or replace function public.set_trips_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists trg_trips_updated_at on public.trips;
create trigger trg_trips_updated_at
  before update on public.trips
  for each row
  execute function public.set_trips_updated_at();

alter table public.trips enable row level security;

revoke all on table public.trips from anon, public;
grant select, insert, update, delete on table public.trips to authenticated;

drop policy if exists "trips_select_own" on public.trips;
create policy "trips_select_own"
  on public.trips
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "trips_insert_own" on public.trips;
create policy "trips_insert_own"
  on public.trips
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "trips_update_own" on public.trips;
create policy "trips_update_own"
  on public.trips
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "trips_delete_own" on public.trips;
create policy "trips_delete_own"
  on public.trips
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
