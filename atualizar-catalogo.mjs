import { rename, writeFile } from "node:fs/promises";
import { offers } from "./supabase/functions/shopee-ofertas/handler.mjs";

const app = process.env.SHOPEE_APP_ID?.trim();
const secret = process.env.SHOPEE_APP_SECRET?.trim();

async function updateCatalog() {
  if (!app || !secret) {
    console.error("Configure os secrets SHOPEE_APP_ID e SHOPEE_APP_SECRET.");
    process.exitCode = 1;
    return;
  }

  try {
    const catalog = new Map();
    const maxPages = 20;
    for (let page = 1; page <= maxPages; page++) {
      const result = await offers({ app, secret, page });
      for (const { id, nome, pct } of result.items) {
        catalog.set(id, { id, name: nome, commissionPct: pct });
      }
      if (!result.more) break;
    }
    if (!catalog.size) throw Error("catálogo vazio");
    const data = { collectedAt: new Date().toISOString(), items: [...catalog.values()] };
    await writeFile("dist/catalogo.json.tmp", JSON.stringify(data));
    await rename("dist/catalogo.json.tmp", "dist/catalogo.json");
    console.log(`Catálogo publicado com ${catalog.size} produtos da Shopee.`);
  } catch {
    console.error("Não foi possível atualizar o catálogo da Shopee.");
    process.exitCode = 1;
  }
}

await updateCatalog();

