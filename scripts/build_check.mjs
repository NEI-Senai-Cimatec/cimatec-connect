import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const jsFiles = fs.readdirSync("js").filter(f => f.endsWith(".js"));
for (const f of jsFiles) {
  execFileSync(process.execPath, ["--check", path.join("js", f)], { stdio: "inherit" });
}
execFileSync(process.execPath, ["--check", "server.mjs"], { stdio: "inherit" });
execFileSync(process.execPath, ["--check", "scripts/migrate_neon.mjs"], { stdio: "inherit" });

const css = fs.readFileSync("css/estilo.css", "utf8");
let depth = 0, inComment = false;
for (let i = 0; i < css.length; i++) {
  if (!inComment && css[i] === "/" && css[i + 1] === "*") { inComment = true; i++; continue; }
  if (inComment && css[i] === "*" && css[i + 1] === "/") { inComment = false; i++; continue; }
  if (inComment) continue;
  if (css[i] === "{") depth++;
  if (css[i] === "}") depth--;
  if (depth < 0) throw new Error("Chave '}' inesperada em css/estilo.css");
}
if (depth !== 0 || inComment) throw new Error("CSS desbalanceado");

const requiredHtml = ["index.html", "dashboard.html", "explorar.html", "oportunidades.html", "organizacoes.html", "sobre.html", "login.html", "moderacao.html", "cadastro.html"];
for (const h of requiredHtml) {
  if (!fs.existsSync(h)) throw new Error(`Página ausente: ${h}`);
}

console.log(`BUILD_OK: ${jsFiles.length} arquivos JS + server.mjs + css/estilo.css + ${requiredHtml.length} HTML validados.`);
