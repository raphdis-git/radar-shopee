begin;
create table public.radar_selecao (
  owner_id uuid primary key references public.radar_pautas(owner_id) on delete cascade,
  gerada_em timestamptz not null,
  revisao integer not null,
  produtos jsonb not null
);
alter table public.radar_selecao enable row level security;
revoke all on public.radar_selecao from public, anon, authenticated;
grant select on public.radar_selecao to authenticated;
create policy ler_selecao on public.radar_selecao for select to authenticated
using (owner_id = (select auth.uid()));

-- Apenas o agendador do projeto executa a seleção. O cliente só pode lê-la.
create function public.radar_selecionar() returns void
language sql security invoker set search_path = '' as $$
insert into public.radar_selecao(owner_id,gerada_em,revisao,produtos)
select src.owner_id, now(), src.revision, coalesce((
  select jsonb_agg(jsonb_build_object('nome', nome, 'af', af, 'vd', vd, 'pct', pct,
      'conferido', conferido) order by af,vd,pct desc,pos)
  from (
    select left(trim(p->>'nome'),100) nome, p->'af' af, p->'vd' vd, p->'pct' pct,
      left(p->>'conferido', 10) conferido, pos
    from jsonb_array_elements(case when jsonb_typeof(payload->'data')='array'
      then payload->'data' else '[]'::jsonb end) with ordinality as dados(p,pos)
    where coalesce(p->>'demo','false')='false'
      and jsonb_typeof(p->'nome')='string' and trim(p->>'nome') <> ''
      and jsonb_typeof(p->'af')='number' and jsonb_typeof(p->'vd')='number'
      and jsonb_typeof(p->'pct')='number'
      and p->'af' between '0'::jsonb and to_jsonb(case when payload->>'ma' ~ '^[0-9]{1,12}$' then (payload->>'ma')::numeric end)
      and p->'vd' between '0'::jsonb and to_jsonb(case when payload->>'mv' ~ '^[0-9]{1,12}$' then (payload->>'mv')::numeric end)
      and p->'pct' between to_jsonb(case when payload->>'mc' ~ '^[0-9]{1,3}([.][0-9]{1,2})?$' then (payload->>'mc')::numeric end) and '100'::jsonb
    order by af,vd,pct desc,pos limit 5
  ) classificados
),'[]'::jsonb)
from public.radar_pautas src
on conflict (owner_id) do update set produtos=excluded.produtos,gerada_em=excluded.gerada_em,revisao=excluded.revisao;
$$;
revoke all on function public.radar_selecionar() from public,anon,authenticated;
commit;
