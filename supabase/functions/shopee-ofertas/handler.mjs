const urlShopee = "https://open-api.affiliate.shopee.com.br/graphql";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
function reply(status, body) {
  return Response.json(body, { status, headers });
}
function problem(code) {
  throw new Error(code);
}
function positiveId(value) {
  if (typeof value === "number" && !Number.isSafeInteger(value)) return null;
  const str = String(value);
  return /^[1-9]\d{0,19}$/.test(str) ? str : null;
}
function numberOrNull(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (!/^\d+(\.\d+)?$/.test(String(value))) return null;
  return Number.isFinite(Number(value)) ? Number(value) : null;
}
function mapOffer(n) {
  const id = positiveId(n?.itemId),
    shop = positiveId(n?.shopId);
  const rate = numberOrNull(n?.commissionRate);
  if (!id || !shop || !n?.productName?.trim?.() || rate === null || rate > 1)
    return null;
  return {
    id: shop + "." + id,
    nome: n.productName.trim().slice(0, 100),
    pct: Math.round(rate * 10000) / 100,
    preco: numberOrNull(n.priceMin),
    vendas: numberOrNull(n.sales),
    url: "https://shopee.com.br/product/" + shop + "/" + id,
  };
}
export async function queryShopee({ app, secret, query }, send = fetch) {
  const body = JSON.stringify({ query });
  const ts = Math.floor(Date.now() / 1000);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(app + ts + body + secret),
  );
  const sign = Array.from(new Uint8Array(digest), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
  const response = await send(urlShopee, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization:
        "SHA256 Credential=" +
        app +
        ", Timestamp=" +
        ts +
        ", Signature=" +
        sign,
    },
    body,
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (response.status === 429) problem("limite");
  if ([401, 403].includes(response.status)) problem("credenciais");
  if (!response.ok) problem("shopee");
  const result = await response.json();
  if (result.errors?.length) {
    const error = result.errors[0];
    if (
      [10020, 10021, 10022, 10023].includes(Number(error.extensions?.code)) ||
      /authorization|signature|credential/i.test(error.message)
    )
      problem("credenciais");
    problem("consulta");
  }
  return result;
}

function normalizeOfferName(value) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export async function offers({ app, secret, keyword, page = 1 }, send = fetch) {
  const args = ["page: " + page, "limit: 10"];
  const query =
    "query { productOfferV2(" +
    args.join(", ") +
    ") { nodes { itemId shopId productName commissionRate priceMin sales } pageInfo { hasNextPage } } }";
  const result = await queryShopee({ app, secret, query }, send);
  const data = result.data?.productOfferV2;
  if (!Array.isArray(data?.nodes)) problem("formato");
  const unique = new Map();
  for (const row of data.nodes) {
    const item = mapOffer(row);
    if (item) unique.set(item.id, item);
  }
  if (data.nodes.length && !unique.size) problem("formato");
  const term = normalizeOfferName(keyword ?? "");
  const items = [...unique.values()].filter(
    (item) => normalizeOfferName(item.nome).includes(term),
  );
  return {
    items: items.sort((a, b) => b.pct - a.pct || (b.vendas ?? 0) - (a.vendas ?? 0)),
    scanned: unique.size,
    more: data.pageInfo?.hasNextPage === true,
  };
}
function getKey(env, kind) {
  const legacy = env(
    kind === "SECRET" ? "SUPABASE_SERVICE_ROLE_KEY" : "SUPABASE_ANON_KEY",
  );
  try {
    return (
      JSON.parse(env("SUPABASE_" + kind + "_KEYS") || "{}").default || legacy
    );
  } catch {
    return legacy;
  }
}
export async function handle(req, env, send = fetch) {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return reply(405, { error: "metodo" });
  try {
    const url = env("SUPABASE_URL"),
      owner = env("RADAR_OWNER_ID")?.trim();
    const scheduled = req.headers.has("x-radar-cron");
    const app = env("SHOPEE_APP_ID")?.trim(),
      secret = env("SHOPEE_APP_SECRET")?.trim();
    if (!url || !owner || !app || !secret)
      return reply(503, { error: "config" });
    let keyword = "",
      page = 1;
    if (scheduled) {
      const cron = env("RADAR_CRON_TOKEN");
      if (!cron || cron.length < 32 || req.headers.get("x-radar-cron") !== cron)
        return reply(403, { error: "acesso" });
      keyword = (env("RADAR_KEYWORD") || "").trim().slice(0, 80);
    } else {
      const token = req.headers.get("authorization");
      if (!/^Bearer \S+$/i.test(token || ""))
        return reply(401, { error: "login" });
      const key = getKey(env, "PUBLISHABLE");
      if (!key) return reply(503, { error: "config" });
      const auth = await send(url + "/auth/v1/user", {
        headers: { apikey: key, Authorization: token },
        signal: AbortSignal.timeout(6000),
        redirect: "error",
      });
      if (!auth.ok) return reply(401, { error: "login" });
      if ((await auth.json()).id !== owner)
        return reply(403, { error: "acesso" });
      const input = await req.json().catch(() => null);
      if (
        typeof input?.keyword !== "string" ||
        input.keyword.length > 80 ||
        !Number.isInteger(input.page) ||
        input.page < 1 ||
        input.page > 100
      )
        return reply(400, { error: "parametros" });
      keyword = input.keyword.trim();
      page = input.page;
    }
    const result = await offers({ app, secret, keyword, page }, send);
    if (!scheduled) return reply(200, result);
    const admin = getKey(env, "SECRET");
    if (!admin) return reply(503, { error: "config" });
    const h = {
      apikey: admin,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    };
    if (!admin.startsWith("sb_secret_")) h.Authorization = "Bearer " + admin;
    const stored = await send(
      url + "/rest/v1/radar_ofertas?on_conflict=owner_id",
      {
        method: "POST",
        headers: h,
        body: JSON.stringify({
          owner_id: owner,
          produtos: result.items,
          termo: keyword,
          consultado_em: new Date().toISOString(),
        }),
        redirect: "error",
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!stored.ok) return reply(502, { error: "banco" });
    return reply(200, { quantidade: result.items.length });
  } catch (err) {
    const code = [
      "limite",
      "shopee",
      "credenciais",
      "consulta",
      "formato",
    ].includes(err.message)
      ? err.message
      : "conexao";
    return reply(502, { error: code });
  }
}

