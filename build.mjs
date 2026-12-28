import { build } from "esbuild";
import { cpSync } from "node:fs";
const url = process.env.SUPABASE_URL || "",
  key = process.env.SUPABASE_PUBLISHABLE_KEY || "";
if (
  (url || key || process.env.GITHUB_ACTIONS) &&
  (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) ||
    !key.startsWith("sb_publishable_"))
)
  throw Error("Confira SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY");
cpSync("public", "dist", { recursive: true });
await build({
  entryPoints: ["app.js"],
  bundle: true,
  outfile: "dist/app.js",
  minify: true,
  define: { PROJECT_URL: JSON.stringify(url), PUBLIC_KEY: JSON.stringify(key) },
});
