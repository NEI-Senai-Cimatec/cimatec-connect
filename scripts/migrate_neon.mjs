import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { neon } from "@neondatabase/serverless";

dotenv.config({ path: ".env.local" });
dotenv.config();

const connStr = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;
if (!connStr) {
  console.error("DATABASE_URL não encontrada no .env.local");
  process.exit(1);
}

const sql = neon(connStr);

// Divide SQL respeitando blocos $$...$$ e strings com aspas simples
function splitSqlStatements(text) {
  const stmts = [];
  let cur = "";
  let inSingle = false;
  let inDollar = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (!inDollar && !inSingle && ch === "-" && next === "-") {
      while (i < text.length && text[i] !== "\n") i++;
      continue;
    }
    if (!inSingle && ch === "$" && next === "$") {
      inDollar = !inDollar;
      cur += "$$";
      i++;
      continue;
    }
    if (!inDollar && ch === "'") {
      inSingle = !inSingle;
      cur += ch;
      continue;
    }
    if (!inDollar && !inSingle && ch === ";") {
      const trimmed = cur.trim();
      if (trimmed) stmts.push(trimmed);
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) stmts.push(cur.trim());
  return stmts;
}

const rawSql = fs.readFileSync(path.resolve("neon/schema_neon.sql"), "utf8");
const stmts = splitSqlStatements(rawSql);
console.log(`Executando ${stmts.length} declarações SQL via HTTP (porta 443) no Neon...`);

for (let i = 0; i < stmts.length; i++) {
  await sql.query(stmts[i]);
}

const tables = await sql.query(`
  SELECT table_schema, table_name
  FROM information_schema.tables
  WHERE table_schema IN ('public', 'neon_auth')
  ORDER BY table_schema, table_name
`);
console.log("TABELAS_NEON_OK:", tables);
