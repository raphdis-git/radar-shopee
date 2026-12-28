begin;
create table public.radar_pautas (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  revision integer not null default 1 check (revision > 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 2000000)
);
alter table public.radar_pautas enable row level security;
revoke all on public.radar_pautas from public, anon, authenticated;
grant select, insert, update on public.radar_pautas to authenticated;
create policy pauta_propria on public.radar_pautas for all to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);
commit;
