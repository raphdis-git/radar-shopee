import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { handle } from "./supabase/functions/shopee-ofertas/handler.mjs";
const env = {
  SHOPEE_APP_ID: "123",
  SHOPEE_APP_SECRET: "fixture",
  SUPABASE_URL: "https://example.invalid",
  SUPABASE_ANON_KEY: "public",
  RADAR_OWNER_ID: "titular",
  RADAR_CRON_TOKEN: "x".repeat(40),
  SUPABASE_SERVICE_ROLE_KEY: "example",
};
const keyword = 'café "gelado"';
let posted = false,
  called = 0,
  fail = false;
async function mock(url, options) {
  if (url.endsWith("/auth/v1/user"))
    return Response.json({ id: options.headers.Authorization.slice(7) });
  if (url.includes("rest/v1/radar_ofertas")) {
    const json = JSON.parse(options.body);
    assert.equal(json.owner_id, "titular");
    assert.equal(json.produtos.length, 2);
    posted = true;
    return new Response();
  }
  assert.equal(url, "https://open-api.affiliate.shopee.com.br/graphql");
  called++;
  const ts = options.headers.Authorization.match(/Timestamp=(\d+)/)[1];
  const expected = createHash("sha256")
    .update("123" + ts + options.body + "fixture")
    .digest("hex");
  assert.equal(
    options.headers.Authorization,
    "SHA256 Credential=123, Timestamp=" + ts + ", Signature=" + expected,
  );
  const query = JSON.parse(options.body).query;
  if (called === 1) {
    assert.ok(query.includes(`page: 1, limit: 10, keyword: ${JSON.stringify(keyword)}, sortType: 1`));
  }
  if (called === 2) {
    assert.ok(query.includes("productOfferV2(page: 1, limit: 30)"));
  }
  if (fail)
    return Response.json({
      errors: [{ message: "fixture", extensions: { code: 10020 } }],
    });
  const row = {
    productName: "A",
    itemId: 5,
    shopId: 9,
    commissionRate: "0.155",
    priceMin: "49.90",
    sales: 10,
  };
  return Response.json({
    data: {
      productOfferV2: {
        nodes: [
          row,
          row,
          { ...row, itemId: 6, commissionRate: "0.23" },
          { ...row, itemId: 7, commissionRate: null },
        ],
        pageInfo: { hasNextPage: true },
      },
    },
  });
}
const run = (headers = {}, page = 1) =>
  handle(
    new Request("https://example.invalid", {
      method: "POST",
      headers,
      body: JSON.stringify({ keyword, page }),
    }),
    (k) => env[k],
    mock,
  );
const auth = { Authorization: "Bearer titular" };
assert.equal((await run()).status, 401);
assert.equal((await run({ Authorization: "Bearer outro" })).status, 403);
assert.equal((await run({ "x-radar-cron": "no" })).status, 403);
assert.equal((await run(auth, 0)).status, 400);
assert.equal(called, 0);
const result = await (await run(auth)).json();
assert.deepEqual(
  result.items.map((i) => i.pct),
  [23, 15.5],
);
assert.equal(result.items[1].preco, 49.9);
assert.equal(result.more, true);
assert.equal(posted, false);
assert.equal((await run({ "x-radar-cron": env.RADAR_CRON_TOKEN })).status, 200);
assert.equal(posted, true);
fail = true;
assert.deepEqual(await (await run(auth)).json(), { error: "credenciais" });
console.log(
  "Consultas simuladas, autorização, importação de taxas e rotina diária verificadas.",
);

