create table if not exists public.flash_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.flash_members enable row level security;
revoke all on public.flash_members from anon, authenticated;

create or replace function public.is_flash_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.flash_members where user_id = (select auth.uid()));
$$;
revoke all on function public.is_flash_member() from public, anon;
grant execute on function public.is_flash_member() to authenticated;

create table if not exists public.flash_settings (
  key text primary key check (char_length(key) <= 200),
  value text not null check (octet_length(value) <= 5000000),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
alter table public.flash_settings enable row level security;
revoke all on public.flash_settings from anon;
grant select, insert, update, delete on public.flash_settings to authenticated;
drop policy if exists "flash settings members" on public.flash_settings;
create policy "flash settings members" on public.flash_settings for all to authenticated
  using ((select public.is_flash_member())) with check ((select public.is_flash_member()));

create table if not exists public.flash_events (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 160),
  event_date date,
  location text not null default '' check (char_length(location) <= 160),
  settings jsonb not null default '{}',
  files jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index if not exists flash_events_date_idx on public.flash_events (event_date desc);
alter table public.flash_events enable row level security;
revoke all on public.flash_events from anon;
grant select, insert, update, delete on public.flash_events to authenticated;
drop policy if exists "flash events members" on public.flash_events;
create policy "flash events members" on public.flash_events for all to authenticated
  using ((select public.is_flash_member())) with check ((select public.is_flash_member()));

create or replace function public.flash_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); new.updated_by = auth.uid(); return new; end; $$;
drop trigger if exists flash_settings_touch on public.flash_settings;
create trigger flash_settings_touch before insert or update on public.flash_settings for each row execute function public.flash_touch();
drop trigger if exists flash_events_touch on public.flash_events;
create trigger flash_events_touch before insert or update on public.flash_events for each row execute function public.flash_touch();

insert into storage.buckets (id, name, public, file_size_limit)
values ('flash-files', 'flash-files', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;
drop policy if exists "flash files members" on storage.objects;
create policy "flash files members" on storage.objects for all to authenticated
  using (bucket_id = 'flash-files' and (select public.is_flash_member()))
  with check (bucket_id = 'flash-files' and (select public.is_flash_member()));
