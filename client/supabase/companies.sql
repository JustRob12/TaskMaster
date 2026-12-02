-- Run this SQL in your Supabase Dashboard -> SQL Editor
-- Safe to run on a fresh database or an existing companies table.

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 100),
  date_started date,
  position text,
  employment_type text not null default 'full_time' check (employment_type in ('full_time', 'part_time')),
  color text not null default '#2563EB',
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Add new columns if the table already existed from an earlier step
alter table public.companies
  add column if not exists date_started date,
  add column if not exists position text,
  add column if not exists employment_type text not null default 'full_time',
  add column if not exists color text not null default '#2563EB';

-- Ensure employment_type constraint exists when altering an existing table
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'companies_employment_type_check'
  ) then
    alter table public.companies
      add constraint companies_employment_type_check
      check (employment_type in ('full_time', 'part_time'));
  end if;
end $$;

-- Prevent duplicate company names per user (case-insensitive)
create unique index if not exists companies_owner_lower_name_idx
  on public.companies (owner_user_id, lower(name));

-- Grant table permissions to authenticated users
grant select, insert, update, delete on table public.companies to authenticated;

-- Enable Row Level Security
alter table public.companies enable row level security;

drop policy if exists "Users can view their own companies" on public.companies;
create policy "Users can view their own companies"
  on public.companies for select
  using (auth.uid() = owner_user_id);

drop policy if exists "Users can insert their own companies" on public.companies;
create policy "Users can insert their own companies"
  on public.companies for insert
  with check (auth.uid() = owner_user_id);

drop policy if exists "Users can update their own companies" on public.companies;
create policy "Users can update their own companies"
  on public.companies for update
  using (auth.uid() = owner_user_id);

drop policy if exists "Users can delete their own companies" on public.companies;
create policy "Users can delete their own companies"
  on public.companies for delete
  using (auth.uid() = owner_user_id);
