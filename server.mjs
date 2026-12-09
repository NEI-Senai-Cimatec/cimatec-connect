import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import zlib from "node:zlib";
import { pipeline } from "node:stream";
import dotenv from "dotenv";
import { neon } from "@neondatabase/serverless";
import { createRemoteJWKSet, jwtVerify } from "jose";

dotenv.config({ path: ".env.local" });
dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const ROOT = process.cwd();
const DATABASE_URL = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;
const NEON_AUTH_BASE_URL = (process.env.NEON_AUTH_BASE_URL || "").replace(/\/$/, "");
const NEON_AUTH_JWKS_URL = process.env.NEON_AUTH_JWKS_URL || "";

if (!DATABASE_URL || !NEON_AUTH_BASE_URL) {
  console.error("Faltam variáveis DATABASE_URL / NEON_AUTH_BASE_URL no ambiente (.env.local).");
  process.exit(1);
}

const sql = neon(DATABASE_URL);
const JWKS = NEON_AUTH_JWKS_URL ? createRemoteJWKSet(new URL(NEON_AUTH_JWKS_URL)) : null;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".csv": "text/csv; charset=utf-8",
  ".ico": "image/x-icon"
};

function hashIp(ip) {
  const salt = process.env.NEON_BRANCH_ID || "cimatec-connect-lgpd";
  return crypto.createHash("sha256").update(`${salt}:${ip || ""}`).digest("hex");
}

function sendJson(res, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders
  });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return {}; }
}

function originOf(req) {
  const host = req.headers.host || `localhost:${PORT}`;
  const proto = String(req.headers["x-forwarded-proto"] || "http").split(",")[0].trim() || "http";
  return `${proto}://${host}`;
}

function adaptSetCookiesForLocal(setCookieArr, req) {
  const isHttps = originOf(req).startsWith("https://");
  return (setCookieArr || []).map(c => {
    let fixed = c.replace(/;\s*Domain=[^;]+/gi, "");
    // Em http://localhost local, remove atributo Secure e __Secure- prefix se necessário não falha em localhost,
    // mas Chrome/Edge aceitam Secure em localhost; para IP local HTTP sem HTTPS removemos Secure.
    if (!isHttps && !String(req.headers.host || "").startsWith("localhost")) {
      fixed = fixed.replace(/;\s*Secure/gi, "");
    }
    return fixed;
  });
}

async function resolveSession(req) {
  const cookie = req.headers.cookie || "";
  const authHeader = req.headers.authorization || "";
  let authUser = null;

  if (authHeader.startsWith("Bearer ") && JWKS) {
    try {
      const { payload } = await jwtVerify(authHeader.slice(7), JWKS);
      if (payload?.sub) {
        authUser = { id: payload.sub, email: payload.email, name: payload.name };
      }
    } catch { /* inválido */ }
  }

  if (!authUser && cookie) {
    const resp = await fetch(`${NEON_AUTH_BASE_URL}/get-session`, {
      headers: {
        "Cookie": cookie,
        "Origin": originOf(req)
      }
    });
    if (resp.ok) {
      const data = await resp.json().catch(() => null);
      if (data?.user?.email) authUser = data.user;
    }
  }

  if (!authUser?.email) return null;

  const emailLower = authUser.email.toLowerCase();
  let rows = await sql`
    SELECT id, email, nome_completo, empresa_instituicao, nivel_acesso, status_conta, termo_aceito_versao, termo_aceito_em
    FROM public.usuarios
    WHERE lower(email) = ${emailLower}
    LIMIT 1
  `;

  if (!rows.length) {
    rows = await sql`
      INSERT INTO public.usuarios (auth_provider_sub, email, nome_completo, nivel_acesso, termo_aceito_versao, email_verificado_em)
      VALUES (${authUser.id || null}, ${emailLower}, ${authUser.name || emailLower.split("@")[0]}, 'basico', '2026.1', now())
      ON CONFLICT (email) DO UPDATE SET auth_provider_sub = COALESCE(public.usuarios.auth_provider_sub, EXCLUDED.auth_provider_sub)
      RETURNING id, email, nome_completo, empresa_instituicao, nivel_acesso, status_conta, termo_aceito_versao, termo_aceito_em
    `;
  }

  const u = rows[0];
  if (u.status_conta !== "ativo") return null;
  return {
    id: u.id,
    authSub: authUser.id,
    email: u.email,
    nome: u.nome_completo,
    empresa: u.empresa_instituicao || "",
    nivel: u.nivel_acesso,
    papel: u.nivel_acesso === "desenvolvedor" ? "admin" : "user",
    termoVersao: u.termo_aceito_versao,
    termoAceitoEm: u.termo_aceito_em
  };
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;

  if (req.method === "GET" && pathname === "/api/ping") {
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === "GET" && pathname === "/api/health") {
    const [db] = await sql`SELECT 1 AS ok, current_database() AS db`;
    const authResp = await fetch(NEON_AUTH_JWKS_URL);
    return sendJson(res, 200, {
      ok: db?.ok === 1 && authResp.ok,
      database: db?.db,
      neonAuthStatus: authResp.status,
      branch: process.env.NEON_BRANCH || "production"
    });
  }

  if (req.method === "POST" && pathname === "/api/auth/register") {
    const body = await readBody(req);
    const nome = (body.nome || "").trim();
    const email = (body.email || "").trim().toLowerCase();
    const senha = body.senha || "";
    const empresa = (body.empresa || "").trim();
    if (!nome || !email || senha.length < 8) {
      return sendJson(res, 400, { error: "Nome, e-mail válido e senha (mín. 8 caracteres) são obrigatórios." });
    }
    if (!body.aceitouTermos) {
      return sendJson(res, 400, { error: "É obrigatório aceitar os Termos de Uso e a Política de Privacidade (LGPD)." });
    }

    const r = await fetch(`${NEON_AUTH_BASE_URL}/sign-up/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Origin": originOf(req) },
      body: JSON.stringify({ email, password: senha, name: nome })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      return sendJson(res, r.status, { error: data?.message || data?.error?.message || "Erro ao registrar no Neon Auth." });
    }

    const authSub = data?.user?.id || null;
    const rows = await sql`
      INSERT INTO public.usuarios (auth_provider_sub, email, nome_completo, empresa_instituicao, nivel_acesso, termo_aceito_versao, termo_aceito_em)
      VALUES (${authSub}, ${email}, ${nome}, ${empresa || null}, 'basico', '2026.1', now())
      ON CONFLICT (email) DO UPDATE SET
        auth_provider_sub = COALESCE(public.usuarios.auth_provider_sub, EXCLUDED.auth_provider_sub),
        nome_completo = EXCLUDED.nome_completo,
        empresa_instituicao = COALESCE(EXCLUDED.empresa_instituicao, public.usuarios.empresa_instituicao)
      RETURNING id, email, nome_completo, empresa_instituicao, nivel_acesso, termo_aceito_versao, termo_aceito_em
    `;
    const u = rows[0];
    const ipH = hashIp(req.socket?.remoteAddress);
    const ua = (req.headers["user-agent"] || "").slice(0, 200);
    await sql`
      INSERT INTO public.lgpd_consentimentos (usuario_id, tipo_documento, versao, aceito, ip_hash, user_agent)
      VALUES
        (${u.id}, 'termos_uso', '2026.1', true, ${ipH}, ${ua}),
        (${u.id}, 'politica_privacidade', '2026.1', true, ${ipH}, ${ua})
    `;

    const setCookies = adaptSetCookiesForLocal(r.headers.getSetCookie?.() || [], req);
    return sendJson(
      res,
      201,
      {
        usuario: {
          id: u.id,
          email: u.email,
          nome: u.nome_completo,
          nivel: u.nivel_acesso,
          papel: u.nivel_acesso === "desenvolvedor" ? "admin" : "user"
        }
      },
      setCookies.length ? { "Set-Cookie": setCookies } : {}
    );
  }

  if (req.method === "POST" && pathname === "/api/auth/login") {
    const body = await readBody(req);
    const email = (body.email || "").trim().toLowerCase();
    const senha = body.senha || "";
    if (!email || !senha) {
      return sendJson(res, 400, { error: "Informe e-mail e senha." });
    }

    const r = await fetch(`${NEON_AUTH_BASE_URL}/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Origin": originOf(req) },
      body: JSON.stringify({ email, password: senha })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      return sendJson(res, 401, { error: data?.message || "E-mail ou senha inválidos." });
    }

    const authUser = data?.user || {};
    const rows = await sql`
      INSERT INTO public.usuarios (auth_provider_sub, email, nome_completo, nivel_acesso, termo_aceito_versao, ultimo_login_em)
      VALUES (${authUser.id || null}, ${email}, ${authUser.name || email.split("@")[0]}, 'basico', '2026.1', now())
      ON CONFLICT (email) DO UPDATE SET
        auth_provider_sub = COALESCE(public.usuarios.auth_provider_sub, EXCLUDED.auth_provider_sub),
        ultimo_login_em = now()
      RETURNING id, email, nome_completo, empresa_instituicao, nivel_acesso, status_conta
    `;
    const u = rows[0];
    if (u.status_conta !== "ativo") {
      return sendJson(res, 403, { error: "Conta suspensa ou anonimizada." });
    }

    const setCookies = adaptSetCookiesForLocal(r.headers.getSetCookie?.() || [], req);
    return sendJson(
      res,
      200,
      {
        usuario: {
          id: u.id,
          email: u.email,
          nome: u.nome_completo,
          nivel: u.nivel_acesso,
          papel: u.nivel_acesso === "desenvolvedor" ? "admin" : "user"
        }
      },
      setCookies.length ? { "Set-Cookie": setCookies } : {}
    );
  }

  if (req.method === "GET" && pathname === "/api/auth/me") {
    const usuario = await resolveSession(req);
    return sendJson(res, 200, {
      usuario,
      nivel: usuario ? usuario.nivel : "convidado"
    });
  }

  if (req.method === "POST" && pathname === "/api/auth/logout") {
    const cookie = req.headers.cookie || "";
    const r = await fetch(`${NEON_AUTH_BASE_URL}/sign-out`, {
      method: "POST",
      headers: { "Cookie": cookie, "Origin": originOf(req), "Content-Type": "application/json" },
      body: "{}"
    }).catch(() => null);
    const setCookies = adaptSetCookiesForLocal(r?.headers?.getSetCookie?.() || [], req);
    return sendJson(res, 200, { ok: true }, setCookies.length ? { "Set-Cookie": setCookies } : {});
  }

  if (req.method === "POST" && pathname === "/api/auth/forgot-password") {
    const body = await readBody(req);
    const email = (body.email || "").trim().toLowerCase();
    if (!email) return sendJson(res, 400, { error: "Informe seu e-mail." });
    const redirectTo = `${originOf(req)}/login.html?acao=redefinir-senha`;
    const r = await fetch(`${NEON_AUTH_BASE_URL}/request-password-reset`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Origin": originOf(req) },
      body: JSON.stringify({ email, redirectTo })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      return sendJson(res, r.status, { error: data?.message || "Não foi possível enviar o e-mail de recuperação." });
    }
    return sendJson(res, 200, { ok: true, message: "Se o e-mail estiver cadastrado, você receberá as instruções de recuperação." });
  }

  if (req.method === "POST" && pathname === "/api/auth/reset-password") {
    const body = await readBody(req);
    const token = (body.token || "").trim();
    const newPassword = body.novaSenha || "";
    if (!token || newPassword.length < 8) {
      return sendJson(res, 400, { error: "Token inválido ou senha com menos de 8 caracteres." });
    }
    const r = await fetch(`${NEON_AUTH_BASE_URL}/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Origin": originOf(req) },
      body: JSON.stringify({ newPassword, token })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      return sendJson(res, r.status, { error: data?.message || "Não foi possível redefinir a senha. Solicite um novo link." });
    }
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === "POST" && pathname === "/api/auth/change-password") {
    const sessao = await resolveSession(req);
    if (!sessao) {
      return sendJson(res, 401, { error: "Você precisa estar logado para alterar sua senha." });
    }
    const body = await readBody(req);
    const currentPassword = body.senhaAtual || "";
    const newPassword = body.novaSenha || "";
    if (!currentPassword || newPassword.length < 8) {
      return sendJson(res, 400, { error: "Informe a senha atual e uma nova senha com no mínimo 8 caracteres." });
    }
    const r = await fetch(`${NEON_AUTH_BASE_URL}/change-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Origin": originOf(req),
        "Cookie": req.headers.cookie || ""
      },
      body: JSON.stringify({ currentPassword, newPassword, revokeOtherSessions: false })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      return sendJson(res, r.status, { error: data?.message || "Senha atual incorreta ou erro ao alterar senha." });
    }
    const setCookies = adaptSetCookiesForLocal(r.headers.getSetCookie?.() || [], req);
    return sendJson(res, 200, { ok: true }, setCookies.length ? { "Set-Cookie": setCookies } : {});
  }

  if (req.method === "POST" && pathname === "/api/contato") {
    const body = await readBody(req);
    const nome = (body.nome || "").trim();
    const email = (body.email || "").trim();
    const mensagem = (body.mensagem || "").trim();
    if (!nome || !email || !mensagem) {
      return sendJson(res, 400, { error: "Preencha nome, e-mail e mensagem." });
    }
    try {
      await sql`
        INSERT INTO public.audit_logs (acao, entidade, entidade_id, depois)
        VALUES ('CONTATO_INSTITUCIONAL', 'contato', ${email.slice(0, 120)}, ${JSON.stringify({
          nome: nome.slice(0, 120),
          empresa: (body.empresa || "").slice(0, 120),
          perfil: (body.perfil || "Startup").slice(0, 40),
          email: email.slice(0, 120),
          telefone: (body.telefone || "").slice(0, 40),
          mensagem: mensagem.slice(0, 2000)
        })}::jsonb)
      `;
    } catch { /* fallback silencioso caso audit_logs não aceite ator_id null */ }
    return sendJson(res, 201, { ok: true });
  }

  if (req.method === "GET" && pathname === "/api/dev/usuarios") {
    const sessao = await resolveSession(req);
    if (!sessao || sessao.nivel !== "desenvolvedor") {
      return sendJson(res, 403, { error: "Acesso restrito ao perfil Desenvolvedor." });
    }
    const rows = await sql`
      SELECT id, email, nome_completo AS nome, empresa_instituicao AS empresa,
             nivel_acesso AS nivel, status_conta AS "statusConta",
             termo_aceito_versao AS "termoVersao", termo_aceito_em AS "termoAceitoEm"
      FROM public.usuarios
      ORDER BY criado_em DESC
    `;
    return sendJson(res, 200, { usuarios: rows });
  }

  if (req.method === "PATCH" && pathname.startsWith("/api/dev/usuarios/")) {
    const sessao = await resolveSession(req);
    if (!sessao || sessao.nivel !== "desenvolvedor") {
      return sendJson(res, 403, { error: "Apenas Desenvolvedores podem alterar níveis de acesso." });
    }
    const targetId = pathname.split("/")[4];
    const body = await readBody(req);
    if (!["basico", "premium", "desenvolvedor"].includes(body.nivel)) {
      return sendJson(res, 400, { error: "Nível inválido." });
    }
    const results = await sql.transaction([
      sql`SELECT set_config('app.ator_id', ${sessao.id}, true)`,
      sql`SELECT set_config('app.ator_nivel', 'desenvolvedor', true)`,
      sql`
        UPDATE public.usuarios
        SET nivel_acesso = ${body.nivel}
        WHERE id = ${targetId}::uuid
        RETURNING id, email, nome_completo AS nome, nivel_acesso AS nivel
      `
    ]);
    const updated = results[2]?.[0];
    if (!updated) return sendJson(res, 404, { error: "Usuário não encontrado." });
    return sendJson(res, 200, { usuario: updated });
  }

  if (req.method === "POST" && pathname === "/api/startups") {
    const sessao = await resolveSession(req);
    const body = await readBody(req);
    const nome = (body.nome || "").trim();
    if (!nome || !body.cidade || !body.uf || !body.setor || !body.descricao) {
      return sendJson(res, 400, { error: "Preencha nome, cidade, UF, setor e descrição." });
    }
    const baseSlug = nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
    const cnpjDig = (body.cnpj || "").replace(/\D+/g, "").slice(0, 14) || null;

    const rows = await sql`
      INSERT INTO public.startups (
        slug, nome, cnpj, cidade, uf, regiao, capital, lat, lng, setor, estagio, modelo, publico,
        ano_fundacao, tamanho_time, investimento, tecnologias, marco_legal, site, email_institucional,
        descricao, status_moderacao, cadastrado_por
      ) VALUES (
        ${slug}, ${nome}, ${cnpjDig}, ${body.cidade}, ${body.uf}, ${body.regiao || "Nordeste"},
        ${!!body.capital}, ${body.lat || null}, ${body.lng || null}, ${body.setor},
        ${body.estagio || null}, ${body.modelo || null}, ${body.publico || null},
        ${body.anoFundacao ? Number(body.anoFundacao) : null}, ${body.tamanhoTime || null},
        ${body.investimento || null}, ${body.tecnologias || []}, ${!!body.marcoLegal},
        ${body.site || null}, ${body.email || null}, ${body.descricao},
        'pendente', ${sessao ? sessao.id : null}
      )
      RETURNING id, slug, nome, status_moderacao AS status
    `;
    return sendJson(res, 201, { startup: rows[0] });
  }

  if (req.method === "GET" && pathname === "/api/startups/pendentes") {
    const sessao = await resolveSession(req);
    if (!sessao || sessao.nivel !== "desenvolvedor") {
      return sendJson(res, 403, { error: "Acesso restrito ao perfil Desenvolvedor." });
    }
    const rows = await sql`
      SELECT id, slug, nome, cnpj, cidade, uf, setor, descricao, criado_em AS "criadoEm", status_moderacao AS status
      FROM public.startups
      WHERE status_moderacao = 'pendente'
      ORDER BY criado_em DESC
    `;
    return sendJson(res, 200, { startups: rows });
  }

  if (req.method === "PATCH" && pathname.startsWith("/api/startups/") && pathname.endsWith("/moderar")) {
    const sessao = await resolveSession(req);
    if (!sessao || sessao.nivel !== "desenvolvedor") {
      return sendJson(res, 403, { error: "Apenas Desenvolvedores podem moderar startups." });
    }
    const id = Number(pathname.split("/")[3]);
    const body = await readBody(req);
    if (!["publicado", "recusado"].includes(body.decisao)) {
      return sendJson(res, 400, { error: "Decisão inválida." });
    }
    const results = await sql.transaction([
      sql`
        UPDATE public.startups
        SET status_moderacao = ${body.decisao}, moderado_por = ${sessao.id}, moderado_em = now()
        WHERE id = ${id}
        RETURNING id, nome, status_moderacao AS status
      `,
      sql`
        INSERT INTO public.audit_logs (ator_id, acao, entidade, entidade_id, depois)
        VALUES (${sessao.id}, 'MODERAR_STARTUP', 'startups', ${String(id)}, ${JSON.stringify({ status: body.decisao })}::jsonb)
      `
    ]);
    return sendJson(res, 200, { startup: results[0]?.[0] || null });
  }

  return sendJson(res, 404, { error: "Endpoint não encontrado." });
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url, originOf(req));
    if (urlObj.pathname.startsWith("/api/")) {
      return await handleApi(req, res, urlObj);
    }

    let relPath = decodeURIComponent(urlObj.pathname);
    if (relPath === "/") relPath = "/index.html";
    const safePath = path.normalize(relPath).replace(/^(\.\.[\/\\])+/, "");
    const filePath = path.join(ROOT, safePath);

    // Bloqueia acesso a arquivos sensíveis ou de ambiente via HTTP
    const base = path.basename(filePath);
    if (!filePath.startsWith(ROOT) || base.startsWith(".env") || base === ".neon" || base === "server.mjs" || safePath.includes("node_modules")) {
      res.writeHead(403);
      return res.end("Acesso negado.");
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Arquivo não encontrado.");
    }

    const ext = path.extname(filePath).toLowerCase();
    const comprimir = [".html", ".css", ".js", ".json", ".svg", ".csv"].includes(ext);
    const acceptEnc = String(req.headers["accept-encoding"] || "");
    const usarGzip = comprimir && /\bgzip\b/i.test(acceptEnc);
    const cacheControl = ext === ".html" ? "no-cache" : "public, max-age=604800";

    const headers = {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": cacheControl,
      "Vary": "Accept-Encoding"
    };
    if (usarGzip) headers["Content-Encoding"] = "gzip";

    res.writeHead(200, headers);
    const stream = fs.createReadStream(filePath);
    if (usarGzip) {
      pipeline(stream, zlib.createGzip({ level: 6 }), res, () => {});
    } else {
      pipeline(stream, res, () => {});
    }
  } catch (err) {
    console.error(err);
    sendJson(res, 500, { error: "Erro interno no servidor." });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`CIMATEC Connect ativo em http://0.0.0.0:${PORT} (Neon Postgres + Neon Auth)`);
});
