import { build } from "esbuild";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

cpSync("public", "dist", { recursive: true });
const result = await build({
  entryPoints: ["app.js"],
  bundle: true,
  write: false,
  minify: true,
});
const script = result.outputFiles[0].contents;
const version = createHash("sha256").update(script).digest("hex").slice(0, 12);
writeFileSync("dist/app.js", script);
const html = readFileSync("dist/index.html", "utf8");
writeFileSync("dist/index.html", html.replace("./app.js", "./app.js?v=" + version));

