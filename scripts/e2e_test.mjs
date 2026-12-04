import { spawn } from "node:child_process";
import dotenv from "dotenv";
import { neon } from "@neondatabase/serverless";

dotenv.config({ path: ".env.local" });
const sql = neon(process.env.DATABASE_URL);
const PORT = 3099;
const BASE = `http://localhost:${PORT}`;

const srv = spawn(process.execPath, ["server.mjs"], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: ["ignore", "pipe", "pipe"]
});

await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("Server startup timeout")), 10000);
  srv.stdout.on("data", chunk => {
    if (chunk.toString().includes("CIMATEC Connect ativo")) {
      clearTimeout(timer);
      resolve();
    }
  });
  srv.stderr.on("data", chunk => console.error("[srv stderr]", chunk.toString()));
});

const testEmail = `e2e.teste.${Date.now()}@fieb.org.br`;
let ok = false;
try {
  // 1. Static HTML
  const home = await fetch(`${BASE}/index.html`);
  if (home.status !== 200) throw new Error(`GET /index.html -> ${home.status}`);

  // 2. Health (Neon Postgres + Neon Auth JWKS)
  const health = await fetch(`${BASE}/api/health`).then(r => r.json());
  console.log("E2E_HEALTH:", health);
  if (!health.ok) throw new Error("Health check failed");

  // 3. Register via Neon Auth + Postgres + LGPD consent
  const regResp = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      nome: "Teste E2E Neon",
      empresa: "SENAI CIMATEC",
      email: testEmail,
      senha: "SenhaForte#2026",
      aceitouTermos: true
    })
  });
  const regData = await regResp.json();
  console.log("E2E_REGISTER:", regResp.status, regData);
  if (regResp.status !== 201 || regData.usuario?.nivel !== "basico") {
    throw new Error("Register failed");
  }

  const rawCookies = regResp.headers.getSetCookie?.() || [];
  const cookieHeader = rawCookies.map(c => c.split(";")[0]).join("; ");

  // 4. Session restore (/api/auth/me)
  const me = await fetch(`${BASE}/api/auth/me`, {
    headers: { Cookie: cookieHeader }
  }).then(r => r.json());
  console.log("E2E_ME:", me);
  if (!me.usuario || me.nivel !== "basico") throw new Error("Session check failed");

  // 5. RBAC block check (basico cannot access /api/dev/usuarios)
  const devBlock = await fetch(`${BASE}/api/dev/usuarios`, {
    headers: { Cookie: cookieHeader }
  });
  console.log("E2E_RBAC_DEV_BLOCK:", devBlock.status);
  if (devBlock.status !== 403) throw new Error(`Expected 403, got ${devBlock.status}`);

  // 6. Logout
  const out = await fetch(`${BASE}/api/auth/logout`, {
    method: "POST",
    headers: { Cookie: cookieHeader }
  });
  console.log("E2E_LOGOUT:", out.status);
  if (out.status !== 200) throw new Error("Logout failed");

  ok = true;
} finally {
  // Limpa usuário temporário do E2E
  await sql`DELETE FROM public.usuarios WHERE lower(email) = ${testEmail}`.catch(() => {});
  await sql`DELETE FROM neon_auth."user" WHERE lower(email) = ${testEmail}`.catch(() => {});
  srv.kill();
}

if (!ok) process.exit(1);
console.log("E2E_ALL_PASSED");
