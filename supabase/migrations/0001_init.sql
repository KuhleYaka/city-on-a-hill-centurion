-- City on a Hill Centurion: schema, access rules and automatic visit tracking.
create schema if not exists private;
revoke all on schema private from public;

create type public.staff_role as enum ('admin', 'leader');
create type public.person_status as enum ('visitor', 'regular', 'member');
create type public.follow_up_stage as enum ('new', 'contacted', 'group', 'done');
create type public.service_type as enum ('sunday', 'midweek', 'event');

-- People who may sign in. A login without a row here sees nothing.
create table public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(full_name) between 1 and 120),
  email text not null,
  role public.staff_role not null default 'leader',
  created_at timestamptz not null default now()
);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{7,12}$'),
  first_name text not null check (length(trim(first_name)) between 1 and 100),
  last_name text not null check (length(trim(last_name)) between 1 and 100),
  phone text not null default '' check (length(phone) <= 40),
  email text not null default '' check (length(email) <= 200),
  area text not null default '' check (length(area) <= 120),
  age_band text not null default '' check (age_band in ('', 'child', 'teen', '18-29', '30-49', '50+')),
  household text not null default '' check (length(household) <= 120),
  status public.person_status not null default 'visitor',
  stage public.follow_up_stage not null default 'new',
  first_visit date,
  joined_on date,
  source text not null default '' check (length(source) <= 120),
  group_name text not null default '' check (length(group_name) <= 120),
  guardian text not null default '' check (length(guardian) <= 200),
  consent boolean not null default false,
  last_contacted date,
  created_at timestamptz not null default now()
);
create index people_household_idx on public.people (household) where household <> '';

create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  type public.service_type not null default 'sunday',
  service_date date not null,
  start_time text not null default '09:00' check (start_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  venue text not null default '' check (length(venue) <= 200),
  is_open boolean not null default true,
  extra_count integer not null default 0 check (extra_count between 0 and 10000),
  created_at timestamptz not null default now()
);
create index services_date_idx on public.services (service_date);

-- The primary key makes a second scan of the same card harmless.
create table public.checkins (
  service_id uuid not null references public.services (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  checked_in_by uuid default auth.uid() references auth.users (id) on delete set null,
  primary key (service_id, person_id)
);
create index checkins_person_idx on public.checkins (person_id);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 4000),
  author_id uuid default auth.uid() references auth.users (id) on delete set null,
  author_name text not null default '',
  created_at timestamptz not null default now()
);
create index notes_person_idx on public.notes (person_id);

-- Who deleted a record and when. It holds no personal details.
create table public.deletion_log (
  id bigint generated always as identity primary key,
  person_id uuid not null,
  deleted_by uuid,
  deleted_at timestamptz not null default now()
);

-- Role checks. Security definer, so the staff policies do not call themselves.
create function private.is_staff() returns boolean
  language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.staff where user_id = (select auth.uid())) $$;
create function private.is_admin() returns boolean
  language sql stable security definer set search_path = '' as
  $$ select exists (select 1 from public.staff where user_id = (select auth.uid()) and role = 'admin') $$;

-- First visit and the move from visitor to regular are kept by the database.
create function private.after_checkin() returns trigger
  language plpgsql security definer set search_path = '' as $$
declare d date; visits integer;
begin
  select service_date into d from public.services where id = new.service_id;
  select count(*) into visits from public.checkins where person_id = new.person_id;
  update public.people set
    first_visit = case when first_visit is null and status <> 'member' then d else first_visit end,
    status = case when status = 'visitor' and visits >= 4 then 'regular'::public.person_status else status end
  where id = new.person_id
    and ((first_visit is null and status <> 'member') or (status = 'visitor' and visits >= 4));
  return null;
end $$;
create trigger after_checkin after insert on public.checkins
  for each row execute function private.after_checkin();

-- Undoing a mistaken first check-in clears the first visit it set.
create function private.after_checkin_removed() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  update public.people p set first_visit = null
    from public.services s
    where p.id = old.person_id and s.id = old.service_id and p.first_visit = s.service_date
      and not exists (select 1 from public.checkins c where c.person_id = old.person_id);
  return null;
end $$;
create trigger after_checkin_removed after delete on public.checkins
  for each row execute function private.after_checkin_removed();

-- The note's author comes from the signed-in account, never from the browser.
create function private.stamp_note() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  new.author_id := (select auth.uid());
  new.author_name := coalesce((select full_name from public.staff where user_id = new.author_id), '');
  return new;
end $$;
create trigger stamp_note before insert on public.notes
  for each row execute function private.stamp_note();

-- Keep at least one admin, so nobody is locked out.
create function private.keep_one_admin() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin')
     and not exists (select 1 from public.staff where role = 'admin' and user_id <> old.user_id) then
    raise exception 'There must be at least one admin';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger keep_one_admin before update or delete on public.staff
  for each row execute function private.keep_one_admin();

-- Two doors can press plus at the same moment without losing a count.
create function public.adjust_extra(p_service uuid, p_delta integer) returns integer
  language sql security invoker set search_path = '' as $$
  update public.services set extra_count = greatest(0, extra_count + p_delta)
  where id = p_service returning extra_count $$;

-- Removes the person, their notes and their visits. Service totals stay the same.
create function public.delete_person(p_person uuid) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only an admin can delete a person' using errcode = '42501'; end if;
  update public.services s set extra_count = extra_count + 1
    where exists (select 1 from public.checkins c where c.service_id = s.id and c.person_id = p_person);
  delete from public.people where id = p_person;
  if found then insert into public.deletion_log (person_id, deleted_by) values (p_person, (select auth.uid())); end if;
end $$;

-- Access: signed-out visitors get nothing, staff work with the register, admins manage staff and deletions.
alter table public.staff enable row level security;
alter table public.people enable row level security;
alter table public.services enable row level security;
alter table public.checkins enable row level security;
alter table public.notes enable row level security;
alter table public.deletion_log enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke execute on function public.adjust_extra(uuid, integer), public.delete_person(uuid) from public, anon;
revoke execute on all functions in schema private from public;
grant usage on schema private to authenticated;
grant execute on function private.is_staff(), private.is_admin() to authenticated;
grant execute on function public.adjust_extra(uuid, integer), public.delete_person(uuid) to authenticated;
grant select, update, delete on public.staff to authenticated;
grant select, insert, update on public.people to authenticated;
grant select, insert, update, delete on public.services to authenticated;
grant select, insert, delete on public.checkins to authenticated;
grant select, insert on public.notes to authenticated;
grant select on public.deletion_log to authenticated;
grant all on all tables in schema public to service_role;

create policy staff_read on public.staff for select to authenticated using ((select private.is_staff()));
create policy staff_update on public.staff for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy staff_delete on public.staff for delete to authenticated using ((select private.is_admin()));
create policy people_read on public.people for select to authenticated using ((select private.is_staff()));
create policy people_insert on public.people for insert to authenticated with check ((select private.is_staff()));
create policy people_update on public.people for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy services_read on public.services for select to authenticated using ((select private.is_staff()));
create policy services_insert on public.services for insert to authenticated with check ((select private.is_staff()));
create policy services_update on public.services for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()));
create policy services_delete on public.services for delete to authenticated using ((select private.is_admin()));
create policy checkins_read on public.checkins for select to authenticated using ((select private.is_staff()));
create policy checkins_insert on public.checkins for insert to authenticated with check ((select private.is_staff()));
create policy checkins_delete on public.checkins for delete to authenticated using ((select private.is_staff()));
create policy notes_read on public.notes for select to authenticated using ((select private.is_staff()));
create policy notes_insert on public.notes for insert to authenticated with check ((select private.is_staff()));
create policy deletion_log_read on public.deletion_log for select to authenticated using ((select private.is_admin()));

-- Live updates between devices.
alter publication supabase_realtime add table public.people, public.services, public.checkins, public.notes;
