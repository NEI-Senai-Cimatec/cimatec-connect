/**
 * Importador de CSV externo (CB Insights, PitchBook, Tracxn, Crunchbase ou planilhas CIMATEC).
 * Normaliza colunas heterogeneas, deduplica e grava em dados/externos_importados.json
 * para ser incorporado pelo pipeline scripts/etl_bases_cimatec.mjs.
 *
 * Uso:
 *   node scripts/importar_csv_externo.js --file=caminho/arquivo.csv [--fonte="Crunchbase Export"]
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_FILE = path.join(ROOT, "dados", "externos_importados.json");

function parseArgs(argv) {
  const args = {};
  for (const a of argv.slice(2)) {
    const m = a.match(/^--([^=]+)=(.*)$/);
    if (m) args[m[1]] = m[2];
  }
  return args;
}

function parseCsvLine(line, sep) {
  const out = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === sep && !inQ) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function lerCsvFlexivel(filePath) {
  const buf = fs.readFileSync(filePath);
  let text = buf.toString("utf8");
  if (text.includes("\uFFFD")) text = buf.toString("latin1");
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) return [];
  const sep = (lines[0].split(";").length > lines[0].split(",").length) ? ";" : ",";
  const headers = parseCsvLine(lines[0], sep).map(h => h.replace(/^\uFEFF/, "").trim());
  return lines.slice(1).map(l => {
    const cols = parseCsvLine(l, sep);
    const obj = {};
    headers.forEach((h, i) => { obj[h] = cols[i] ?? ""; });
    return obj;
  });
}

function pick(row, candidates) {
  const keys = Object.keys(row);
  for (const c of candidates) {
    const k = keys.find(key => key.toLowerCase().trim() === c.toLowerCase());
    if (k && String(row[k]).trim()) return String(row[k]).trim();
  }
  return "";
}

function normalizarEstagio(raw) {
  const s = String(raw || "").toLowerCase();
  if (/pre-seed|pré-seed|pre seed|angel|anjo/.test(s)) return "Pré-seed";
  if (/seed|semente/.test(s)) return "Seed";
  if (/series a|série a/.test(s)) return "Série A";
  if (/series b|série b/.test(s)) return "Série B";
  if (/series c|série c|growth|late|pe|expansion/.test(s)) return "Growth";
  if (/mvp|proto|valida/.test(s)) return "MVP / Validação";
  if (/ideia|ideacao|ideação/.test(s)) return "Ideação";
  if (/tracao|tração|operacao|operação/.test(s)) return "Tração";
  if (/escala|scale/.test(s)) return "Escala";
  return "";
}

function normalizarSetor(raw) {
  const s = String(raw || "").toLowerCase();
  if (/agtech|agro|agric/.test(s)) return "Agtech";
  if (/health|saude|saúde|med|bio|pharma/.test(s)) return "Healthtech";
  if (/fintech|financ|bank|pay|credit/.test(s)) return "Fintech";
  if (/edtech|educ/.test(s)) return "Edtech";
  if (/ind[uú]stria|manufac|robot|iot|hardware/.test(s)) return "Indústria 4.0";
  if (/energ|clean|green|climate|sustent|esg/.test(s)) return "Energia & ESG";
  if (/logist|mobil|transp/.test(s)) return "Logística & Mobilidade";
  if (/gov|public|civic/.test(s)) return "Govtech";
  if (/ai|ia|intelig|saas|software|cloud|data|cyber|tech/.test(s)) return "TI & SaaS";
  return "Outros";
}

function normalizarRegistroExterno(row, fontePadrao) {
  const nome = pick(row, ["nome", "name", "company_name", "company", "organization name", "startup"]);
  if (!nome) return null;
  const site = pick(row, ["site", "website", "url", "homepage", "domain", "profile_url"]);
  const uf = pick(row, ["uf", "state", "estado"]).toUpperCase().slice(0, 2);
  const cidade = pick(row, ["cidade", "city", "headquarters location"]);
  const cnpj = pick(row, ["cnpj", "tax_id"]).replace(/\D/g, "");
  const setor = normalizarSetor(pick(row, ["setor", "sector", "category", "categories", "industry", "vertical"]));
  const estagio = normalizarEstagio(pick(row, ["estagio", "estágio", "stage", "funding_stage", "last funding type"]));
  const totalCaptado = pick(row, ["total_raised", "totalCaptado", "total funding amount", "funding_range", "raised"]);
  const investidoresRaw = pick(row, ["investidores", "investors", "lead_investors", "top investors"]);
  const investidores = investidoresRaw ? investidoresRaw.split(/[;|,]/).map(x => x.trim()).filter(Boolean).slice(0, 8) : [];
  const programaAceleracao = pick(row, ["programa", "program", "accelerator", "batch"]);
  const descricao = pick(row, ["descricao", "descrição", "description", "short description", "summary"]);
  const anoRaw = parseInt(pick(row, ["ano", "anoFundacao", "year_founded", "founded"]), 10);

  return {
    nome,
    cnpj,
    uf: uf.length === 2 ? uf : "SP",
    cidade: cidade || "Brasil",
    setor,
    estagio: estagio || "Tração",
    descricao: descricao || `${nome}, registro importado de ${fontePadrao}.`,
    site,
    anoFundacao: Number.isFinite(anoRaw) && anoRaw > 1990 ? anoRaw : 2022,
    totalCaptado: totalCaptado || "",
    investidores,
    programaAceleracao: programaAceleracao || "",
    statusCaptacao: totalCaptado ? "Já captou" : "Não informado",
    fonteDados: fontePadrao,
    licencaDados: "Uso institucional CIMATEC",
    verificada: false
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv);
  if (!args.file) {
    console.error("Uso: node scripts/importar_csv_externo.js --file=caminho.csv [--fonte=\"Fonte\"]");
    process.exit(1);
  }
  const fonte = args.fonte || path.basename(args.file);
  const rows = lerCsvFlexivel(path.resolve(args.file));
  const normalizados = rows.map(r => normalizarRegistroExterno(r, fonte)).filter(Boolean);
  let atuais = [];
  if (fs.existsSync(OUT_FILE)) {
    try { atuais = JSON.parse(fs.readFileSync(OUT_FILE, "utf8")); } catch {}
  }
  const mapa = new Map();
  for (const item of [...atuais, ...normalizados]) {
    const chave = (item.cnpj || item.site || `${item.nome}|${item.uf}`).toLowerCase();
    mapa.set(chave, item);
  }
  const resultado = [...mapa.values()];
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(resultado, null, 2), "utf8");
  console.log(`Importados ${normalizados.length} registros de ${args.file}. Total acumulado em dados/externos_importados.json: ${resultado.length}`);
}
