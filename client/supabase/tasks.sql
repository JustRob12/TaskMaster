-- Run this SQL in your Supabase Dashboard -> SQL Editor
-- Safe to run on a fresh database or an existing tasks setup.

-- 1. Brief Sources (per company)
create table if not exists public.brief_sources (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  color text not null default 'blue',
  created_at timestamptz not null default now()
);

create unique index if not exists brief_sources_company_lower_name_idx
  on public.brief_sources (company_id, lower(name));

grant select, insert, update, delete on table public.brief_sources to authenticated;
alter table public.brief_sources enable row level security;

drop policy if exists "Users can view their own brief sources" on public.brief_sources;
create policy "Users can view their own brief sources"
  on public.brief_sources for select using (auth.uid() = owner_user_id);

drop policy if exists "Users can insert their own brief sources" on public.brief_sources;
create policy "Users can insert their own brief sources"
  on public.brief_sources for insert with check (auth.uid() = owner_user_id);

drop policy if exists "Users can update their own brief sources" on public.brief_sources;
create policy "Users can update their own brief sources"
  on public.brief_sources for update using (auth.uid() = owner_user_id);

drop policy if exists "Users can delete their own brief sources" on public.brief_sources;
create policy "Users can delete their own brief sources"
  on public.brief_sources for delete using (auth.uid() = owner_user_id);

-- 2. Task Types (per company)
create table if not exists public.task_types (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  color text not null default 'purple',
  created_at timestamptz not null default now()
);

create unique index if not exists task_types_company_lower_name_idx
  on public.task_types (company_id, lower(name));

grant select, insert, update, delete on table public.task_types to authenticated;
alter table public.task_types enable row level security;

drop policy if exists "Users can view their own task types" on public.task_types;
create policy "Users can view their own task types"
  on public.task_types for select using (auth.uid() = owner_user_id);

drop policy if exists "Users can insert their own task types" on public.task_types;
create policy "Users can insert their own task types"
  on public.task_types for insert with check (auth.uid() = owner_user_id);

drop policy if exists "Users can update their own task types" on public.task_types;
create policy "Users can update their own task types"
  on public.task_types for update using (auth.uid() = owner_user_id);

drop policy if exists "Users can delete their own task types" on public.task_types;
create policy "Users can delete their own task types"
  on public.task_types for delete using (auth.uid() = owner_user_id);

-- 3. Task Statuses (per company)
create table if not exists public.task_statuses (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  color text not null default 'emerald',
  created_at timestamptz not null default now()
);

create unique index if not exists task_statuses_company_lower_name_idx
  on public.task_statuses (company_id, lower(name));

grant select, insert, update, delete on table public.task_statuses to authenticated;
alter table public.task_statuses enable row level security;

drop policy if exists "Users can view their own task statuses" on public.task_statuses;
create policy "Users can view their own task statuses"
  on public.task_statuses for select using (auth.uid() = owner_user_id);

drop policy if exists "Users can insert their own task statuses" on public.task_statuses;
create policy "Users can insert their own task statuses"
  on public.task_statuses for insert with check (auth.uid() = owner_user_id);

drop policy if exists "Users can update their own task statuses" on public.task_statuses;
create policy "Users can update their own task statuses"
  on public.task_statuses for update using (auth.uid() = owner_user_id);

drop policy if exists "Users can delete their own task statuses" on public.task_statuses;
create policy "Users can delete their own task statuses"
  on public.task_statuses for delete using (auth.uid() = owner_user_id);

-- 4. Tasks table
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  deliverable_name text not null check (char_length(trim(deliverable_name)) between 1 and 200),
  brief_source_id uuid references public.brief_sources (id) on delete set null,
  type_id uuid references public.task_types (id) on delete set null,
  status_id uuid references public.task_statuses (id) on delete set null,
  start_date date,
  end_date date,
  created_at timestamptz not null default now()
);

-- Migrate existing tasks table if upgrading from the earlier schema
alter table public.tasks
  add column if not exists type_id uuid references public.task_types (id) on delete set null,
  add column if not exists status_id uuid references public.task_statuses (id) on delete set null,
  add column if not exists start_date date,
  add column if not exists end_date date;

create index if not exists tasks_company_id_idx
  on public.tasks (company_id, created_at desc);

grant select, insert, update, delete on table public.tasks to authenticated;
alter table public.tasks enable row level security;

drop policy if exists "Users can view their own tasks" on public.tasks;
create policy "Users can view their own tasks"
  on public.tasks for select using (auth.uid() = owner_user_id);

drop policy if exists "Users can insert their own tasks" on public.tasks;
create policy "Users can insert their own tasks"
  on public.tasks for insert with check (auth.uid() = owner_user_id);

drop policy if exists "Users can update their own tasks" on public.tasks;
create policy "Users can update their own tasks"
  on public.tasks for update using (auth.uid() = owner_user_id);

drop policy if exists "Users can delete their own tasks" on public.tasks;
create policy "Users can delete their own tasks"
  on public.tasks for delete using (auth.uid() = owner_user_id);
