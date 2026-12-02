-- TaskMaster upgrade: Board / List views + professional Reports
-- Run this in Supabase Dashboard -> SQL Editor AFTER companies.sql and tasks.sql.
-- Safe to run more than once (idempotent).
--
-- ADDS
--   tasks.description    text          -> notes / brief details shown in the task drawer
--   tasks.priority       text          -> urgent | high | normal | low (nullable)
--   tasks.position       double prec.  -> manual card order inside a Board column
--   tasks.completed_at   timestamptz   -> set automatically when a task enters a "complete" status
--   tasks.updated_at     timestamptz   -> last modification time
--   task_statuses.position     integer -> column order on the Board (left -> right)
--   task_statuses.is_complete  boolean -> marks a status as "done" (drives completion, on-time %, turnaround)
--   trigger tasks_before_write         -> maintains completed_at and updated_at
--
-- REMOVES
--   Nothing. All existing columns (deliverable_name, brief_source_id, type_id,
--   status_id, start_date, end_date, created_at) are kept as-is.

-- 1. New task columns ---------------------------------------------------------
alter table public.tasks
  add column if not exists description  text,
  add column if not exists priority     text,
  add column if not exists position     double precision,
  add column if not exists completed_at timestamptz,
  add column if not exists updated_at   timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'tasks_priority_check') then
    alter table public.tasks
      add constraint tasks_priority_check
      check (priority is null or priority in ('urgent', 'high', 'normal', 'low'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'tasks_description_length_check') then
    alter table public.tasks
      add constraint tasks_description_length_check
      check (description is null or char_length(description) <= 5000);
  end if;
end $$;

-- 2. New status columns -------------------------------------------------------
alter table public.task_statuses
  add column if not exists position    integer not null default 0,
  add column if not exists is_complete boolean not null default false;

-- Backfill: statuses already named like "Done" become complete statuses
update public.task_statuses
set is_complete = true
where lower(trim(name)) in ('done', 'completed', 'complete', 'finished', 'finish')
  and is_complete = false;

-- Backfill: column order = open statuses alphabetically, then complete ones
with ordered as (
  select id,
         row_number() over (
           partition by company_id
           order by is_complete, lower(name)
         ) - 1 as rn
  from public.task_statuses
)
update public.task_statuses s
set position = o.rn
from ordered o
where s.id = o.id
  and s.position = 0;

-- 3. Backfill task order + completion -----------------------------------------
with ordered as (
  select id,
         row_number() over (partition by company_id order by created_at desc) * 1024 as rn
  from public.tasks
  where position is null
)
update public.tasks t
set position = o.rn
from ordered o
where t.id = o.id;

-- Existing finished tasks: best-available completion date
-- (End Date if set and not in the future, otherwise the created date)
update public.tasks t
set completed_at = least(coalesce(t.end_date::timestamptz, t.created_at), now())
from public.task_statuses s
where t.status_id = s.id
  and s.is_complete = true
  and t.completed_at is null;

-- 4. Trigger: keep completed_at / updated_at correct --------------------------
create or replace function public.tasks_before_write()
returns trigger
language plpgsql
as $$
declare
  v_complete boolean;
begin
  new.updated_at := now();

  if tg_op = 'INSERT' or new.status_id is distinct from old.status_id then
    select is_complete into v_complete
    from public.task_statuses
    where id = new.status_id;

    if coalesce(v_complete, false) then
      new.completed_at := coalesce(
        case when tg_op = 'UPDATE' then null else new.completed_at end,
        now()
      );
    else
      new.completed_at := null;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists tasks_before_write on public.tasks;
create trigger tasks_before_write
  before insert or update on public.tasks
  for each row execute function public.tasks_before_write();

-- When a status is switched to/from "complete", update its tasks
create or replace function public.task_statuses_after_complete_change()
returns trigger
language plpgsql
as $$
begin
  if new.is_complete is distinct from old.is_complete then
    update public.tasks
    set completed_at = case when new.is_complete then coalesce(completed_at, now()) else null end
    where status_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists task_statuses_after_complete_change on public.task_statuses;
create trigger task_statuses_after_complete_change
  after update of is_complete on public.task_statuses
  for each row execute function public.task_statuses_after_complete_change();

-- 5. Indexes for Board + Reports ---------------------------------------------
create index if not exists tasks_company_status_position_idx
  on public.tasks (company_id, status_id, position);

create index if not exists tasks_company_end_date_idx
  on public.tasks (company_id, end_date);

create index if not exists tasks_company_completed_at_idx
  on public.tasks (company_id, completed_at);

create index if not exists task_statuses_company_position_idx
  on public.task_statuses (company_id, position);
