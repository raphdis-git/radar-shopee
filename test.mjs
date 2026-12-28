import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
const a = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  b = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
await db.exec(`create role authenticated; create role anon;
create schema auth; create table auth.users(id uuid primary key);
insert into auth.users values ('${a}'), ('${b}');
create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
grant usage on schema auth to authenticated;`);
await db.exec(
  readFileSync("supabase/migrations/202612210001_radar.sql", "utf8"),
);
await db.exec(
  `set role authenticated; set test.uid='${a}'; insert into radar_pautas(owner_id,payload) values ('${a}','{}');`,
);
assert.equal(
  (
    await db.query(
      "update radar_pautas set revision=2 where revision=1 returning revision",
    )
  ).rows.length,
  1,
);
assert.equal(
  (
    await db.query(
      "update radar_pautas set revision=3 where revision=1 returning revision",
    )
  ).rows.length,
  0,
);
await db.exec(`set test.uid='${b}'`);
assert.equal((await db.query("select * from radar_pautas")).rows.length, 0);
assert.equal(
  (await db.query("update radar_pautas set revision=4 returning revision")).rows
    .length,
  0,
);
await assert.rejects(
  db.exec(`insert into radar_pautas(owner_id,payload) values ('${a}','{}')`),
  /row-level security/,
);
await db.exec("reset role; set role anon");
await assert.rejects(
  db.query("select * from radar_pautas"),
  /permission denied/,
);
await db.exec("reset role");
await db.exec(
  readFileSync("supabase/migrations/202612220001_selecao.sql", "utf8"),
);
const entry = { nome: "A", af: 2, vd: 1, pct: 20 };
const pauta = {
  ma: "30",
  mv: "10",
  mc: "15.5",
  data: [
    { ...entry, demo: true, af: 0 },
    { ...entry, af: null },
    { ...entry, vd: null },
    { ...entry, pct: 15 },
    { ...entry, vd: 11 },
    { ...entry, af: 31 },
    entry,
    { ...entry, nome: "B", pct: 25 },
    { ...entry, nome: "C", af: 0, vd: 0 },
    ...[4, 5, 6].map((af) => ({ ...entry, af, nome: "Item " + af })),
  ],
};
await db.query("update radar_pautas set payload=$1", [JSON.stringify(pauta)]);
await db.exec(
  "select public.radar_selecionar();select public.radar_selecionar()",
);
await db.exec(`set role authenticated; set test.uid='${a}'`);
const registros = (await db.query("select produtos from public.radar_selecao"))
  .rows;
assert.equal(registros.length, 1);
assert.deepEqual(
  registros[0].produtos.map((p) => p.nome),
  ["C", "B", "A", "Item 4", "Item 5"],
);
await assert.rejects(
  db.exec("select public.radar_selecionar()"),
  /permission denied/,
);
await assert.rejects(
  db.exec("update radar_selecao set revisao=1"),
  /permission denied/,
);
await db.exec(`set test.uid='${b}'`);
assert.equal((await db.query("select * from radar_selecao")).rows.length, 0);
await db.exec("reset role; set role anon");
await assert.rejects(
  db.query("select * from radar_selecao"),
  /permission denied/,
);
await db.exec("reset role; create role service_role bypassrls;");
await db.exec(
  readFileSync("supabase/migrations/202612280001_ofertas.sql", "utf8"),
);
await db.exec(
  `set role service_role;insert into radar_ofertas values ('${a}',now(),'','[]');reset role;set role authenticated;set test.uid='${a}'`,
);
assert.equal((await db.query("select * from radar_ofertas")).rows.length, 1);
await assert.rejects(
  db.query("delete from radar_ofertas"),
  /permission denied/,
);
await db.exec(`set test.uid='${b}'`);
assert.equal((await db.query("select * from radar_ofertas")).rows.length, 0);
await db.exec("reset role; set role anon");
await assert.rejects(
  db.query("select * from radar_ofertas"),
  /permission denied/,
);
await db.close();
console.log("Permissões e revisões verificadas");
