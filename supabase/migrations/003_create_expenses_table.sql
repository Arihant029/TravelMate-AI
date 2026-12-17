-- Phase 10B: Trip expenses table, owner + trip-ownership RLS, and explicit permissions

create extension if not exists pgcrypto;

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null check (
    category in ('stays', 'transport', 'food', 'activities', 'miscellaneous')
  ),
  description text not null check (char_length(trim(description)) > 0),
  amount numeric(12, 2) not null check (amount > 0),
  expense_date date not null default current_date,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists expenses_user_trip_date_idx
  on public.expenses (user_id, trip_id, expense_date desc, created_at desc);

create index if not exists expenses_trip_id_idx
  on public.expenses (trip_id);

create or replace function public.set_expenses_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists trg_expenses_updated_at on public.expenses;
create trigger trg_expenses_updated_at
  before update on public.expenses
  for each row
  execute function public.set_expenses_updated_at();

alter table public.expenses enable row level security;

revoke all on table public.expenses from anon, public;
grant select, insert, update, delete on table public.expenses to authenticated;

drop policy if exists "expenses_select_own" on public.expenses;
create policy "expenses_select_own"
  on public.expenses
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.trips t
      where t.id = trip_id
        and t.user_id = (select auth.uid())
    )
  );

drop policy if exists "expenses_insert_own" on public.expenses;
create policy "expenses_insert_own"
  on public.expenses
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.trips t
      where t.id = trip_id
        and t.user_id = (select auth.uid())
    )
  );

drop policy if exists "expenses_update_own" on public.expenses;
create policy "expenses_update_own"
  on public.expenses
  for update
  to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.trips t
      where t.id = trip_id
        and t.user_id = (select auth.uid())
    )
  )
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.trips t
      where t.id = trip_id
        and t.user_id = (select auth.uid())
    )
  );

drop policy if exists "expenses_delete_own" on public.expenses;
create policy "expenses_delete_own"
  on public.expenses
  for delete
  to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.trips t
      where t.id = trip_id
        and t.user_id = (select auth.uid())
    )
  );
