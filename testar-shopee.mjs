import { offers } from "./supabase/functions/shopee-ofertas/handler.mjs";

const app = process.env.SHOPEE_APP_ID?.trim();
const secret = process.env.SHOPEE_APP_SECRET?.trim();
const keyword = (process.env.SHOPEE_KEYWORD ?? "tapete").trim();

const messages = {
  credenciais: "A Shopee recusou a autenticação. Confira o AppID e o App Secret.",
  consulta: "A Shopee recusou a consulta GraphQL productOfferV2.",
  formato: "A Shopee respondeu em um formato diferente do esperado.",
  limite: "A Shopee atingiu o limite de consultas.",
  shopee: "A API da Shopee retornou um erro HTTP.",
};

async function sendWithDiagnostics(url, options) {
  const response = await fetch(url, options);
  console.log(`Shopee HTTP ${response.status}.`);
  if (!response.ok) return response;

  const payload = await response.clone().json().catch(() => null);
  for (const error of (payload?.errors ?? []).slice(0, 3)) {
    const code = String(error.extensions?.code ?? error.code ?? "");
    if (/^\d{1,10}$/.test(code)) console.log(`Código GraphQL da Shopee: ${code}.`);

    const message = typeof error.message === "string" ? error.message : "";
    const fields = [
      "productOfferV2", "itemId", "shopId", "productName", "commissionRate",
      "priceMin", "sales", "pageInfo", "hasNextPage", "keyword", "page", "limit",
      "sortType",
    ].filter((field) => new RegExp(`\\b${field}\\b`, "i").test(message));

    if (/cannot query field|unknown (field|argument)|is not defined|not found in type/i.test(message)) {
      console.log("A API indicou um campo ou argumento desconhecido.");
    } else if (/required|missing argument/i.test(message)) {
      console.log("A API indicou um argumento obrigatório ausente ou inválido.");
    } else if (/permission|forbidden|access denied|not allowed/i.test(message)) {
      console.log("A API indicou restrição de acesso à operação.");
    } else if (/system error|internal (server )?error|service unavailable/i.test(message)) {
      console.log("A API descreveu a falha como erro interno ou indisponibilidade.");
    }
    if (fields.length) console.log(`Campos mencionados: ${fields.join(", ")}.`);
  }
  return response;
}

if (!app || !secret) {
  console.error("Configure os secrets SHOPEE_APP_ID e SHOPEE_APP_SECRET.");
  process.exitCode = 1;
} else if (!keyword || keyword.length > 80) {
  console.error("Informe uma palavra-chave de 1 a 80 caracteres.");
  process.exitCode = 1;
} else {
  try {
    const maxPages = 10;
    const matches = new Set();
    let scanned = 0;
    let pages = 0;
    let more = true;
    while (more && pages < maxPages) {
      const result = await offers({ app, secret, keyword, page: pages + 1 }, sendWithDiagnostics);
      for (const item of result.items) matches.add(item.id);
      scanned += result.scanned;
      pages++;
      more = result.more;
    }
    console.log(`Páginas analisadas: ${pages}. Ofertas válidas examinadas: ${scanned}.`);
    console.log(`Ofertas distintas que correspondem ao filtro: ${matches.size}.`);
    console.log(`Há mais páginas na listagem da Shopee: ${more ? "sim" : "não"}.`);
  } catch (error) {
    const message = Object.hasOwn(messages, error?.message)
      ? messages[error.message]
      : "A chamada HTTPS à Shopee falhou.";
    console.error(message);
    process.exitCode = 1;
  }
}

