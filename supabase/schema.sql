-- ============================================================================
-- Coders of Pune | Tech Events & Opportunities
-- Supabase PostgreSQL Schema, RLS Policies & Single-Owner RPC Functions
-- Run this entire script in: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Tables
create table if not exists public.events (
  id text primary key,
  title text not null,
  category text not null,
  short_description text not null,
  full_description text not null,
  date text not null,
  start_time text not null,
  end_time text not null,
  mode text not null default 'Offline',
  location text not null,
  venue_address text not null default '',
  organizer text not null,
  poster_url text not null default '',
  is_paid boolean not null default false,
  price text not null default '0',
  registration_url text not null,
  registration_deadline text not null default '',
  tags text[] not null default '{}',
  additional_info text not null default '',
  featured boolean not null default false,
  status text not null default 'published' check (status in ('published', 'draft')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_events_status_date on public.events (status, date);

create table if not exists public.opportunities (
  id text primary key,
  title text not null,
  company text not null,
  description text not null,
  category text not null,
  location text not null,
  work_mode text not null default 'Hybrid',
  eligibility text not null,
  deadline text not null default '',
  application_url text not null,
  posted_date text not null default '',
  status text not null default 'published' check (status in ('published', 'draft')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_opportunities_status_posted on public.opportunities (status, posted_date desc);

create table if not exists public.community_updates (
  id text primary key,
  title text not null,
  tag text not null default 'Announcement',
  date text not null default '',
  description text not null,
  link_url text not null default '',
  status text not null default 'published' check (status in ('published', 'draft')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_community_updates_status_date on public.community_updates (status, date desc);

-- 2. Row Level Security (Public can ONLY read published rows; direct writes blocked)
alter table public.events enable row level security;
alter table public.opportunities enable row level security;
alter table public.community_updates enable row level security;

drop policy if exists "Public read published events" on public.events;
create policy "Public read published events"
  on public.events
  for select
  to anon, authenticated
  using (status = 'published');

drop policy if exists "Public read published opportunities" on public.opportunities;
create policy "Public read published opportunities"
  on public.opportunities
  for select
  to anon, authenticated
  using (status = 'published');

drop policy if exists "Public read published community updates" on public.community_updates;
create policy "Public read published community updates"
  on public.community_updates
  for select
  to anon, authenticated
  using (status = 'published');

-- 3. Internal Single-Owner Credential Verifier
create or replace function public.cop_assert_owner(p_email text, p_password text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_hash  text := encode(sha256(convert_to(coalesce(p_password, ''), 'UTF8')), 'hex');
begin
  if v_email <> 'shravanshidruk1605@gmail.com'
     or v_hash <> '3bb7ae5bbc04b73f6f31ea8abd809689321b842f9c71b24b47080f71b5317b2c' then
    raise exception 'Invalid organizer email or password' using errcode = '28000';
  end if;
end;
$$;

revoke all on function public.cop_assert_owner(text, text) from public;

-- 4. RPC: Verify Organizer Login
create or replace function public.cop_admin_verify(p_email text, p_password text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.cop_assert_owner(p_email, p_password);
  return true;
exception
  when sqlstate '28000' then
    return false;
end;
$$;

-- 5. RPC: Fetch All Entries for Admin Dashboard (including Drafts)
create or replace function public.cop_admin_dashboard_data(p_email text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.cop_assert_owner(p_email, p_password);
  return jsonb_build_object(
    'events', coalesce((select jsonb_agg(e order by e.updated_at desc) from public.events e), '[]'::jsonb),
    'opportunities', coalesce((select jsonb_agg(o order by o.updated_at desc) from public.opportunities o), '[]'::jsonb),
    'updates', coalesce((select jsonb_agg(u order by u.updated_at desc) from public.community_updates u), '[]'::jsonb)
  );
end;
$$;

-- 6. RPC: Upsert & Delete Event
create or replace function public.cop_admin_upsert_event(p_email text, p_password text, p_event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tags text[];
  v_row  public.events;
begin
  perform public.cop_assert_owner(p_email, p_password);

  select coalesce(array_agg(val), '{}')
    into v_tags
    from jsonb_array_elements_text(coalesce(p_event->'tags', '[]'::jsonb)) as t(val);

  insert into public.events (
    id, title, category, short_description, full_description,
    date, start_time, end_time, mode, location, venue_address,
    organizer, poster_url, is_paid, price, registration_url,
    registration_deadline, tags, additional_info, featured, status,
    created_at, updated_at
  )
  values (
    p_event->>'id',
    p_event->>'title',
    p_event->>'category',
    p_event->>'shortDescription',
    p_event->>'fullDescription',
    p_event->>'date',
    p_event->>'startTime',
    p_event->>'endTime',
    coalesce(nullif(p_event->>'mode', ''), 'Offline'),
    p_event->>'location',
    coalesce(p_event->>'venueAddress', ''),
    p_event->>'organizer',
    coalesce(p_event->>'posterUrl', ''),
    coalesce((p_event->>'isPaid')::boolean, false),
    coalesce(nullif(p_event->>'price', ''), '0'),
    p_event->>'registrationUrl',
    coalesce(p_event->>'registrationDeadline', ''),
    v_tags,
    coalesce(p_event->>'additionalInfo', ''),
    coalesce((p_event->>'featured')::boolean, false),
    coalesce(nullif(p_event->>'status', ''), 'published'),
    now(),
    now()
  )
  on conflict (id) do update set
    title                 = excluded.title,
    category              = excluded.category,
    short_description     = excluded.short_description,
    full_description      = excluded.full_description,
    date                  = excluded.date,
    start_time            = excluded.start_time,
    end_time              = excluded.end_time,
    mode                  = excluded.mode,
    location              = excluded.location,
    venue_address         = excluded.venue_address,
    organizer             = excluded.organizer,
    poster_url            = excluded.poster_url,
    is_paid               = excluded.is_paid,
    price                 = excluded.price,
    registration_url      = excluded.registration_url,
    registration_deadline = excluded.registration_deadline,
    tags                  = excluded.tags,
    additional_info       = excluded.additional_info,
    featured              = excluded.featured,
    status                = excluded.status,
    updated_at            = now()
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

create or replace function public.cop_admin_delete_event(p_email text, p_password text, p_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.cop_assert_owner(p_email, p_password);
  delete from public.events where id = p_id;
  return true;
end;
$$;

-- 7. RPC: Upsert & Delete Opportunity
create or replace function public.cop_admin_upsert_opportunity(p_email text, p_password text, p_opp jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.opportunities;
begin
  perform public.cop_assert_owner(p_email, p_password);

  insert into public.opportunities (
    id, title, company, description, category, location,
    work_mode, eligibility, deadline, application_url, posted_date, status,
    created_at, updated_at
  )
  values (
    p_opp->>'id',
    p_opp->>'title',
    p_opp->>'company',
    p_opp->>'description',
    p_opp->>'category',
    p_opp->>'location',
    coalesce(nullif(p_opp->>'workMode', ''), 'Hybrid'),
    p_opp->>'eligibility',
    coalesce(p_opp->>'deadline', ''),
    p_opp->>'applicationUrl',
    coalesce(p_opp->>'postedDate', ''),
    coalesce(nullif(p_opp->>'status', ''), 'published'),
    now(),
    now()
  )
  on conflict (id) do update set
    title           = excluded.title,
    company         = excluded.company,
    description     = excluded.description,
    category        = excluded.category,
    location        = excluded.location,
    work_mode       = excluded.work_mode,
    eligibility     = excluded.eligibility,
    deadline        = excluded.deadline,
    application_url = excluded.application_url,
    posted_date     = excluded.posted_date,
    status          = excluded.status,
    updated_at      = now()
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

create or replace function public.cop_admin_delete_opportunity(p_email text, p_password text, p_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.cop_assert_owner(p_email, p_password);
  delete from public.opportunities where id = p_id;
  return true;
end;
$$;

-- 8. RPC: Upsert & Delete Community Update
create or replace function public.cop_admin_upsert_update(p_email text, p_password text, p_upd jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.community_updates;
begin
  perform public.cop_assert_owner(p_email, p_password);

  insert into public.community_updates (
    id, title, tag, date, description, link_url, status, created_at, updated_at
  )
  values (
    p_upd->>'id',
    p_upd->>'title',
    coalesce(nullif(p_upd->>'tag', ''), 'Announcement'),
    coalesce(p_upd->>'date', ''),
    p_upd->>'description',
    coalesce(p_upd->>'linkUrl', ''),
    coalesce(nullif(p_upd->>'status', ''), 'published'),
    now(),
    now()
  )
  on conflict (id) do update set
    title       = excluded.title,
    tag         = excluded.tag,
    date        = excluded.date,
    description = excluded.description,
    link_url    = excluded.link_url,
    status      = excluded.status,
    updated_at  = now()
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

create or replace function public.cop_admin_delete_update(p_email text, p_password text, p_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.cop_assert_owner(p_email, p_password);
  delete from public.community_updates where id = p_id;
  return true;
end;
$$;

-- 9. Permissions for Supabase REST API (anon & authenticated)
grant usage on schema public to anon, authenticated;
grant select on public.events, public.opportunities, public.community_updates to anon, authenticated;

grant execute on function public.cop_admin_verify(text, text) to anon, authenticated;
grant execute on function public.cop_admin_dashboard_data(text, text) to anon, authenticated;
grant execute on function public.cop_admin_upsert_event(text, text, jsonb) to anon, authenticated;
grant execute on function public.cop_admin_delete_event(text, text, text) to anon, authenticated;
grant execute on function public.cop_admin_upsert_opportunity(text, text, jsonb) to anon, authenticated;
grant execute on function public.cop_admin_delete_opportunity(text, text, text) to anon, authenticated;
grant execute on function public.cop_admin_upsert_update(text, text, jsonb) to anon, authenticated;
grant execute on function public.cop_admin_delete_update(text, text, text) to anon, authenticated;
