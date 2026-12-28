begin;
create table public.radar_ofertas (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 consultado_em timestamptz not null,
 termo text not null,
 produtos jsonb not null check (jsonb_typeof(produtos)='array')
);
alter table public.radar_ofertas enable row level security;
revoke all on public.radar_ofertas from public, anon, authenticated;
grant select on public.radar_ofertas to authenticated;
grant select,insert,update on public.radar_ofertas to service_role;
create policy ofertas_titular on public.radar_ofertas for select to authenticated
 using ((select auth.uid())=owner_id);
commit;
