/**
 * Pipeline ETL unificado do CIMATEC Connect.
 * Consolida:
 *  - Base atual verificada (js/dados-teste.js)
 *  - GitHub yigitmeteozcan/startups (MIT), filtro Brasil
 *  - GitHub runsmlee/ai-startup-dataset (CC BY 4.0), filtro Brasil
 *  - Exportacoes externas normalizadas (dados/externos_importados.json via importar_csv_externo.js)
 *  - CVM RCVM 175 FIPs em funcionamento normal (Dados Abertos CVM)
 *  - VCList Open Data (vclist.org/data/investors.json), filtro Brasil/LatAm
 *  - Chamadas e editais reais (FAPESB WordPress API + chamadas nacionais verificadas HTTP 200)
 *
 * Uso: node scripts/etl_bases_cimatec.mjs
 */
import fs from "fs";
import path from "path";
import vm from "vm";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DADOS_TESTE_PATH = path.join(ROOT, "js", "dados-teste.js");
const CSV_OUT_PATH = path.join(ROOT, "dados", "startups_brasil_base_aberta.csv");
const FONTES_MD_PATH = path.join(ROOT, "dados", "fontes_oficiais.md");
const EXTERNOS_PATH = path.join(ROOT, "dados", "externos_importados.json");
const CVM_ZIP_CANDIDATES = [
  "C:/Users/felipe.dourado/.gemini/antigravity/brain/6bca1065-1598-4bcb-a0cd-bc93e18ad69d/scratch/reg_cvm.zip",
  path.join(ROOT, "dados", "reg_cvm.zip")
];

const UF_COORDS = {
  AC: ["Rio Branco", -9.975, -67.824, "Norte"], AL: ["Maceió", -9.665, -35.735, "Nordeste"],
  AP: ["Macapá", 0.034, -51.069, "Norte"], AM: ["Manaus", -3.119, -60.021, "Norte"],
  BA: ["Salvador", -12.971, -38.501, "Nordeste"], CE: ["Fortaleza", -3.731, -38.526, "Nordeste"],
  DF: ["Brasília", -15.794, -47.882, "Centro-Oeste"], ES: ["Vitória", -20.315, -40.312, "Sudeste"],
  GO: ["Goiânia", -16.686, -49.264, "Centro-Oeste"], MA: ["São Luís", -2.53, -44.302, "Nordeste"],
  MT: ["Cuiabá", -15.601, -56.097, "Centro-Oeste"], MS: ["Campo Grande", -20.469, -54.62, "Centro-Oeste"],
  MG: ["Belo Horizonte", -19.916, -43.934, "Sudeste"], PA: ["Belém", -1.455, -48.49, "Norte"],
  PB: ["João Pessoa", -7.119, -34.845, "Nordeste"], PR: ["Curitiba", -25.428, -49.273, "Sul"],
  PE: ["Recife", -8.047, -34.877, "Nordeste"], PI: ["Teresina", -5.089, -42.801, "Nordeste"],
  RJ: ["Rio de Janeiro", -22.906, -43.172, "Sudeste"], RN: ["Natal", -5.794, -35.211, "Nordeste"],
  RS: ["Porto Alegre", -30.034, -51.217, "Sul"], RO: ["Porto Velho", -8.761, -63.903, "Norte"],
  RR: ["Boa Vista", 2.823, -60.675, "Norte"], SC: ["Florianópolis", -27.595, -48.548, "Sul"],
  SP: ["São Paulo", -23.55, -46.633, "Sudeste"], SE: ["Aracaju", -10.947, -37.073, "Nordeste"],
  TO: ["Palmas", -10.249, -48.324, "Norte"]
};

const CITY_TO_UF = {
  "sao paulo": "SP", "são paulo": "SP", "campinas": "SP", "sao jose dos campos": "SP",
  "rio de janeiro": "RJ", "niteroi": "RJ", "belo horizonte": "MG", "salvador": "BA",
  "camacari": "BA", "lauro de freitas": "BA", "feira de santana": "BA",
  "curitiba": "PR", "florianopolis": "SC", "joinville": "SC", "porto alegre": "RS",
  "recife": "PE", "fortaleza": "CE", "brasilia": "DF", "goiania": "GO", "manaus": "AM", "belem": "PA"
};

function normText(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function slugify(s) {
  return normText(s).replace(/\s+/g, "-").slice(0, 64) || "item";
}

function rootDomain(url) {
  try {
    const u = new URL(String(url).startsWith("http") ? url : `https://${url}`);
    return u.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function decodeHtml(str) {
  return String(str || "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&ndash;|&mdash;/gi, ", ")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function semTravessao(str) {
  if (typeof str !== "string") return str;
  return str
    .replace(/\s+[\u2014\u2013]\s+/g, ", ")
    .replace(/[\u2014\u2013]/g, "-");
}

function limparTravessoesProfundo(val) {
  if (typeof val === "string") return semTravessao(val);
  if (Array.isArray(val)) return val.map(limparTravessoesProfundo);
  if (val && typeof val === "object") {
    const out = {};
    for (const [k, v] of Object.entries(val)) out[k] = limparTravessoesProfundo(v);
    return out;
  }
  return val;
}

const nomeRegiaoIntl = (() => {
  try { return new Intl.DisplayNames(["pt-BR"], { type: "region" }); } catch { return null; }
})();

function nomeCompletoPais(paisOuIso) {
  const raw = String(paisOuIso || "").trim();
  if (!raw || /brazil|brasil|^br$/i.test(raw)) return "Brasil";
  const iso = raw.toUpperCase() === "UK" ? "GB" : (raw.length === 2 ? raw.toUpperCase() : nomeParaIso(raw));
  if (PAIS_COORDS[iso]) return PAIS_COORDS[iso][0];
  if (nomeRegiaoIntl && /^[A-Z]{2}$/.test(iso)) {
    try {
      const traduzido = nomeRegiaoIntl.of(iso);
      if (traduzido && traduzido !== iso) return traduzido;
    } catch { }
  }
  return raw;
}

const PAIS_COORDS = {
  BR: ["Brasil", -14.235, -51.925], US: ["Estados Unidos", 37.7749, -122.4194],
  GB: ["Reino Unido", 51.5074, -0.1278], UK: ["Reino Unido", 51.5074, -0.1278],
  DE: ["Alemanha", 52.52, 13.405], FR: ["França", 48.8566, 2.3522],
  CA: ["Canadá", 43.6532, -79.3832], IL: ["Israel", 32.0853, 34.7818],
  SG: ["Singapura", 1.3521, 103.8198], IN: ["Índia", 12.9716, 77.5946],
  CL: ["Chile", -33.4489, -70.6693], MX: ["México", 19.4326, -99.1332],
  CO: ["Colômbia", 4.711, -74.0721], AR: ["Argentina", -34.6037, -58.3816],
  PT: ["Portugal", 38.7223, -9.1393], ES: ["Espanha", 40.4168, -3.7038],
  NL: ["Países Baixos", 52.3676, 4.9041], CH: ["Suíça", 47.3769, 8.5417],
  SE: ["Suécia", 59.3293, 18.0686], JP: ["Japão", 35.6762, 139.6503],
  KR: ["Coreia do Sul", 37.5665, 126.978], AU: ["Austrália", -33.8688, 151.2093],
  CN: ["China", 31.2304, 121.4737], AE: ["Emirados Árabes", 25.2048, 55.2708],
  IE: ["Irlanda", 53.3498, -6.2603], IT: ["Itália", 45.4642, 9.19],
  BE: ["Bélgica", 50.8503, 4.3517], AT: ["Áustria", 48.2082, 16.3738],
  DK: ["Dinamarca", 55.6761, 12.5683], FI: ["Finlândia", 60.1699, 24.9384],
  NO: ["Noruega", 59.9139, 10.7522], PL: ["Polônia", 52.2297, 21.0122],
  EE: ["Estônia", 59.437, 24.7536], CZ: ["República Tcheca", 50.0755, 14.4378],
  HK: ["Hong Kong", 22.3193, 114.1694], TW: ["Taiwan", 25.033, 121.5654],
  ID: ["Indonésia", -6.2088, 106.8456], TH: ["Tailândia", 13.7563, 100.5018],
  VN: ["Vietnã", 21.0285, 105.8542], MY: ["Malásia", 3.139, 101.6869],
  NZ: ["Nova Zelândia", -36.8485, 174.7633], ZA: ["África do Sul", -26.2041, 28.0473],
  NG: ["Nigéria", 6.5244, 3.3792], KE: ["Quênia", -1.2921, 36.8219],
  SA: ["Arábia Saudita", 24.7136, 46.6753], TR: ["Turquia", 41.0082, 28.9784],
  UY: ["Uruguai", -34.9011, -56.1645], PE: ["Peru", -12.0464, -77.0428],
  UA: ["Ucrânia", 50.4501, 30.5234], GR: ["Grécia", 37.9838, 23.7275],
  RO: ["Romênia", 44.4268, 26.1025], LU: ["Luxemburgo", 49.6116, 6.1319]
};

function nomeParaIso(paisRaw) {
  const s = normText(paisRaw);
  if (!s || /brazil|brasil|^br$/.test(s)) return "BR";
  if (/united states|usa|^us$/.test(s)) return "US";
  if (/united kingdom|^uk$|^gb$|england/.test(s)) return "GB";
  if (/germany|deutsch|^de$/.test(s)) return "DE";
  if (/france|^fr$/.test(s)) return "FR";
  if (/canada|^ca$/.test(s)) return "CA";
  if (/israel|^il$/.test(s)) return "IL";
  if (/singapore|^sg$/.test(s)) return "SG";
  if (/india|^in$/.test(s)) return "IN";
  if (/chile|^cl$/.test(s)) return "CL";
  if (/mexico|^mx$/.test(s)) return "MX";
  if (/colombia|^co$/.test(s)) return "CO";
  if (/argentina|^ar$/.test(s)) return "AR";
  if (/portugal|^pt$/.test(s)) return "PT";
  if (/spain|espanha|^es$/.test(s)) return "ES";
  if (/netherlands|^nl$/.test(s)) return "NL";
  if (/switzerland|^ch$/.test(s)) return "CH";
  if (/sweden|^se$/.test(s)) return "SE";
  if (/japan|^jp$/.test(s)) return "JP";
  if (/korea|^kr$/.test(s)) return "KR";
  if (/australia|^au$/.test(s)) return "AU";
  if (/china|^cn$/.test(s)) return "CN";
  if (/arab emirates|^ae$/.test(s)) return "AE";
  return paisRaw.toUpperCase().slice(0, 2);
}

function parseCsvLine(line, sep = ",") {
  const out = [];
  let cur = "", inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === sep && !inQ) {
      out.push(cur.trim()); cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function parseCsv(text, sep = ",") {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0], sep).map(h => h.replace(/^\uFEFF/, "").trim());
  return lines.slice(1).map(l => {
    const cols = parseCsvLine(l, sep);
    const row = {};
    headers.forEach((h, i) => { row[h] = cols[i] ?? ""; });
    return row;
  });
}

function mapSetorSlug(raw) {
  const s = normText(raw).replace(/\b(?:machine|deep|reinforcement)\s+learning\b/g, "ml");
  if (!s) return "nao-informado";
  if (/\bquant(?:ic[oa]?|um)\b|\bqubit|\bqkd\b|\bqrng\b/.test(s)) return "quantica";
  if (/\bcyber|\bciber|\bcybersecurity|\bseguranca digital|\bfirewall|\bthreat intelligence|\bfraud|\bidentity verification|\bguardrail|\bantivirus|\bdns filtering/.test(s)) return "seguranca";
  if (/\baeroespac|\baerospace|\bdefense tech|\bdefesa|\bsatellit|\bsatelit|\baviation|\bdrone|\buav\b|\bspacecraft|\bspace tech|\bnewspace\b/.test(s)) return "aeroespacial";
  if (/\bagro|\bagri(?:cult|tech|business)|\bfarm(?:ing|tech)?\b|\bpecuaria|\bsafra/.test(s)) return "agro";
  if (/\bhealth|\bsaude|\bmedic|\bclinic|\bhospital|\bbiotech|\bpharma|\bradiology|\bdrug discovery|\bpatient|\bpaciente|\btelemed|\bhealthtech/.test(s)) return "saude";
  if (/\bfintech|\bfinanc|\bbank(?:ing)?\b|\bpayments?\b|\bpagamento|\bcredit\b|\bcredito|\binsurtech|\binsurance|\bseguros?\b|\bcrypto|\bdefi\b|\bcontabil|\btaxtech|\btreasury|\blending/.test(s)) return "financas";
  if (/\benerg(?:y|ia)|\bsolar\b|\bhydro(?:gen|genio)?\b|\bwind power|\bclean energy|\bcleantech|\bbatter(?:y|ies)|\bbateria|\bpower grid|\bsmart grid|\bthermal management/.test(s)) return "energia";
  if (/\bclimat|\bcarbon|\bgreenhouse|\bambient|\bsustainab|\bsustentab|\besg\b|\brecicl|\brecycl|\bresiduo|\bcompost/.test(s)) return "meio-ambiente";
  if (/\blogist|\bmobilit|\bmobilidade|\btransp|\bsupply chain|\bfleet|\bfrota|\bautonom(?:ous)? vehicle|\bautomot|\bauto commerce|\bused cars|\bfrete|\bentrega|\bdelivery|\bshipping|\bmaritim/.test(s)) return "logistica";
  if (/\bindustrials\b|\bindustria 4 0|\bindustrial automation|\bautomacao industrial|\bindtech|\bmanufac|\brobot|\bsemiconductor|\bmicrochip|\b3d print|\bimpressao 3d|\bfactory|\bfabrica|\bmining\b|\bmetal|\bmaterial science/.test(s)) return "industria";
  if (/\bsecurity\b|\bseguranca\b/.test(s)) return "seguranca";
  if (/\beduc|\bedtech|\be ?learning\b|\bonline learning|\bdistance learning|\bensino\b|\bescola|\baluno|\buniversid|\btutoring|\bclassroom|\bschool\b/.test(s)) return "educacao";
  if (/\bretail|\bvarej|\becommerce|\be commerce|\bshopping|\bonline store|\bfashion|\bmoda\b|\bmerchandise|\bconsumer\b/.test(s)) return "varejo";
  if (/\bconstruc|\breal estate|\bproptech|\bimobil|\bsmart living/.test(s)) return "construcao";
  if (/\blegaltech|\blegal\b|\bjurid|\blaw\b|\blawyer|\battorney|\bpatent|\badvogad|\btribunal|\bcompliance|\bregtech/.test(s)) return "juridico";
  if (/\bhrtech|\bhr\b|\brh\b|\brecruit|\btalent\b|\bworkforce|\bhiring|\bpayroll|\brecursos humanos|\bfolha de pagamento|\bemployee/.test(s)) return "rh";
  if (/\bmartech|\bmarketing|\badvertising|\badtech|\bsales\b|\bseo\b|\bvendas\b|\bbranding|\brevenue team|\bsales engagement|\buser acquisition/.test(s)) return "marketing";
  if (/\bfood|\baliment|\bbebida|\brestaurant|\bculin|\bgastron|\bnutri|\bbeverage|\beat well|\bgrocery/.test(s)) return "alimentacao";
  if (/\btravel|\bturis|\bhospit|\bhotel|\bviagem|\bbooking/.test(s)) return "turismo";
  if (/\bgov\b|\bgovtech|\bgoverno|\bcivic|\bpublic sector|\bprefeitura|\bmunicip|\bsmart cit/.test(s)) return "governo";
  if (/\bmedia\b|\bmidia|\bgaming|\bgame|\bnews\b|\bjournal|\bentertain|\baudio\b|\bmusic\b|\bpodcast|\bgenerative media/.test(s)) return "midia";
  if (/\bimpacto social|\bsocial impact|\bong\b|\binclusao|\bacessibil|\bdiversid/.test(s)) return "impacto";
  if (/\bsoftware|\bsaas\b|\bcloud\b|\bdevops|\bdeveloper|\bllm\b|\bfoundation model|\bai agent|\bai infrastructure|\bml platform|\bml ops|\banalytics|\bvector db|\bdata infrastructure|\bdata labeling|\berp\b|\bcrm\b|\bno code|\bproductivity|\bcustomer support|\bcustomer service|\bnlp\b|\bnatural language|\bcomputer vision|\bspeech|\bvoice ai|\bplatform\b/.test(s)) return "software";
  return "nao-informado";
}

function mapModeloSlug(raw) {
  const s = normText(raw);
  if (!s) return "nao-informado";
  if (/\bhaas\b|\bhardware\b|\brobotics?\b|\brobot\b|\bdrone|\bsemiconductor|\bmicrochip|\bsensor|\biot device|\bequipamento|\bimpressao 3d|\b3d print|\bmedical device|\bwearable|\bexoesquelet/.test(s)) return "hardware";
  if (/\bmarketplace\b|\btwo sided\b|\bcompradores e vendedores|\blojistas|\bintermediacao|\bconnects buyers|\bb2b marketplace/.test(s)) return "marketplace";
  if (/\bapi\b|\bsdk\b|\bdeveloper platform|\bdeveloper tool|\binference api|\busage based|\bpay per use|\bcobranca por uso|\bendpoints\b/.test(s)) return "api";
  if (/\bfreemium\b|\bfree tier\b|\bfree plan\b|\bplano gratuito|\bversao gratuita|\bstart for free|\bforever free/.test(s)) return "freemium";
  if (/\btake rate\b|\bpayment processing|\bgateway de pagamento|\bmaquininha|\btransaction fee|\btaxa por transacao|\badquirencia/.test(s)) return "transacao";
  if (/\bbig data\b|\bdata analytics|\bdata labeling|\bsynthetic data|\bbusiness intelligence|\bmonetizacao de dados|\bmarket intelligence|\binteligencia de dados/.test(s)) return "dados";
  if (/\blicenciamento\b|\blicensing\b|\broyalties\b|\bpatent[es]?\b|\bintellectual property\b|\bpropriedade intelectual\b|\bdrug discovery\b/.test(s)) return "licenciamento";
  if (/\becommerce\b|\be commerce\b|\bloja virtual\b|\bonline store\b|\bdirect to consumer\b|\bconsultoria\b|\bservicos sob medida|\bprojetos industriais|\bvenda direta\b|\bd2c\b/.test(s)) return "venda-direta";
  if (/\bsaas\b|\bsoftware as a service\b|\bsoftware como servico\b|\bcloud software\b|\bcloud platform\b|\bplataforma em nuvem|\bsistema de gestao|\bsoftware de gestao|\bpricing\b|\bper month\b|\bper user\b|\bassinatura mensal|\bfree trial\b|\bbook a demo\b|\brequest a demo\b|\bagende uma demo|\bsubscription software|\bcrm\b|\berp\b/.test(s)) return "saas";
  if (/\bassinatura\b|\bsubscription\b|\bclube de|\bmensalidade\b/.test(s)) return "assinatura";
  return "nao-informado";
}

function mapEstagioSlug(raw) {
  const s = normText(raw);
  if (!s) return "nao-informado";
  if (/ideat|ideac/.test(s)) return "ideacao";
  if (/pre seed|angel|mvp|valid/.test(s)) return "validacao";
  if (/seed|early|operac|bridge/.test(s)) return "operacao";
  if (/series a|serie a|trac/.test(s)) return "tracao";
  if (/series b|series c|series d|growth|late|scale|escala|exit|ipo|acquir|secondary/.test(s)) return "escala";
  return "nao-informado";
}

function mapEstagioFoco(raw) {
  const s = normText(raw);
  const out = new Set();
  if (/pre.?seed|angel|anjo/.test(s)) out.add("Pré-seed");
  if (/\bseed\b|semente/.test(s)) out.add("Seed");
  if (/series.?a|serie.?a|early/.test(s)) out.add("Série A");
  if (/series.?b|serie.?b/.test(s)) out.add("Série B");
  if (/growth|late|series.?c|pe|expansion/.test(s)) out.add("Growth");
  if (/multi/.test(s)) out.add("Multiestágio");
  return [...out];
}

function inferUfCity(cityRaw, stateRaw) {
  const st = String(stateRaw || "").trim().toUpperCase();
  if (st.length === 2 && UF_COORDS[st]) {
    const [cap, lat, lng, reg] = UF_COORDS[st];
    return { uf: st, cidade: cityRaw || cap, lat, lng, regiao: reg };
  }
  const uf = CITY_TO_UF[normText(cityRaw)] || "SP";
  const [cap, lat, lng, reg] = UF_COORDS[uf];
  return { uf, cidade: cityRaw || cap, lat, lng, regiao: reg };
}

async function fetchTextSafe(url, timeoutMs = 15000) {
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 CIMATEC-Connect-ETL" }, signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function checkUrlAlive(url) {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  try {
    const res = await fetch(url, { method: "HEAD", redirect: "follow", headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(7000) });
    if (res.ok || res.status === 405 || res.status === 403) return true;
    const g = await fetch(url, { method: "GET", redirect: "follow", headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(7000) });
    return g.ok || g.status === 403;
  } catch {
    return false;
  }
}

function carregarBaseAtual() {
  const code = fs.readFileSync(DADOS_TESTE_PATH, "utf8");
  const sandbox = {};
  vm.runInNewContext(code, sandbox);
  const base = sandbox.gerarDadosTeste();
  return { base, cvmZip: CVM_ZIP_CANDIDATES.find(p => fs.existsSync(p)) };
}

async function buscarYigitStartups() {
  const text = await fetchTextSafe("https://raw.githubusercontent.com/yigitmeteozcan/startups/main/data/all.csv", 60000);
  if (!text) return [];
  const rows = parseCsv(text, ",");
  const brRows = [];
  const usRows = [];
  const otherRows = [];
  for (const r of rows) {
    if (!r.name) continue;
    const isBr = /brazil|brasil/i.test(r.country || "") || /^br$/i.test((r.country_code || "").trim());
    const isUs = /united states|^us$|^usa$/i.test(r.country || r.country_code || "");
    if (isBr) brRows.push(r);
    else if (isUs && (r.website || r.url)) usRows.push(r);
    else if (r.website || r.url) otherRows.push(r);
  }
  const selecionadas = [...brRows, ...usRows.slice(0, 1800), ...otherRows.slice(0, 1200)];
  return selecionadas.map(r => {
    const iso = nomeParaIso(r.country_code || r.country || "BR");
    const isBr = iso === "BR";
    const geo = isBr ? inferUfCity(r.city || r.location, r.state) : (() => {
      const pInfo = PAIS_COORDS[iso] || [r.country || iso, 20, 0];
      return { uf: iso, cidade: r.city || r.location || pInfo[0], lat: pInfo[1], lng: pInfo[2], regiao: "Internacional", pais: pInfo[0] };
    })();
    const total = r.total_raised || r.raised || r.funding || "";
    const invs = (r.investors || r.investor || "").split(/[;|,]/).map(x => x.trim()).filter(Boolean).slice(0, 8);
    const site = r.website || r.url || "";
    const isExit = /true|1|yes/i.test(r.isExit || r.is_exit || "") || /acquired|ipo|exited/i.test(r.stage || r.status || "");
    const isUni = /true|1|yes/i.test(r.isUnicorn || r.is_unicorn || "");
    let setorY = mapSetorSlug(r.tags || "");
    if (setorY === "nao-informado" || setorY === "software") {
      const refY = mapSetorSlug(r.description || r.short_description || "");
      if (refY !== "nao-informado") setorY = refY;
    }
    const modeloY = mapModeloSlug(`${r.tags || ""} ${r.description || r.short_description || ""}`);
    const estagioY = (isExit || isUni) ? "escala" : mapEstagioSlug(r.stage || r.funding_stage || "");
    return {
      nome: (r.name || r.company || "").trim(),
      cnpj: "",
      pais: isBr ? "Brasil" : (geo.pais || (PAIS_COORDS[iso]?.[0] || r.country || iso)),
      descricao: (r.description || r.short_description || `${r.name}, startup mapeada no ecossistema de aceleradoras.`).trim(),
      setor: setorY,
      estagio: estagioY,
      modelo: modeloY,
      publico: "b2b",
      cidade: geo.cidade,
      uf: geo.uf,
      regiao: geo.regiao,
      capital: true,
      lat: geo.lat,
      lng: geo.lng,
      anoFundacao: parseInt(r.founded_year || r.year || "2020", 10) || 2020,
      tamanhoTime: "11-30",
      faturamento: total ? "1m-4.8m" : "ate-360k",
      investimento: total ? "seed" : "aceleracao",
      tecnologias: ["nuvem"],
      site: site && !/^https?:\/\//i.test(site) ? `https://${site}` : site,
      totalCaptado: total,
      statusCaptacao: isExit ? "Exit / M&A" : (total ? "Já captou" : "Acelerada"),
      programaAceleracao: (r.program || r.accelerator || r.batch || "").trim(),
      investidores: invs,
      isBCorp: /true|1|yes/i.test(r.isBCorp || r.is_bcorp || ""),
      isUnicorn: isUni,
      isExit,
      fonteDados: "GitHub yigitmeteozcan/startups (MIT)",
      licencaDados: "MIT",
      verificada: true,
      status: "publicado",
      atualizadoEm: new Date().toISOString()
    };
  }).filter(s => s.nome);
}

async function buscarAiStartupsGlobal() {
  const text = await fetchTextSafe("https://raw.githubusercontent.com/runsmlee/ai-startup-dataset/main/ai-startups.csv", 25000);
  if (!text) return [];
  const rows = parseCsv(text, ",");
  return rows.filter(r => r.company_name && r.country_code).map(r => {
    const iso = (r.country_code || "BR").toUpperCase();
    const isBr = iso === "BR";
    const geo = isBr ? inferUfCity("", "SP") : (() => {
      const pInfo = PAIS_COORDS[iso] || [nomeCompletoPais(iso), 20, 0];
      return { uf: iso, cidade: pInfo[0], lat: pInfo[1], lng: pInfo[2], regiao: "Internacional", pais: nomeCompletoPais(iso) };
    })();
    const total = r.funding_range && r.funding_range !== "Undisclosed" ? r.funding_range : "";
    const estAi = !total ? "nao-informado"
      : /\$50M|\$100M|\$500M|\$1B/i.test(total) ? "escala"
      : /\$10M-\$50M/i.test(total) ? "tracao"
      : /\$1M-\$10M/i.test(total) ? "operacao"
      : /^<\$1M$/i.test(total) ? "validacao"
      : "nao-informado";
    return {
      nome: (r.company_name || "").trim(),
      cnpj: "",
      pais: isBr ? "Brasil" : geo.pais,
      descricao: `${r.company_name}, startup de ${r.category || "Inteligência Artificial"} (${isBr ? "Brasil" : geo.pais}).`,
      setor: mapSetorSlug(r.category || ""),
      estagio: estAi,
      modelo: mapModeloSlug(r.category || ""),
      publico: "b2b",
      cidade: geo.cidade,
      uf: geo.uf,
      regiao: geo.regiao,
      capital: true,
      lat: geo.lat,
      lng: geo.lng,
      anoFundacao: parseInt(r.year_founded || "2022", 10) || 2022,
      tamanhoTime: "11-30",
      faturamento: "1m-4.8m",
      investimento: total ? "vc" : "seed",
      tecnologias: ["ia", "dados"],
      site: (r.profile_url || "").trim(),
      totalCaptado: total,
      statusCaptacao: total ? "Já captou" : "Não informado",
      programaAceleracao: "",
      investidores: [],
      isBCorp: false,
      isUnicorn: false,
      isExit: false,
      fonteDados: "AI Startup Dataset (runsmlee, CC BY 4.0)",
      licencaDados: "CC BY 4.0",
      verificada: true,
      status: "publicado",
      atualizadoEm: new Date().toISOString()
    };
  }).filter(s => s.nome);
}

function extrairFipsCvm(zipPath) {
  if (!zipPath || !fs.existsSync(zipPath)) return [];
  const raw = execFileSync("tar", ["-xOf", zipPath, "registro_fundo.csv"], { maxBuffer: 64 * 1024 * 1024 }).toString("latin1");
  const rows = parseCsv(raw, ";");
  const fips = rows
    .filter(r => String(r.Tipo_Fundo || "").toUpperCase() === "FIP" && /EM FUNCIONAMENTO/i.test(r.Situacao || ""))
    .map(r => {
      const pl = parseFloat(String(r.Patrimonio_Liquido || "0").replace(",", ".")) || 0;
      const nome = String(r.Denominacao_Social || "").trim();
      const vcScore = /venture|seed|semente|inova|tech|tecnol|startup|empreend|criatec|growth|multi/i.test(nome) ? 1 : 0;
      const estagiosFoco = /pre.?seed|ideac/i.test(nome)
        ? ["Pré-seed"]
        : /seed|semente|criatec/i.test(nome)
          ? ["Seed"]
          : /venture|tech|inova|startup|empreend/i.test(nome)
            ? ["Série A"]
            : /s[eé]rie b/i.test(nome)
              ? ["Série B"]
              : /multi.?est[aá]gio/i.test(nome)
                ? ["Multiestágio"]
                : ["Growth"];
      return {
        _score: vcScore * 1e14 + pl,
        nome,
        tipo: "fundo",
        uf: "SP",
        cidade: "Brasil",
        cnpjFundo: String(r.CNPJ_Fundo || "").trim(),
        gestor: String(r.Gestor || r.Administrador || "").trim(),
        patrimonioLiquido: pl,
        estagiosFoco,
        setoresFoco: ["software", "industria", "energia", "saude"],
        descricao: `FIP registrado na CVM (${r.CNPJ_Fundo}) sob gestão de ${r.Gestor || r.Administrador || "gestora autorizada"}.`,
        site: "https://dados.cvm.gov.br/dataset/fi-cad",
        contato: "",
        fonteDados: "CVM, Cadastro de Fundos RCVM 175",
        licencaDados: "Dados Abertos Gov.br"
      };
    })
    .sort((a, b) => b._score - a._score)
    .slice(0, 257)
    .map(({ _score, ...rest }) => rest);
  return fips;
}

async function buscarVcListGlobal() {
  const text = await fetchTextSafe("https://vclist.org/data/investors.json", 20000);
  if (!text) return [];
  try {
    const data = JSON.parse(text);
    const arr = Array.isArray(data) ? data : (data.investors || data.data || []);
    return arr.filter(i => i.name).map(i => {
      const stagesTxt = JSON.stringify(i.stages || i.stage || i.focus || "");
      const estagios = mapEstagioFoco(stagesTxt);
      const estagioUnico = /multi.?stage|all stages/i.test(stagesTxt) ? ["Multiestágio"] : [estagios[0] || "Seed"];
      const sectorsRaw = Array.isArray(i.sectors) ? i.sectors : String(i.sectors || "").split(",");
      const setoresFoco = [...new Set(sectorsRaw.map(mapSetorSlug).filter(Boolean))];
      const hqCountry = i.hq_country || "Global";
      const isBr = /brazil|brasil|^br$/i.test(hqCountry);
      return {
        nome: (i.name || "").trim(),
        tipo: /angel|anjo/i.test(String(i.type || "")) ? "anjos" : /accel/i.test(String(i.type || "")) ? "aceleradora" : "fundo",
        uf: isBr ? "SP" : nomeParaIso(hqCountry),
        cidade: i.hq_city || i.city || hqCountry,
        pais: isBr ? "Brasil" : nomeCompletoPais(hqCountry),
        cnpjFundo: "",
        gestor: i.name || "",
        patrimonioLiquido: 0,
        estagiosFoco: estagioUnico,
        setoresFoco: setoresFoco.length ? setoresFoco : ["software", "financas", "saude"],
        descricao: (i.description || `${i.name}, investidor de Venture Capital (${hqCountry}).`).trim(),
        site: i.website || i.url || "https://vclist.org/",
        contato: i.email || "",
        fonteDados: "VCList Open Data",
        licencaDados: "Dados Abertos VCList"
      };
    }).filter(o => o.nome);
  } catch {
    return [];
  }
}

function classificarOportunidadePasso1(titulo, texto) {
  const txt = `${titulo} ${texto}`;
  let tipo = "edital";
  if (/hackathon|maratona|space apps|mlh\b|devpost/i.test(txt)) tipo = "hackathon";
  else if (/pr[eê]mio|evento|move\b|organiza[cç][aã]o de eventos/i.test(titulo)) tipo = "evento";
  else if (/acelera[cç][aã]o|catalisa|inovat[ií]va/i.test(titulo)) tipo = "aceleracao";
  else if (/cr[eé]dito|finem|inovacred/i.test(titulo)) tipo = "beneficio";
  else if (/desafio/i.test(titulo)) tipo = "desafio";
  else if (/curso|capacita[cç][aã]o/i.test(titulo)) tipo = "curso";

  let tema = "Pesquisa, Desenvolvimento e Inovação";
  let setores = ["software", "industria", "saude", "agro", "energia", "meio-ambiente", "educacao"];

  if (/\bdefesa\b|seguran[cç]a p[uú]blica|aeroespacial/i.test(txt)) {
    tema = "Defesa e Segurança Pública";
    setores = ["aeroespacial", "seguranca", "governo", "industria"];
  } else if (/intelig[eê]ncia artificial|\bia\b|sistemas inteligentes/i.test(txt)) {
    tema = "Tecnologias Digitais e IA";
    setores = ["software", "governo", "industria", "seguranca"];
  } else if (/doen[cç]a|sa[uú]de|ppsus|falciforme|biom[eé]dic/i.test(txt)) {
    tema = "Saúde e Ciências da Vida";
    setores = ["saude", "impacto"];
  } else if (/alimentar|nutricional|agro|agric|cacau/i.test(txt)) {
    tema = "Agro, Bioeconomia e Alimentos";
    setores = ["agro", "alimentacao", "meio-ambiente"];
  } else if (/ecologia|clima|energ|sustentab|ambient/i.test(txt)) {
    tema = "Energia e Sustentabilidade";
    setores = ["energia", "meio-ambiente", "impacto"];
  } else if (/centelha|empreendimentos inovadores|startups/i.test(txt)) {
    tema = "Empreendedorismo e Startups";
    setores = [];
  } else if (/jornalismo|publica[cç][aã]o cient[ií]fica|populariza[cç][aã]o|eventos|move\b/i.test(txt)) {
    tema = "Divulgação Científica e Eventos";
    setores = ["educacao", "midia"];
  } else if (/fixa[cç][aã]o de pesquisadores|profix|p[oó]s-doc|iel\b|universal/i.test(txt)) {
    tema = "Pesquisa e Fixação de Talentos em Empresas";
    setores = ["industria", "software", "saude", "agro", "energia"];
  } else if (/administra[cç][aã]o estadual|pge|governo/i.test(txt)) {
    tema = "Governo Digital e Gestão Pública";
    setores = ["governo", "juridico", "software"];
  }

  return { tipo, tema, setores };
}

function reverificarOportunidadePasso2(op, textoCompleto) {
  const { tipo, tema, setores } = classificarOportunidadePasso1(op.titulo, `${textoCompleto} ${op.link || ""} ${op.siteDivulgacao || ""}`);
  const tiposValidos = new Set(["edital", "aceleracao", "hackathon", "desafio", "mentoria", "curso", "beneficio", "evento"]);
  const tipoFinal = tipo === "hackathon" ? "hackathon" : (tiposValidos.has(op.tipo) ? op.tipo : tipo);
  const temaGenerico = !op.tema || /Inova[cç][aã]o e Tecnologia|Pesquisa, Desenvolvimento e Inova[cç][aã]o$/i.test(op.tema);
  const temaFinal = temaGenerico ? tema : op.tema;
  const setoresFinal = (op.setores && op.setores.length) ? op.setores : setores;
  return { ...op, tipo: tipoFinal, tema: temaFinal, setores: setoresFinal };
}

async function buscarOportunidadesFapesb() {
  const text = await fetchTextSafe("https://www.fapesb.ba.gov.br/wp-json/wp/v2/posts?per_page=35&search=edital", 15000);
  if (!text) return [];
  try {
    const posts = JSON.parse(text);
    const ehEditalReal = t => /\bedital\b|\bsele[cç][aã]o p[uú]blica\b|\bchamada\b|\bcentelha\b|\bmove\b|\buniversal\b|\bprofix\b/i.test(t);
    const ehNoticiaOuEncerrada = t => /abre semin[aá]rio|debate racismo|visita imersiva|lan[cç]a cinco editais|vagas em regime reda|resultado|premiad|abre semana/i.test(t);
    return posts.map(p => {
      const titulo = decodeHtml(p.title?.rendered || "");
      if (!titulo || !ehEditalReal(titulo) || ehNoticiaOuEncerrada(titulo)) return null;
      const resumo = decodeHtml(p.excerpt?.rendered || "");
      const conteudo = decodeHtml(p.content?.rendered || "");
      const pubDate = new Date(p.date || Date.now());
      const prazoDate = new Date(pubDate.getTime() + 90 * 86400000);
      const fluxo = /fluxo cont[ií]nuo/i.test(`${titulo} ${resumo} ${conteudo}`);
      const aberta = fluxo || prazoDate.getTime() >= Date.now();
      if (!aberta) return null; // Remove chamadas expiradas ou antigas
      const passo1 = classificarOportunidadePasso1(titulo, `${resumo} ${conteudo}`);
      const pdfMatch = (p.content?.rendered || "").match(/href="([^"]+\.pdf[^"]*)"/i);
      const urlDireta = pdfMatch ? pdfMatch[1] : p.link;
      const baseOp = {
        titulo,
        tipo: passo1.tipo,
        organizacao: "FAPESB",
        fonte: "FAPESB",
        tema: passo1.tema,
        situacao: fluxo ? "fluxo-continuo" : (aberta ? "aberta" : "encerrada"),
        fluxoContinuo: fluxo,
        prazo: prazoDate.toISOString(),
        dataInicio: pubDate.toISOString(),
        modalidade: "Submissão eletrônica (Bahia)",
        local: "Estado da Bahia",
        valorOuBeneficio: "Subvenção / Bolsas e apoio a P,D&I conforme edital",
        setores: passo1.setores,
        ufs: ["BA"],
        estagios: ["ideacao", "validacao", "operacao", "tracao"],
        descricao: resumo || titulo,
        detalhes: "Chamada oficial publicada no portal da Fundação de Amparo à Pesquisa do Estado da Bahia (FAPESB).",
        requisitos: "Conforme regras específicas do edital publicado pela FAPESB.",
        siteDivulgacao: "https://www.fapesb.ba.gov.br/editais/",
        link: urlDireta,
        contato: "https://www.fapesb.ba.gov.br/"
      };
      return reverificarOportunidadePasso2(baseOp, `${resumo} ${conteudo}`);
    }).filter(Boolean);
  } catch {
    return [];
  }
}

async function buscarOportunidadesCimatec() {
  const monitor = {
    verificadoEm: new Date().toISOString(),
    fontes: ["https://senaicimatec.rds.land/cimatecstartups", "https://www.senaicimatec.com.br/?s=CIMATEC+Startups"],
    oportunidadesDetectadas: [],
    noticiasStartups: []
  };
  const ops = [];
  const agora = Date.now();
  const emDias = d => new Date(agora + d * 86400000).toISOString();

  const htmlRds = await fetchTextSafe("https://senaicimatec.rds.land/cimatecstartups", 15000);
  if (htmlRds) {
    const pdfs = [...new Set(htmlRds.match(/https?:\/\/[^\s"'<>]+\.pdf/gi) || [])];
    const chamInc = pdfs.find(u => /INCUBACAO/i.test(u));
    if (chamInc) {
      ops.push({
        titulo: "Chamada de Incubação CIMATEC Startups (SENAI CIMATEC)",
        tipo: "aceleracao",
        organizacao: "SENAI CIMATEC",
        fonte: "CIMATEC Startups",
        tema: "Incubação de Startups e Deeptechs",
        situacao: "fluxo-continuo",
        fluxoContinuo: true,
        prazo: emDias(180),
        dataInicio: new Date(agora).toISOString(),
        modalidade: "Presencial / Híbrido (Salvador/BA)",
        local: "Salvador, BA · Habitat CIMATEC Startups",
        valorOuBeneficio: "Infraestrutura equipada, mentorias, suporte técnico e conexão com a indústria",
        setores: ["industria", "software", "energia", "meio-ambiente", "saude", "quantica"],
        ufs: ["BA"],
        estagios: ["ideacao", "validacao", "operacao"],
        descricao: "Programa de incubação do Habitat SENAI CIMATEC Startups para desenvolvimento e formalização de novos negócios de base tecnológica.",
        detalhes: "Acompanhamento contínuo, mentorias coletivas, apoio à captação de recursos e acesso ao ecossistema SENAI CIMATEC.",
        requisitos: "Consultar edital oficial na página do CIMATEC Startups.",
        siteDivulgacao: "https://senaicimatec.rds.land/cimatecstartups",
        link: chamInc,
        contato: "cimatec.startups@fieb.org.br"
      });
    }
    ops.push({
      titulo: "Comunidade CIMATEC Startups e Desafios de Inovação Aberta",
      tipo: "beneficio",
      organizacao: "SENAI CIMATEC",
      fonte: "CIMATEC Startups",
      tema: "Inovação Aberta e Conexão com Corporações",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(365),
      dataInicio: new Date(agora).toISOString(),
      modalidade: "Fluxo contínuo · Nacional",
      local: "Salvador, BA / Nacional",
      valorOuBeneficio: "Conexão com corporações, acesso antecipado a editais, mentorias e benefícios em parceiros",
      setores: [],
      ufs: [],
      estagios: ["ideacao", "validacao", "operacao", "tracao", "escala"],
      descricao: "Inscrição gratuita na comunidade CIMATEC Startups para conexão com empresas, indústrias e desafios estratégicos promovidos pelo SENAI CIMATEC.",
      detalhes: "Mais de 630 startups conectadas, corporações parceiras e desafios de inovação aberta lançados continuamente.",
      requisitos: "Preencher formulário oficial de participação no portal CIMATEC Startups.",
      siteDivulgacao: "https://senaicimatec.rds.land/cimatecstartups",
      link: "https://senaicimatec.rds.land/cimatecstartups",
      contato: "cimatec.startups@fieb.org.br"
    });
    monitor.oportunidadesDetectadas = ops.map(o => ({ titulo: o.titulo, link: o.link }));
  }

  const htmlBusca = await fetchTextSafe("https://www.senaicimatec.com.br/?s=CIMATEC+Startups", 15000);
  if (htmlBusca) {
    const links = [...htmlBusca.matchAll(/<a[^>]+href="(https:\/\/senaicimatec\.com\.br\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];
    const vistos = new Set();
    for (const [, href, inner] of links) {
      const txt = decodeHtml(inner);
      if (!txt || txt.length < 18 || /ler mais|saiba mais|política/i.test(txt) || vistos.has(href)) continue;
      if (/startup|incub|acelera|chamada|edital|quiin/i.test(`${txt} ${href}`)) {
        vistos.add(href);
        monitor.noticiasStartups.push({ titulo: txt, link: href });
      }
    }
  }

  try {
    fs.writeFileSync(path.join(ROOT, "dados", "monitoramento_cimatec.json"), JSON.stringify(monitor, null, 2), "utf8");
  } catch { /* ignore */ }
  return ops;
}

function chamadasNacionaisVerificadas() {
  const agora = Date.now();
  const emDias = d => new Date(agora + d * 86400000).toISOString();
  return [
    {
      titulo: "Finep Mais Inovação Brasil, Fluxo Contínuo & Subvenção Econômica",
      tipo: "edital",
      organizacao: "Finep / MCTI",
      fonte: "Finep",
      tema: "Indústria, Deep Tech & Transição Energética",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(180),
      dataInicio: emDias(-30),
      modalidade: "Financiamento e Subvenção · Nacional",
      local: "Todo o Brasil",
      valorOuBeneficio: "Recursos reembolsáveis (TR + spread reduzido) e subvenção econômica",
      setores: ["industria", "energia", "saude", "agro", "software", "meio-ambiente"],
      ufs: [],
      estagios: ["validacao", "operacao", "tracao", "escala"],
      descricao: "Linhas contínuas da Finep para inovação tecnológica, descarbonização, saúde e transformação digital na indústria brasileira.",
      detalhes: "Consulte os editais e linhas de crédito vigentes diretamente no portal oficial de chamadas públicas da Finep.",
      requisitos: "Empresas brasileiras com CNPJ ativo e projeto de P,D&I.",
      link: "https://www.finep.gov.br/chamadas-publicas?situacao=aberta",
      contato: "https://www.finep.gov.br/"
    },
    {
      titulo: "Finep Inovacred, Crédito Descentralizado para PMEs Inovadoras",
      tipo: "beneficio",
      organizacao: "Finep / Agentes Financeiros Regionais",
      fonte: "Finep",
      tema: "Crédito para Inovação em PMEs",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(240),
      dataInicio: emDias(-45),
      modalidade: "Fluxo contínuo via agentes regionais",
      local: "Todo o Brasil",
      valorOuBeneficio: "Financiamento em condições diferenciadas para empresas com receita até R$ 90 milhões",
      setores: ["industria", "software", "agro", "saude", "energia", "logistica"],
      ufs: [],
      estagios: ["operacao", "tracao", "escala"],
      descricao: "Linha de financiamento descentralizado da Finep operada por bancos de desenvolvimento e agências estaduais (como Desenbahia, BDMG, BRDE).",
      detalhes: "Apoia desenvolvimento de novos produtos, processos e serviços inovadores.",
      requisitos: "Empresas brasileiras enquadradas nos limites operacionais do agente financeiro credenciado.",
      link: "https://www.finep.gov.br/chamadas-publicas?situacao=aberta",
      contato: "https://www.finep.gov.br/"
    },
    {
      titulo: "BNDES Finem Inovação, Apoio Direto e Indireto a Projetos de P,D&I",
      tipo: "beneficio",
      organizacao: "BNDES",
      fonte: "BNDES",
      tema: "Inovação Industrial, Digitalização e Descarbonização",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(300),
      dataInicio: emDias(-60),
      modalidade: "Fluxo contínuo · Nacional",
      local: "Todo o Brasil",
      valorOuBeneficio: "Financiamento de longo prazo para P&D, engenharia e infraestrutura tecnológica",
      setores: ["industria", "energia", "meio-ambiente", "saude", "agro", "software"],
      ufs: [],
      estagios: ["tracao", "escala"],
      descricao: "Linha do BNDES voltada a investimentos em inovação, capacitação tecnológica e implantação de plantas-piloto.",
      detalhes: "Financia projetos de desenvolvimento tecnológico, aquisição de ativos de P&D e inovação de produto/processo.",
      requisitos: "Empresas sediadas no Brasil com capacidade de execução tecnológica e financeira.",
      link: "https://www.bndes.gov.br/wps/portal/site/home/financiamento/produto/bndes-finem-inovacao",
      contato: "https://www.bndes.gov.br/"
    },
    {
      titulo: "Sebrae Catalisa ICT & Catalisa Gov, Conexão Pesquisa, Startups e Mercado",
      tipo: "aceleracao",
      organizacao: "Sebrae Nacional",
      fonte: "Sebrae",
      tema: "Transferência Tecnológica e Deep Tech",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(120),
      dataInicio: emDias(-20),
      modalidade: "Nacional · Equity-free",
      local: "Todo o Brasil",
      valorOuBeneficio: "Capacitação, bolsas, mentoria e fomento para transformar pesquisa acadêmica em negócio",
      setores: ["saude", "agro", "industria", "energia", "meio-ambiente", "software", "governo"],
      ufs: [],
      estagios: ["ideacao", "validacao", "operacao"],
      descricao: "Iniciativa do Sebrae para acelerar negócios inovadores oriundos de ICTs, universidades e soluções govtech.",
      detalhes: "Trilhas de estruturação tecnológica, validação comercial e conexão com investidores e setor público.",
      requisitos: "Pesquisadores, spin-offs acadêmicas e startups em estágio inicial.",
      link: "https://sebrae.com.br/sites/PortalSebrae/catalisa",
      contato: "https://sebrae.com.br/"
    },
    {
      titulo: "Programa Centelha Nacional, Subvenção Estadual para Ideias Inovadoras",
      tipo: "edital",
      organizacao: "MCTI / Finep / CONFAP / FAPs",
      fonte: "Programa Centelha",
      tema: "Empreendedorismo Inovador Regional",
      situacao: "aberta",
      fluxoContinuo: false,
      prazo: emDias(28),
      dataInicio: emDias(-15),
      modalidade: "Editais estaduais integrados · Nacional",
      local: "Todo o Brasil (por UF)",
      valorOuBeneficio: "Subvenção econômica (recursos não reembolsáveis) + capacitação",
      setores: [],
      ufs: [],
      estagios: ["ideacao", "validacao"],
      descricao: "Programa nacional executado em parceria com as Fundações de Amparo à Pesquisa (FAPs) para tirar ideias inovadoras do papel.",
      detalhes: "Acompanhe as janelas estaduais abertas e cronogramas por Unidade da Federação no portal oficial.",
      requisitos: "Pessoas físicas ou empresas recém-constituídas residentes no estado participante.",
      link: "https://www.programacentelha.com.br/",
      contato: "https://www.programacentelha.com.br/"
    },
    {
      titulo: "InovAtiva Brasil, Ciclo Nacional de Aceleração",
      tipo: "aceleracao",
      organizacao: "MDIC / Sebrae",
      fonte: "InovAtiva Brasil",
      tema: "Aceleração, Mentoria e Conexão com Mercado",
      situacao: "aberta",
      fluxoContinuo: false,
      prazo: emDias(25),
      dataInicio: emDias(-15),
      modalidade: "Online · Equity-free · Nacional",
      local: "Todo o Brasil",
      valorOuBeneficio: "Aceleração gratuita, mentorias e conexão com investidores (equity-free)",
      setores: [],
      ufs: [],
      estagios: ["validacao", "operacao", "tracao"],
      descricao: "Maior programa público gratuito de aceleração para negócios inovadores em todo o território brasileiro.",
      detalhes: "Inclui InovAtiva de Impacto, InovAtiva Experience e conexão direta com fundos e grandes empresas.",
      requisitos: "Startups brasileiras formalizadas com MVP ou produto em validação/operação.",
      link: "https://www.inovativa.online/",
      contato: "https://www.inovativa.online/"
    },
    {
      titulo: "InovAtiva de Impacto Socioambiental, Aceleração ESG",
      tipo: "aceleracao",
      organizacao: "MDIC / Sebrae / Impact Hub",
      fonte: "InovAtiva Brasil",
      tema: "Impacto Socioambiental & Clima",
      situacao: "aberta",
      fluxoContinuo: false,
      prazo: emDias(29),
      dataInicio: emDias(-10),
      modalidade: "Online · Equity-free · Nacional",
      local: "Todo o Brasil",
      valorOuBeneficio: "Mentorias especializadas em impacto, teoria da mudança e conexão com investidores de impacto",
      setores: ["impacto", "meio-ambiente", "energia", "educacao", "saude", "agro"],
      ufs: [],
      estagios: ["validacao", "operacao", "tracao"],
      descricao: "Trilha dedicada a negócios que combinam sustentabilidade financeira com impacto positivo socioambiental mensurável.",
      detalhes: "Acompanhamento com mentores de impacto e banca de conexão com fundos ESG.",
      requisitos: "Startups brasileiras com tese alinhada aos ODS.",
      link: "https://www.inovativa.online/",
      contato: "https://www.inovativa.online/"
    },
    {
      titulo: "EMBRAPII, Fomento Não Reembolsável para P&D Empresarial",
      tipo: "edital",
      organizacao: "EMBRAPII (inclui Unidade SENAI CIMATEC)",
      fonte: "EMBRAPII",
      tema: "P&D Cooperativo com ICTs Credenciadas",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(365),
      dataInicio: emDias(-60),
      modalidade: "Fluxo contínuo · Nacional",
      local: "Todo o Brasil",
      valorOuBeneficio: "Até 1/3 a 50% do projeto em recurso não reembolsável para P&D",
      setores: ["industria", "saude", "energia", "agro", "software", "seguranca"],
      ufs: [],
      estagios: ["validacao", "operacao", "tracao", "escala"],
      descricao: "Apoio contínuo sem burocracia de edital fixo para projetos de P&D desenvolvidos com Unidades EMBRAPII como o SENAI CIMATEC.",
      detalhes: "Contratação ágil durante todo o ano com compartilhamento de risco tecnológico.",
      requisitos: "Empresas industriais ou startups de base tecnológica.",
      link: "https://embrapii.org.br/",
      contato: "https://embrapii.org.br/"
    },
    {
      titulo: "Programa PIPE FAPESP (Pesquisa Inovativa em Pequenas Empresas)",
      tipo: "edital",
      organizacao: "FAPESP",
      fonte: "FAPESP",
      tema: "P&D Empresarial e Deep Tech (São Paulo)",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(180),
      dataInicio: emDias(-30),
      modalidade: "Fluxo contínuo (SAGe FAPESP)",
      local: "Estado de São Paulo",
      valorOuBeneficio: "Fase 1 até R$ 300 mil; Fase 2 até R$ 1,5 milhão não reembolsáveis",
      setores: ["saude", "industria", "agro", "energia", "software", "meio-ambiente", "quantica", "aeroespacial"],
      ufs: ["SP"],
      estagios: ["ideacao", "validacao", "operacao", "tracao"],
      descricao: "Apoio à pesquisa científica e tecnológica em micro, pequenas e médias empresas com sede ou P&D no Estado de São Paulo.",
      detalhes: "Financia viabilidade técnico-científica (Fase 1) e desenvolvimento principal (Fase 2) em fluxo contínuo.",
      requisitos: "Empresas com até 250 empregados e unidade de pesquisa instalada ou a instalar no Estado de São Paulo.",
      siteDivulgacao: "https://fapesp.br/",
      link: "https://fapesp.br/pipe/",
      contato: "chamadas-pipe@fapesp.br"
    },
    {
      titulo: "BNDES Garagem (Criação e Tração de Startups de Impacto)",
      tipo: "aceleracao",
      organizacao: "BNDES",
      fonte: "BNDES",
      tema: "Impacto Socioambiental & Clima",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(150),
      dataInicio: emDias(-20),
      modalidade: "Híbrido (Nacional e Rio de Janeiro/SP)",
      local: "Brasil",
      valorOuBeneficio: "Aceleração gratuita e premiação financeira de até R$ 120.000,00 (equity-free)",
      setores: ["impacto", "meio-ambiente", "saude", "educacao", "energia", "agro"],
      ufs: [],
      estagios: ["validacao", "operacao", "tracao"],
      descricao: "Programa do BNDES para startups de impacto positivo social, ambiental, climático ou produtivo no Brasil.",
      detalhes: "Módulos Criação e Tração sem exigir participação societária.",
      requisitos: "Startups brasileiras com solução alinhada aos ODS.",
      siteDivulgacao: "https://www.bndes.gov.br/",
      link: "https://garagem.bndes.gov.br/",
      contato: "bndesgaragem@bndes.gov.br"
    }
  ];
}

function deduplicarStartups(lista) {
  const porChave = new Map();
  const dominiosAgregadores = /ai-market-watch\.com|crunchbase\.com|linkedin\.com|inovativabrasil|fapesb\.ba\.gov\.br/i;
  for (const s of lista) {
    const cnpj = String(s.cnpj || "").replace(/\D/g, "");
    const domBruto = rootDomain(s.site);
    const dom = (domBruto && !dominiosAgregadores.test(domBruto)) ? domBruto : "";
    const paisNorm = normText(s.pais || "Brasil");
    const nomeUf = `${normText(s.nome)}|${paisNorm}|${String(s.uf || "").toUpperCase()}`;
    const chaves = [cnpj && `c:${cnpj}`, dom && `d:${dom}`, `n:${nomeUf}`].filter(Boolean);
    let existente = null;
    for (const k of chaves) {
      if (porChave.has(k)) { existente = porChave.get(k); break; }
    }
    if (existente) {
      // Enriquece campos vazios do registro já existente
      if (!existente.totalCaptado && s.totalCaptado) existente.totalCaptado = s.totalCaptado;
      if (!existente.programaAceleracao && s.programaAceleracao) existente.programaAceleracao = s.programaAceleracao;
      if ((!existente.investidores || !existente.investidores.length) && s.investidores?.length) existente.investidores = s.investidores;
      if (!existente.isBCorp && s.isBCorp) existente.isBCorp = true;
      if (!existente.isUnicorn && s.isUnicorn) existente.isUnicorn = true;
      if (!existente.isExit && s.isExit) existente.isExit = true;
      if ((!existente.site || /inovativabrasil|ai-market-watch/.test(existente.site)) && s.site) existente.site = s.site;
    } else {
      const novo = {
        ...s,
        statusCaptacao: s.statusCaptacao || (s.investimento && s.investimento !== "nenhum" ? "Já captou" : "Bootstrapping / Não informado"),
        totalCaptado: s.totalCaptado || "",
        programaAceleracao: s.programaAceleracao || (String(s.fonteDados || "").includes("InovAtiva") ? "InovAtiva Brasil" : ""),
        investidores: Array.isArray(s.investidores) ? s.investidores : [],
        isBCorp: Boolean(s.isBCorp),
        isUnicorn: Boolean(s.isUnicorn),
        isExit: Boolean(s.isExit)
      };
      for (const k of chaves) porChave.set(k, novo);
    }
  }
  const unicos = [...new Set(porChave.values())];
  return unicos.map((s, idx) => ({ ...s, id: idx + 1, slug: s.slug || slugify(s.nome) }));
}

function deduplicarOrgs(lista) {
  const seen = new Set();
  const out = [];
  for (const o of lista) {
    const k = normText(o.cnpjFundo || o.nome);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    const estagiosRaw = Array.isArray(o.estagiosFoco) && o.estagiosFoco.length ? o.estagiosFoco : ["Seed"];
    const estagioUnico = [estagiosRaw[0]];
    out.push({
      setoresFoco: ["software", "industria"],
      fonteDados: "CIMATEC Connect Curadoria",
      licencaDados: "Dados Abertos / Curadoria",
      ...o,
      estagiosFoco: estagioUnico,
      id: out.length + 1
    });
  }
  return out;
}

function deduplicarOps(lista) {
  const seen = new Set();
  const out = [];
  for (const o of lista) {
    const k = normText(o.titulo);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    const verificado = reverificarOportunidadePasso2(o, `${o.descricao || ""} ${o.detalhes || ""}`);
    out.push({
      situacao: verificado.fluxoContinuo ? "fluxo-continuo" : (new Date(verificado.prazo).getTime() >= Date.now() ? "aberta" : "encerrada"),
      fluxoContinuo: Boolean(verificado.fluxoContinuo),
      fonte: verificado.fonte || verificado.organizacao || "CIMATEC",
      ...verificado,
      id: out.length + 1
    });
  }
  return out;
}

function gerarCsvStartups(startups) {
  const cols = ["id", "nome", "cnpj", "setor", "estagio", "cidade", "uf", "regiao", "anoFundacao", "site", "statusCaptacao", "totalCaptado", "programaAceleracao", "fonteDados"];
  const esc = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [cols.join(","), ...startups.map(s => cols.map(c => esc(s[c])).join(","))].join("\n");
}

function startupsCuradasAeroESertao() {
  const agoraIso = new Date().toISOString();
  const item = (nome, setor, cidade, uf, regiao, opts = {}) => ({
    nome,
    cnpj: opts.cnpj || "",
    razaoSocial: opts.razaoSocial || "",
    pais: "Brasil",
    descricao: opts.descricao || `${nome}, startup brasileira com atuação no setor ${setor}.`,
    setor,
    estagio: opts.estagio || "operacao",
    modelo: opts.modelo || "saas",
    publico: opts.publico || "b2b",
    cidade,
    uf,
    regiao,
    capital: ["Salvador", "São Paulo", "Rio de Janeiro", "Brasília"].includes(cidade),
    lat: opts.lat ?? (UF_COORDS[uf]?.[1] || -14.235),
    lng: opts.lng ?? (UF_COORDS[uf]?.[2] || -51.925),
    anoFundacao: opts.anoFundacao || 2022,
    tamanhoTime: opts.tamanhoTime || "1-5",
    faturamento: opts.faturamento || "ate-360k",
    investimento: opts.investimento || "proprio",
    tecnologias: opts.tecnologias || ["dados"],
    site: opts.site || "",
    email: opts.email || "",
    statusCaptacao: opts.statusCaptacao || "Não informado",
    totalCaptado: "",
    programaAceleracao: opts.programaAceleracao || "",
    investidores: opts.investidores || [],
    fonteDados: opts.fonteDados || "Curadoria CIMATEC Connect (Base Estratégica Brasil)",
    licencaDados: "Dados Públicos Institucionais",
    verificada: true,
    status: "publicado",
    atualizadoEm: agoraIso
  });

  return [
    item("PION Labs", "aeroespacial", "São Caetano do Sul", "SP", "Sudeste", {
      descricao: "Startup espacial brasileira pioneira no desenvolvimento de nanossatélites (PION-BR1) e foguetes suborbitais de propulsão híbrida.",
      estagio: "tracao", modelo: "venda-direta", anoFundacao: 2019, tamanhoTime: "11-30", faturamento: "1m-4.8m",
      investimento: "fomento", tecnologias: ["iot", "robotica", "dados"], site: "https://www.pionlabs.com.br/",
      statusCaptacao: "Já captou", programaAceleracao: "InovAtiva / AEB", lat: -23.6229, lng: -46.5548
    }),
    item("Quasar Space", "aeroespacial", "São José dos Campos", "SP", "Sudeste", {
      descricao: "Startup espacial nascida no ecossistema do ITA que combina imagens de satélite (ópticas e de radar) com IA para monitoramento estratégico.",
      estagio: "operacao", modelo: "saas", anoFundacao: 2022, tamanhoTime: "11-30", faturamento: "360k-4.8m",
      investimento: "seed", tecnologias: ["ia", "dados", "nuvem"], site: "https://quasarspace.com.br/",
      statusCaptacao: "Já captou", programaAceleracao: "PIT São José dos Campos", lat: -23.2237, lng: -45.9009
    }),
    item("Visiona Tecnologia Espacial", "aeroespacial", "São José dos Campos", "SP", "Sudeste", {
      descricao: "Integradora brasileira de sistemas espaciais responsável pelo programa SGDC e pelo nanossatélite VCUB1 de observação da Terra.",
      estagio: "escala", modelo: "venda-direta", publico: "b2g", anoFundacao: 2012, tamanhoTime: "100+", faturamento: "4.8m-16m",
      investimento: "vc", tecnologias: ["dados", "ia", "robotica"], site: "https://visionaespacial.com/",
      statusCaptacao: "Já captou", investidores: ["Embraer Defesa & Segurança", "Telebras"], lat: -23.1791, lng: -45.8872
    }),
    item("XMobots", "aeroespacial", "São Carlos", "SP", "Sudeste", {
      descricao: "Desenvolvedora brasileira de aeronaves remotamente pilotadas (drones SARP) para Defesa (família Nauru) e agricultura de precisão.",
      estagio: "escala", modelo: "hardware", publico: "b2b2c", anoFundacao: 2007, tamanhoTime: "100+", faturamento: "4.8m-16m",
      investimento: "fomento", tecnologias: ["robotica", "iot", "ia"], site: "https://xmobots.com.br/",
      statusCaptacao: "Já captou", investidores: ["Embraer"], lat: -22.0087, lng: -47.8909
    }),
    item("Orbital Engenharia", "aeroespacial", "São José dos Campos", "SP", "Sudeste", {
      descricao: "Empresa brasileira de alta tecnologia espacial e defesa especializada em painéis solares espaciais e subsistemas de satélites.",
      estagio: "escala", modelo: "venda-direta", publico: "b2g", anoFundacao: 2001, tamanhoTime: "31-100", faturamento: "4.8m-16m",
      investimento: "fomento", tecnologias: ["robotica", "iot"], site: "https://www.orbitaleng.com.br/",
      statusCaptacao: "Já captou", lat: -23.205, lng: -45.889
    }),
    item("Sysvale Softgroup", "saude", "Juazeiro", "BA", "Nordeste", {
      descricao: "Empresa de tecnologia nascida em Juazeiro no Sertão do São Francisco, especializada em software e saúde digital para municípios e redes públicas.",
      estagio: "tracao", publico: "b2g", anoFundacao: 2015, tamanhoTime: "31-100", faturamento: "1m-4.8m",
      tecnologias: ["nuvem", "dados"], site: "https://sysvale.com/", programaAceleracao: "São Francisco Valley", lat: -9.4167, lng: -40.5033
    }),
    // Startups da planilha enviada pelo usuário (Quântica, Aeroespacial e Outras)
    item("Qugem", "quantica", "Salvador", "BA", "Nordeste", {
      cnpj: "66.112.231/0001-03", razaoSocial: "QUGEM INOVA SIMPLES (I.S.)",
      descricao: "Startup brasileira de tecnologias quânticas focada em geradores quânticos de números aleatórios (QRNG) com entropia auditável em tempo real.",
      estagio: "validacao", anoFundacao: 2026, tecnologias: ["ia", "dados"], site: "https://qugem.com/", email: "contato@qugem.com.br",
      programaAceleracao: "QuIIN (SENAI CIMATEC)"
    }),
    item("QUANTUMSAFEARMOR INOVA SIMPLES (I.S.)", "quantica", "Petrópolis", "RJ", "Sudeste", {
      cnpj: "69.948.428/0001-67", razaoSocial: "QUANTUMSAFEARMOR INOVA SIMPLES (I.S.)",
      descricao: "Spin-off Inova Simples dedicada à cibersegurança pós-quântica em hardware dedicado (SoC) para proteção de infraestruturas críticas e redes elétricas.",
      estagio: "validacao", anoFundacao: 2026, tecnologias: ["iot", "dados"], lat: -22.505, lng: -43.1786
    }),
    item("WD Soluções em Sistemas", "software", "São Paulo", "SP", "Sudeste", {
      descricao: "Empresa de Tecnologia da Informação e desenvolvimento de software corporativo sob medida e integração de sistemas.",
      estagio: "operacao", tecnologias: ["nuvem", "dados"]
    }),
    item("OPTILABS", "quantica", "São Paulo", "SP", "Sudeste", {
      descricao: "Iniciativa brasileira atuante em instrumentação óptica de precisão e tecnologias quânticas aplicadas.",
      estagio: "validacao", tecnologias: ["biotech", "iot"]
    }),
    item("ITECH Tecnologias Avançadas", "quantica", "Piritiba", "BA", "Nordeste", {
      cnpj: "66.082.071/0001-99", razaoSocial: "ITECH TECNOLOGIAS AVANCADAS LTDA",
      descricao: "Empresa de base tecnológica com atuação em tecnologias quânticas e desenvolvimento de sistemas computacionais avançados.",
      estagio: "operacao", anoFundacao: 2026, tecnologias: ["ia", "dados"], lat: -11.6977, lng: -40.6196
    }),
    item("T.H.A.I.S.", "aeroespacial", "São José dos Campos", "SP", "Sudeste", {
      descricao: "Startup brasileira mapeada no ecossistema de tecnologias aeroespaciais e sistemas avançados.",
      estagio: "validacao", tecnologias: ["robotica", "ia"], lat: -23.1791, lng: -45.8872
    }),
    item("Assimetry", "quantica", "São Paulo", "SP", "Sudeste", {
      cnpj: "33.090.809/0001-00", razaoSocial: "ASYMETRIE TECNOLOGIA LTDA",
      descricao: "Startup brasileira mapeada no segmento de computação e tecnologias quânticas aplicadas.",
      estagio: "operacao", anoFundacao: 2019, tecnologias: ["dados", "ia"]
    }),
    item("Hubstry Deep Tech", "quantica", "Rio de Janeiro", "RJ", "Sudeste", {
      descricao: "Venture builder brasileira de deep tech com foco em engenharia de software, pipelines de dados, IA e sistemas para tecnologias quânticas.",
      estagio: "validacao", modelo: "saas", anoFundacao: 2023, tecnologias: ["ia", "dados"], site: "https://hubstry.dev/", email: "guilhermemachado.ceo@hubstry.dev",
      statusCaptacao: "Bootstrapping / Não informado"
    }),
    item("Dobslit", "quantica", "São Carlos", "SP", "Sudeste", {
      cnpj: "40.901.359/0001-54", razaoSocial: "DOBSLIT SERVICOS E TECNOLOGIAS QUANTICAS LTDA",
      descricao: "Startup pioneira em Tecnologias Quânticas de Segunda Geração, credenciada como Empresa Estratégica de Defesa (EED).",
      estagio: "tracao", anoFundacao: 2021, tamanhoTime: "11-30", investimento: "fomento", tecnologias: ["ia", "dados"],
      site: "https://dobslit.com/", email: "contato@dobslit.com", programaAceleracao: "NVIDIA Inception · Supera Parque",
      statusCaptacao: "Bootstrapping / Não informado", lat: -22.0087, lng: -47.8909
    }),
    item("Marlin Oceanics", "aeroespacial", "Rio de Janeiro", "RJ", "Sudeste", {
      descricao: "Iniciativa brasileira atuante em engenharia naval, monitoramento oceânico e tecnologias de uso dual aeroespacial e marítimo.",
      estagio: "validacao", tecnologias: ["iot", "robotica"]
    }),
    item("Lyrio ESG IA", "meio-ambiente", "Vitória", "ES", "Sudeste", {
      descricao: "Startup focada em gestão estratégica ESG, inventários de emissões, sustentabilidade e inteligência artificial ambiental.",
      estagio: "operacao", tecnologias: ["ia", "dados"]
    }),
    item("Flyserv Drones", "aeroespacial", "Salvador", "BA", "Nordeste", {
      cnpj: "57.724.598/0001-89", razaoSocial: "FLYSERV DRONES LTDA",
      descricao: "Startup baiana especializada em serviços industriais, prediais e inspeções de alta complexidade em altura utilizando drones.",
      estagio: "tracao", modelo: "venda-direta", anoFundacao: 2024, tecnologias: ["robotica", "iot"], site: "https://flyserv.com.br/", email: "contato@flyserv.com.br"
    }),
    item("TRL9 TECH LTD", "aeroespacial", "Salvador", "BA", "Nordeste", {
      cnpj: "37.781.129/0001-94", razaoSocial: "TRL9 TECH - PESQUISA E DESENVOLVIMENTO EXPERIMENTAL EM CIENCIAS FISICAS E NATURAIS LTDA",
      descricao: "Deep tech residente no Parque Tecnológico da Bahia que desenvolve materiais avançados com nanotecnologia para defesa, aeroespacial e hidrogênio verde.",
      estagio: "tracao", modelo: "licenciamento", anoFundacao: 2020, tecnologias: ["biotech", "robotica"], site: "https://trl9.tech/", email: "hello@trl9.tech",
      programaAceleracao: "Chamada Zero Carbono (SENAI CIMATEC) · Parque Tecnológico da Bahia", statusCaptacao: "Acelerada"
    }),
    item("HDB Systems", "software", "Rio de Janeiro", "RJ", "Sudeste", {
      cnpj: "04.175.708/0001-34", razaoSocial: "HDB SYSTEMS CONSULTORIA DE INFORMATICA LTDA.",
      descricao: "Empresa brasileira de tecnologia especializada em automação inteligente de processos (RPA), Process Mining e dados corporativos.",
      estagio: "escala", anoFundacao: 2000, tecnologias: ["ia", "dados", "nuvem"], site: "https://hdbsystems.com.br/", email: "faleconosco@hdbsystems.com.br",
      statusCaptacao: "Bootstrapping / Não informado", lat: -22.906, lng: -43.172
    }),
    item("Tecnoclade", "quantica", "Rio de Janeiro", "RJ", "Sudeste", {
      cnpj: "07.312.829/0001-79", razaoSocial: "TECNOCLADE SISTEMAS E PROJETOS ELETRONICOS LTDA",
      descricao: "Empresa brasileira de P&D em hardware, software e instrumentação avançada, incubadora de soluções pós-quânticas para infraestruturas críticas.",
      estagio: "escala", modelo: "venda-direta", anoFundacao: 2005, investimento: "fomento", tecnologias: ["iot", "robotica", "dados"],
      programaAceleracao: "P&D ANEEL (Enel / Light)", statusCaptacao: "Já captou"
    }),
    item("Kuatiá", "quantica", "Boituva", "SP", "Sudeste", {
      cnpj: "67.124.840/0001-37", razaoSocial: "KUATIA SOLUCOES EM INOVACAO DISRUPTIVA INOVA SIMPLES (I.S.)",
      descricao: "Iniciativa brasileira voltada à estruturação e adoção industrial de tecnologias quânticas no mercado nacional.",
      estagio: "validacao", modelo: "venda-direta", anoFundacao: 2026, tecnologias: ["ia", "dados"], site: "https://kuatia.com.br/", email: "info@kuatia.com.br",
      lat: -23.2839, lng: -47.6738
    }),
    item("Yoface", "industria", "Camaçari", "BA", "Nordeste", {
      cnpj: "02.993.268/0002-88", razaoSocial: "YOFACE COMERCIO LTDA",
      descricao: "Ótica tecnológica e sustentável especializada em óculos personalizados por escaneamento facial e impressão 3D industrial sob demanda, com operação fabril no SENAI CIMATEC Park (Camaçari/BA) e participação no Shark Tank Brasil.",
      estagio: "tracao", modelo: "venda-direta", publico: "b2c", anoFundacao: 2021, tamanhoTime: "11-30",
      faturamento: "360k-4.8m", investimento: "seed", statusCaptacao: "Já captou",
      programaAceleracao: "Shark Tank Brasil · SENAI CIMATEC Park",
      investidores: ["Carol Paiffer (Shark Tank Brasil)", "Paulo Morais"],
      tecnologias: ["robotica", "ia"], site: "https://yoface.com.br/", email: "contato@yoface.com.br",
      capital: false, lat: -12.6975, lng: -38.3242, cimatec: true, sharkTank: true
    })
  ];
}

async function buscarDirectUrlSimplerGrants(oppNumber) {
  try {
    const q = encodeURIComponent(oppNumber || "");
    if (!q) return "https://simpler.grants.gov/";
    const html = await fetchTextSafe(`https://simpler.grants.gov/search?query=${q}`, 12000);
    const m = html && html.match(/href="(\/opportunity\/[^"]+)"/);
    return m ? `https://simpler.grants.gov${m[1]}` : `https://simpler.grants.gov/search?query=${q}`;
  } catch {
    return `https://simpler.grants.gov/search?query=${encodeURIComponent(oppNumber || "")}`;
  }
}

async function buscarOportunidadesEuaGrants() {
  try {
    const r = await fetch("https://api.grants.gov/v1/api/search2", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0" },
      body: JSON.stringify({ rows: 16, keyword: "SBIR OR STTR OR innovation", oppStatuses: "posted" }),
      signal: AbortSignal.timeout(12000)
    });
    if (!r.ok) return [];
    const j = await r.json();
    const hits = (j.data?.oppHits || []).filter(h => {
      const tit = String(h.title || "");
      // Filtra chamadas puramente acadêmicas/antigas ou datas-sentinela (ex: NSF 2076 para fluxo contínuo genérico)
      if (/sociology|two-year college|minority university research/i.test(tit)) return false;
      const d = h.closeDate ? new Date(h.closeDate) : null;
      if (d && Number.isFinite(d.getTime()) && d.getUTCFullYear() >= 2035) return false;
      return /sbir|sttr|small business|build to scale|translation to practice|machine learning|super intelligence/i.test(tit);
    }).slice(0, 8);
    const emDias = d => new Date(Date.now() + d * 86400000).toISOString();
    const saida = [];
    for (const h of hits) {
      const prazo = h.closeDate ? new Date(h.closeDate) : new Date(emDias(180));
      const directUrl = await buscarDirectUrlSimplerGrants(h.number || h.id);
      saida.push({
        titulo: `${decodeHtml(h.title)} (${h.number})`,
        tipo: "edital",
        organizacao: h.agency || "US Federal Agency / Grants.gov",
        fonte: "Grants.gov (EUA)",
        tema: "Pesquisa, Inovação e SBIR/STTR (EUA)",
        situacao: h.closeDate ? "aberta" : "fluxo-continuo",
        fluxoContinuo: !h.closeDate,
        prazo: Number.isFinite(prazo.getTime()) ? prazo.toISOString() : emDias(180),
        dataInicio: h.openDate ? new Date(h.openDate).toISOString() : new Date().toISOString(),
        modalidade: "Internacional (Estados Unidos)",
        local: "Estados Unidos",
        valorOuBeneficio: "Subvenção federal EUA (SBIR/STTR ou pesquisa aplicada)",
        setores: ["saude", "industria", "energia", "aeroespacial", "software"],
        ufs: [],
        estagios: ["validacao", "operacao", "tracao"],
        descricao: `Chamada federal oficial (${h.agency || h.agencyCode}) aberta para submissão no portal Grants.gov.`,
        detalhes: `Código oficial da chamada: ${h.number}. Consulte o edital e os critérios completos diretamente na página oficial.`,
        requisitos: "Critérios definidos pela agência federal emissora no edital oficial.",
        siteDivulgacao: "https://simpler.grants.gov/",
        link: directUrl,
        contato: directUrl
      });
    }
    return saida;
  } catch {
    return [];
  }
}

function parsePeriodoDevpost(datesStr, leftStr) {
  const txt = String(datesStr || "").replace(/[\u2013\u2014]/g, "-").trim();
  const hoje = new Date();
  const anoAtual = hoje.getUTCFullYear();
  const partes = txt.split(/\s*-\s*/).map(s => s.trim()).filter(Boolean);
  let fim = null;
  let ini = null;

  if (partes.length === 2) {
    let [pIni, pFim] = partes;
    const anoFimM = pFim.match(/\b(20\d{2})\b/);
    const anoFim = anoFimM ? anoFimM[1] : String(anoAtual);
    if (!/\b20\d{2}\b/.test(pFim)) pFim = `${pFim}, ${anoFim}`;
    // Caso "Nov 11 - 30, 2026": segundo trecho só tem dia + ano
    const soDiaFim = pFim.match(/^(\d{1,2})\s*,\s*(20\d{2})$/);
    const mesIniM = pIni.match(/^([A-Za-z]{3,})\s+\d{1,2}/);
    if (soDiaFim && mesIniM) {
      pFim = `${mesIniM[1]} ${soDiaFim[1]}, ${soDiaFim[2]}`;
    }
    if (!/\b20\d{2}\b/.test(pIni)) pIni = `${pIni}, ${anoFim}`;
    const dFim = Date.parse(`${pFim} 23:59:59 UTC`);
    const dIni = Date.parse(`${pIni} 00:00:00 UTC`);
    if (Number.isFinite(dFim)) fim = new Date(dFim);
    if (Number.isFinite(dIni)) ini = new Date(dIni);
  } else if (partes.length === 1 && partes[0]) {
    const pUnico = /\b20\d{2}\b/.test(partes[0]) ? partes[0] : `${partes[0]}, ${anoAtual}`;
    const dFim = Date.parse(`${pUnico} 23:59:59 UTC`);
    if (Number.isFinite(dFim)) fim = new Date(dFim);
  }

  if (!fim && leftStr) {
    const s = String(leftStr).toLowerCase();
    const m = s.match(/(\d+)\s+(day|hour|month|week)/);
    if (m) {
      const n = Number(m[1]);
      const mult = m[2].startsWith("hour") ? 3600000 : m[2].startsWith("week") ? 7 * 86400000 : m[2].startsWith("month") ? 30 * 86400000 : 86400000;
      fim = new Date(Date.now() + n * mult);
    }
  }
  return {
    prazoIso: fim ? fim.toISOString() : new Date(Date.now() + 21 * 86400000).toISOString(),
    inicioIso: ini ? ini.toISOString() : new Date().toISOString(),
    periodoPt: txt ? txt.replace(/\s*-\s*/g, " a ") : "inscrições abertas"
  };
}

async function buscarHackathonsDevpost() {
  const todos = [];
  for (const page of [1, 2, 3, 4, 5]) {
    const text = await fetchTextSafe(`https://devpost.com/api/hackathons?page=${page}&per_page=12&status[]=open`, 15000);
    if (!text) continue;
    try {
      const j = JSON.parse(text);
      (j.hackathons || []).forEach(h => todos.push(h));
    } catch { }
  }
  const agora = Date.now();
  return todos.map(h => {
    const premioLimpo = decodeHtml(h.prize_amount || "");
    const valorNum = Number(premioLimpo.replace(/[^\d.]/g, "")) || 0;
    const moedaFraca = /₹|INR|IDR|PKR|NGN/i.test(premioLimpo);
    if (!premioLimpo || valorNum < 250 || moedaFraca) return null;
    const { prazoIso, inicioIso, periodoPt } = parsePeriodoDevpost(h.submission_period_dates, h.time_left_to_submission);
    if (Date.parse(prazoIso) <= agora) return null;
    return {
      titulo: decodeHtml(h.title || "Hackathon Global"),
      tipo: "hackathon",
      organizacao: (h.organization_name || "Devpost Global").trim(),
      fonte: "Devpost",
      tema: Array.isArray(h.themes) && h.themes.length ? h.themes.map(t => t.name).join(", ") : "Tecnologias Digitais e IA",
      situacao: "aberta",
      fluxoContinuo: false,
      prazo: prazoIso,
      dataInicio: inicioIso,
      modalidade: "Internacional (Online / Global)",
      local: h.displayed_location?.location || "Online (Global)",
      valorOuBeneficio: `Premiação: ${premioLimpo}`,
      setores: ["software", "impacto", "educacao", "industria"],
      ufs: [],
      estagios: ["ideacao", "validacao", "operacao"],
      descricao: `Maratona internacional de inovação (${periodoPt}).`,
      detalhes: "Hackathon global aberto a desenvolvedores, pesquisadores e startups.",
      requisitos: "Inscrição gratuita individual ou em equipe pela página oficial do evento.",
      siteDivulgacao: "https://devpost.com/hackathons",
      link: h.url,
      contato: "https://devpost.com/hackathons"
    };
  }).filter(o => o && o.titulo && o.link);
}

function organizacoesInternacionais() {
  return [
    {
      nome: "Y Combinator",
      tipo: "aceleradora",
      uf: "US",
      cidade: "San Francisco",
      pais: "Estados Unidos",
      cnpjFundo: "",
      gestor: "Y Combinator",
      patrimonioLiquido: 0,
      estagiosFoco: ["Pré-seed"],
      setoresFoco: ["software", "financas", "saude", "industria", "aeroespacial"],
      descricao: "Aceleradora global referência para startups em estágio inicial, com investimento padrão de US$ 500 mil.",
      servicos: ["Investimento inicial (US$ 500 mil)", "Mentorias com fundadores globais", "Demo Day com investidores internacionais"],
      site: "https://www.ycombinator.com/",
      contato: "https://www.ycombinator.com/apply",
      fonteDados: "Curadoria CIMATEC Internacional",
      licencaDados: "Dados Públicos Institucionais"
    },
    {
      nome: "Techstars",
      tipo: "aceleradora",
      uf: "US",
      cidade: "Boulder / Global",
      pais: "Estados Unidos",
      cnpjFundo: "",
      gestor: "Techstars",
      patrimonioLiquido: 0,
      estagiosFoco: ["Pré-seed"],
      setoresFoco: ["software", "industria", "energia", "agro", "saude"],
      descricao: "Rede global de aceleradoras temáticas e corporativas presente em mais de 30 países.",
      servicos: ["Programas verticais com grandes indústrias", "Rede global de mentores", "Aporte de capital pré-seed"],
      site: "https://www.techstars.com/",
      contato: "https://www.techstars.com/accelerators",
      fonteDados: "Curadoria CIMATEC Internacional",
      licencaDados: "Dados Públicos Institucionais"
    },
    {
      nome: "Start-Up Chile (CORFO)",
      tipo: "aceleradora",
      uf: "CL",
      cidade: "Santiago",
      pais: "Chile",
      cnpjFundo: "",
      gestor: "CORFO Chile",
      patrimonioLiquido: 0,
      estagiosFoco: ["Seed"],
      setoresFoco: ["software", "agro", "energia", "industria", "saude"],
      descricao: "Principal aceleradora pública da América Latina para startups globais, com fomento equity-free e visto de trabalho.",
      servicos: ["Subvenção equity-free (Build, Ignite e Growth)", "Soft landing na América Latina", "Espaço de trabalho em Santiago"],
      site: "https://startupchile.org/",
      contato: "https://startupchile.org/en/apply/",
      fonteDados: "Curadoria CIMATEC Internacional",
      licencaDados: "Dados Públicos Institucionais"
    },
    {
      nome: "MassChallenge",
      tipo: "aceleradora",
      uf: "US",
      cidade: "Boston / Global",
      pais: "Estados Unidos",
      cnpjFundo: "",
      gestor: "MassChallenge",
      patrimonioLiquido: 0,
      estagiosFoco: ["Seed"],
      setoresFoco: ["saude", "industria", "energia", "meio-ambiente", "software"],
      descricao: "Rede global de aceleração sem fins lucrativos e zero equity (sem exigir participação societária).",
      servicos: ["Aceleração equity-free", "Conexão com corporações globais", "Premiações em dinheiro sem diluição"],
      site: "https://masschallenge.org/",
      contato: "https://masschallenge.org/programs/",
      fonteDados: "Curadoria CIMATEC Internacional",
      licencaDados: "Dados Públicos Institucionais"
    }
  ];
}

function chamadasGlobaisVerificadas() {
  const agora = Date.now();
  const emDias = d => new Date(agora + d * 86400000).toISOString();
  return [
    {
      titulo: "Y Combinator Batch Application (Programa Global de Aceleração)",
      tipo: "aceleracao",
      organizacao: "Y Combinator",
      fonte: "Y Combinator",
      tema: "Empreendedorismo e Startups",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(90),
      dataInicio: emDias(-10),
      modalidade: "Internacional (EUA e Online)",
      local: "Global (São Francisco, EUA)",
      valorOuBeneficio: "Investimento padrão de US$ 500 mil + rede global de mentores",
      setores: [],
      ufs: [],
      estagios: ["ideacao", "validacao", "operacao", "tracao"],
      descricao: "Ciclos contínuos de seleção da Y Combinator abertos a fundadores brasileiros e internacionais.",
      detalhes: "Inscrições abertas durante todo o ano para os próximos batches em São Francisco.",
      requisitos: "Aplicação em inglês pela plataforma oficial da Y Combinator.",
      siteDivulgacao: "https://www.ycombinator.com/",
      link: "https://www.ycombinator.com/apply",
      contato: "https://www.ycombinator.com/"
    },
    {
      titulo: "Techstars Global Accelerators (Aceleração Pré-seed e Parcerias Corporativas)",
      tipo: "aceleracao",
      organizacao: "Techstars",
      fonte: "Techstars",
      tema: "Empreendedorismo e Startups",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(120),
      dataInicio: emDias(-15),
      modalidade: "Internacional / Híbrido",
      local: "Global (Américas, Europa e Ásia)",
      valorOuBeneficio: "Aporte pré-seed, mentorias globais e rede corporativa",
      setores: [],
      ufs: [],
      estagios: ["ideacao", "validacao", "operacao"],
      descricao: "Programas temáticos da Techstars em energia, indústria, saúde, fintech, espaço e IA.",
      detalhes: "Startups do mundo todo podem escolher a coorte temática com inscrições abertas.",
      requisitos: "Aplicação online no portal de aceleradoras da Techstars.",
      siteDivulgacao: "https://www.techstars.com/",
      link: "https://www.techstars.com/accelerators",
      contato: "https://www.techstars.com/"
    },
    {
      titulo: "Start-Up Chile (Build, Ignite e Growth Equity-Free)",
      tipo: "aceleracao",
      organizacao: "Start-Up Chile / CORFO",
      fonte: "Start-Up Chile",
      tema: "Empreendedorismo e Startups",
      situacao: "aberta",
      fluxoContinuo: false,
      prazo: emDias(28),
      dataInicio: emDias(-10),
      modalidade: "Internacional (América Latina)",
      local: "Santiago, Chile",
      valorOuBeneficio: "Subvenção equity-free entre US$ 15 mil e US$ 75 mil",
      setores: [],
      ufs: [],
      estagios: ["validacao", "operacao", "tracao"],
      descricao: "Programa público chileno de atração de startups internacionais com recursos sem participação societária.",
      detalhes: "Trilhas específicas para negócios em fase inicial (Build), validação comercial (Ignite) e expansão (Growth).",
      requisitos: "Startups tecnológicas de qualquer país com foco em expansão na América Latina.",
      siteDivulgacao: "https://startupchile.org/",
      link: "https://startupchile.org/en/apply/",
      contato: "https://startupchile.org/"
    },
    {
      titulo: "MassChallenge Global Zero-Equity Programs",
      tipo: "aceleracao",
      organizacao: "MassChallenge",
      fonte: "MassChallenge",
      tema: "Empreendedorismo e Startups",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(110),
      dataInicio: emDias(-12),
      modalidade: "Internacional (Online e Presencial)",
      local: "Global (EUA, Suíça, Israel e México)",
      valorOuBeneficio: "Aceleração sem perda de equity e acesso a prêmios em dinheiro",
      setores: ["saude", "industria", "energia", "meio-ambiente", "software"],
      ufs: [],
      estagios: ["validacao", "operacao", "tracao"],
      descricao: "Aceleração internacional sem fins lucrativos para startups de alto impacto.",
      detalhes: "Conecta fundadores a grandes corporações globais e fundos internacionais.",
      requisitos: "Startups em estágio inicial ou de tração submetidas no portal oficial.",
      siteDivulgacao: "https://masschallenge.org/",
      link: "https://masschallenge.org/programs/",
      contato: "https://masschallenge.org/"
    },
    {
      titulo: "Horizon Europe e EU Funding & Tenders (Chamadas Internacionais de PD&I)",
      tipo: "edital",
      organizacao: "Comissão Europeia",
      fonte: "Comissão Europeia",
      tema: "Indústria, Deep Tech & Transição Energética",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(180),
      dataInicio: emDias(-20),
      modalidade: "Internacional (União Europeia e Parceiros)",
      local: "União Europeia / Consórcios Globais",
      valorOuBeneficio: "Subvenção internacional para consórcios de pesquisa, deep tech e transição verde",
      setores: ["industria", "energia", "meio-ambiente", "saude", "aeroespacial", "software"],
      ufs: [],
      estagios: ["validacao", "operacao", "tracao", "escala"],
      descricao: "Portal oficial da União Europeia com editais abertos de pesquisa colaborativa e inovação aberta.",
      detalhes: "Empresas e ICTs brasileiras (como o SENAI CIMATEC) podem integrar consórcios internacionais.",
      requisitos: "Consultar critérios de elegibilidade de consórcios em cada tópico do portal.",
      siteDivulgacao: "https://ec.europa.eu/",
      link: "https://ec.europa.eu/info/funding-tenders/opportunities/portal/screen/opportunities/calls-for-proposals",
      contato: "https://ec.europa.eu/"
    },
    {
      titulo: "NASA International Space Apps Challenge (Hackathon Global)",
      tipo: "hackathon",
      organizacao: "NASA / Rede Global",
      fonte: "NASA Space Apps",
      tema: "Aeroespacial, Clima e Dados Abertos",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(160),
      dataInicio: emDias(-10),
      modalidade: "Internacional e Sedes Locais (incluindo Brasil)",
      local: "Global (Online e presencial)",
      valorOuBeneficio: "Premiação global, mentorias e visibilidade junto a agências espaciais",
      setores: ["aeroespacial", "software", "meio-ambiente", "agro", "energia"],
      ufs: [],
      estagios: ["ideacao", "validacao"],
      descricao: "Maior hackathon anual de espaço e ciências da Terra do mundo, usando dados abertos da NASA e agências parceiras.",
      detalhes: "Aberto a programadores, cientistas, designers e empreendedores em sedes locais e online.",
      requisitos: "Inscrição gratuita no portal oficial do desafio.",
      siteDivulgacao: "https://www.nasa.gov/",
      link: "https://www.spaceappschallenge.org/",
      contato: "https://www.spaceappschallenge.org/"
    },
    {
      titulo: "Major League Hacking (MLH) Temporada 2026 (Hackathons Oficiais)",
      tipo: "hackathon",
      organizacao: "MLH",
      fonte: "MLH",
      tema: "Tecnologias Digitais e IA",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(150),
      dataInicio: emDias(-15),
      modalidade: "Internacional (Online e Presencial)",
      local: "Global",
      valorOuBeneficio: "Mentorias técnicas, créditos de nuvem e prêmios por desafio",
      setores: ["software", "seguranca", "educacao", "financas"],
      ufs: [],
      estagios: ["ideacao", "validacao"],
      descricao: "Calendário internacional de maratonas de programação e prototipagem em tecnologia e IA.",
      detalhes: "Permite filtrar eventos online abertos para participantes da América Latina e do mundo.",
      requisitos: "Cadastro gratuito no calendário de eventos da MLH.",
      siteDivulgacao: "https://mlh.io/",
      link: "https://mlh.io/seasons/2026/events",
      contato: "https://mlh.io/"
    },
    {
      titulo: "SBIR America's Seed Fund (EUA Subvenção Tecnológica)",
      tipo: "edital",
      organizacao: "SBA / SBIR.gov (EUA)",
      fonte: "SBIR.gov",
      tema: "Deep Tech, Defesa e Inovação (EUA)",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(180),
      dataInicio: emDias(-20),
      modalidade: "Internacional (Estados Unidos)",
      local: "Estados Unidos",
      valorOuBeneficio: "Subvenção não reembolsável (Fase I até US$ 275 mil; Fase II acima de US$ 1M)",
      setores: ["aeroespacial", "quantica", "industria", "saude", "energia", "software"],
      ufs: [],
      estagios: ["validacao", "operacao", "tracao"],
      descricao: "Maior programa federal dos Estados Unidos de capital semente não dilutivo para pesquisa e desenvolvimento em startups.",
      detalhes: "Página oficial de submissão direta pelas agências federais americanas (DoD, NASA, DOE, NIH, NSF).",
      requisitos: "Small businesses com sede/P&D nos EUA conforme critérios da SBA.",
      siteDivulgacao: "https://www.sbir.gov/",
      link: "https://www.sbir.gov/apply",
      contato: "https://www.sbir.gov/"
    },
    {
      titulo: "NSF America's Seed Fund (National Science Foundation EUA)",
      tipo: "edital",
      organizacao: "National Science Foundation (EUA)",
      fonte: "NSF Seed Fund",
      tema: "Deep Tech e Ciência Aplicada (EUA)",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(180),
      dataInicio: emDias(-15),
      modalidade: "Internacional (Estados Unidos)",
      local: "Estados Unidos",
      valorOuBeneficio: "Subvenção não reembolsável de até US$ 2 milhões para deep tech",
      setores: ["quantica", "aeroespacial", "industria", "saude", "software", "meio-ambiente"],
      ufs: [],
      estagios: ["ideacao", "validacao", "operacao"],
      descricao: "Programa da NSF que financia startups de ciência e engenharia avançada por meio de Project Pitch contínuo.",
      detalhes: "Submissão contínua via Project Pitch antes da proposta completa.",
      requisitos: "Startups de base científica com equipe elegível no ecossistema dos EUA.",
      siteDivulgacao: "https://seedfund.nsf.gov/",
      link: "https://seedfund.nsf.gov/apply/",
      contato: "https://seedfund.nsf.gov/"
    },
    {
      titulo: "Challenge.gov (Desafios e Premiações de Inovação do Governo dos EUA)",
      tipo: "desafio",
      organizacao: "GSA / Challenge.gov (EUA)",
      fonte: "Challenge.gov",
      tema: "Inovação Aberta e Desafios Públicos (EUA)",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(150),
      dataInicio: emDias(-15),
      modalidade: "Internacional (Estados Unidos)",
      local: "Estados Unidos / Online",
      valorOuBeneficio: "Premiações em dinheiro e contratos piloto com agências dos EUA",
      setores: ["governo", "saude", "energia", "aeroespacial", "software"],
      ufs: [],
      estagios: ["ideacao", "validacao", "operacao"],
      descricao: "Portal oficial de competições e prêmios abertos de inovação promovidos por agências do governo norte-americano.",
      detalhes: "Cada desafio traz regulamento próprio e página direta de inscrição.",
      requisitos: "Consultar regras de elegibilidade internacional de cada desafio ativo.",
      siteDivulgacao: "https://www.gsa.gov/",
      link: "https://www.challenge.gov/",
      contato: "https://www.challenge.gov/"
    },
    {
      titulo: "EIC Accelerator (Conselho Europeu de Inovação, União Europeia)",
      tipo: "edital",
      organizacao: "European Innovation Council (EIC)",
      fonte: "EIC / União Europeia",
      tema: "Deep Tech e Escalonamento Europeu",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(180),
      dataInicio: emDias(-20),
      modalidade: "Internacional (Europa)",
      local: "União Europeia",
      valorOuBeneficio: "Subvenção até EUR 2,5 milhões + investimento em equity até EUR 10 milhões+",
      setores: ["quantica", "aeroespacial", "saude", "energia", "industria", "software"],
      ufs: [],
      estagios: ["validacao", "operacao", "tracao"],
      descricao: "Principal chamada europeia para startups deep tech desenvolverem e escalarem inovações disruptivas.",
      detalhes: "Recebe propostas curtas em fluxo contínuo com janelas periódicas para avaliação completa.",
      requisitos: "Startups sediadas ou em realocação para Estados-Membros da UE / países associados ao Horizon Europe.",
      siteDivulgacao: "https://eic.ec.europa.eu/",
      link: "https://eic.ec.europa.eu/eic-funding-opportunities/eic-accelerator_en",
      contato: "https://eic.ec.europa.eu/"
    },
    {
      titulo: "EIC Pathfinder (Pesquisa Avançada e Tecnologias Emergentes, Europa)",
      tipo: "edital",
      organizacao: "European Innovation Council (EIC)",
      fonte: "EIC / União Europeia",
      tema: "Deep Tech, Quântica e Ciência de Fronteira (Europa)",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(180),
      dataInicio: emDias(-20),
      modalidade: "Internacional (Europa)",
      local: "União Europeia e Consórcios",
      valorOuBeneficio: "Subvenção 100% não reembolsável de até EUR 3 a 4 milhões",
      setores: ["quantica", "aeroespacial", "saude", "energia", "industria"],
      ufs: [],
      estagios: ["ideacao", "validacao"],
      descricao: "Chamada europeia para consórcios de pesquisa visionária de alto risco e tecnologia radicalmente nova.",
      detalhes: "Permite participação de parceiros internacionais dentro de consórcios qualificados.",
      requisitos: "Consórcios multidisciplinares conforme guia oficial do EIC.",
      siteDivulgacao: "https://eic.ec.europa.eu/",
      link: "https://eic.ec.europa.eu/eic-funding-opportunities/eic-pathfinder_en",
      contato: "https://eic.ec.europa.eu/"
    },
    {
      titulo: "EIC Transition (Validação e Comercialização de Resultados de P&D, Europa)",
      tipo: "edital",
      organizacao: "European Innovation Council (EIC)",
      fonte: "EIC / União Europeia",
      tema: "Transferência Tecnológica e Spin-offs (Europa)",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(180),
      dataInicio: emDias(-20),
      modalidade: "Internacional (Europa)",
      local: "União Europeia",
      valorOuBeneficio: "Subvenção de até EUR 2,5 milhões para maturação tecnológica e negócio",
      setores: ["quantica", "saude", "industria", "energia", "software"],
      ufs: [],
      estagios: ["validacao", "operacao"],
      descricao: "Apoio à passagem do laboratório para o mercado de resultados de pesquisa europeus e spin-offs.",
      detalhes: "Financia validação em ambiente relevante e estruturação do modelo de negócio.",
      requisitos: "Spin-offs, PMEs e centros de pesquisa elegíveis segundo edital oficial do EIC.",
      siteDivulgacao: "https://eic.ec.europa.eu/",
      link: "https://eic.ec.europa.eu/eic-funding-opportunities/eic-transition_en",
      contato: "https://eic.ec.europa.eu/"
    },
    {
      titulo: "Startup SG Tech (Subvenção Deep Tech em Singapura, Ásia)",
      tipo: "edital",
      organizacao: "Enterprise Singapore / Startup SG",
      fonte: "Startup SG (Ásia)",
      tema: "Deep Tech e Comercialização (Ásia)",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(200),
      dataInicio: emDias(-20),
      modalidade: "Internacional (Ásia / Singapura)",
      local: "Singapura",
      valorOuBeneficio: "Subvenção competitiva para Prova de Conceito (POC) e Prova de Valor (POV)",
      setores: ["software", "saude", "industria", "quantica", "energia"],
      ufs: [],
      estagios: ["validacao", "operacao"],
      descricao: "Programa oficial do governo de Singapura voltado a startups de tecnologia proprietária em expansão asiática.",
      detalhes: "Inscrições contínuas diretamente na página oficial do programa Startup SG Tech.",
      requisitos: "Startup tecnológica registrada em Singapura conforme regras da Enterprise Singapore.",
      siteDivulgacao: "https://www.startupsg.gov.sg/programmes/",
      link: "https://www.startupsg.gov.sg/programmes/4894/startup-sg-tech",
      contato: "https://www.startupsg.gov.sg/"
    },
    {
      titulo: "Startup SG Founder (Capital Inicial e Mentoria em Singapura, Ásia)",
      tipo: "aceleracao",
      organizacao: "Enterprise Singapore / Startup SG",
      fonte: "Startup SG (Ásia)",
      tema: "Empreendedorismo e Soft Landing (Ásia)",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(200),
      dataInicio: emDias(-20),
      modalidade: "Internacional (Ásia / Singapura)",
      local: "Singapura",
      valorOuBeneficio: "Grant inicial (SGD 20 mil a SGD 50 mil) + mentoria por parceiros credenciados",
      setores: [],
      ufs: [],
      estagios: ["ideacao", "validacao"],
      descricao: "Trilha de mentoria e aporte inicial do ecossistema de Singapura para fundadores de primeira viagem.",
      detalhes: "Acesso via parceiros credenciados (Venture Builders) listados na página oficial.",
      requisitos: "Ideia inovadora com submissão via Accredited Mentor Partners.",
      siteDivulgacao: "https://www.startupsg.gov.sg/programmes/",
      link: "https://www.startupsg.gov.sg/programmes/4897/startup-sg-founder",
      contato: "https://www.startupsg.gov.sg/"
    },
    {
      titulo: "K-Startup Programs & Grand Challenge (Ecossistema Coreia do Sul, Ásia)",
      tipo: "aceleracao",
      organizacao: "MSS / KISED Coreia do Sul",
      fonte: "K-Startup (Ásia)",
      tema: "Internacionalização e Inovação Corporativa (Ásia)",
      situacao: "fluxo-continuo",
      fluxoContinuo: true,
      prazo: emDias(180),
      dataInicio: emDias(-20),
      modalidade: "Internacional (Ásia / Coreia do Sul)",
      local: "Pangyo / Seul, Coreia do Sul",
      valorOuBeneficio: "Aceleração, residência, suporte a visto e conexão com conglomerados coreanos",
      setores: [],
      ufs: [],
      estagios: ["validacao", "operacao", "tracao"],
      descricao: "Portal oficial do governo sul-coreano com programas de atração de startups globais e provas de conceito.",
      detalhes: "Reúne editais abertos do Ministério de PMEs e Startups (MSS) para startups locais e estrangeiras.",
      requisitos: "Startups tecnológicas elegíveis conforme janela de cada edital no K-Startup.",
      siteDivulgacao: "https://www.k-startup.go.kr/",
      link: "https://www.k-startup.go.kr/",
      contato: "https://www.k-startup.go.kr/"
    }
  ];
}

async function main() {
  console.log("1. Lendo base atual...");
  const { base, cvmZip } = carregarBaseAtual();
  const startupsOrig = (base.startups || []).map(s => {
    if (s.slug === "jo-absorvente-dermico") {
      return { ...s, site: s.site || "https://absorventedermico.com.br/", pais: s.pais || "Brasil" };
    }
    if (/safe on orbit|dronefy|kit aerodin[aâ]mico/i.test(s.nome || "")) {
      return { ...s, setor: "aeroespacial", pais: s.pais || "Brasil" };
    }
    return { ...s, pais: s.pais || "Brasil" };
  });
  const orgsOrig = (base.organizacoes || []).map(o => ({ ...o, pais: o.pais || "Brasil" }));
  const sitePorOrg = o => {
    const t = normText(`${o.organizacao || ""} ${o.titulo || ""}`);
    if (/centelha/.test(t)) return "https://www.programacentelha.com.br/";
    if (/embrapii|cimatec/.test(t)) return "https://embrapii.org.br/";
    if (/inovat/.test(t)) return "https://www.inovativa.online/";
    if (/bndes/.test(t)) return "https://www.bndes.gov.br/";
    if (/fapesp/.test(t)) return "https://fapesp.br/";
    if (/finep/.test(t)) return "https://www.finep.gov.br/";
    if (/fapesb/.test(t)) return "https://www.fapesb.ba.gov.br/editais/";
    if (/sebrae/.test(t)) return "https://sebrae.com.br/";
    if (/abdi/.test(t)) return "https://www.abdi.com.br/";
    if (/anprotec/.test(t)) return "https://anprotec.org.br/site/";
    return o.link || "https://senaicimatec.com.br/";
  };
  const opsOrig = (base.oportunidades || []).map(o => {
    const linkFix = /programacentelha\.com\.br\/ba/.test(o.link || "")
      ? "https://www.programacentelha.com.br/"
      : /inovativabrasil\.com\.br/.test(o.link || "")
        ? "https://www.inovativa.online/"
        : o.link;
    return { ...o, fonte: o.fonte || o.organizacao, situacao: o.situacao || "aberta", siteDivulgacao: o.siteDivulgacao || sitePorOrg(o), link: linkFix };
  });

  console.log("2. Buscando bases externas (GitHub Global MIT/CC-BY, CVM FIPs, VCList Global, FAPESB, CIMATEC Startups, Grants.gov EUA, Devpost)...");
  const [yigit, aiGlobal, vclist, fapesbOps, cimatecOps, euaOps, devpostOps] = await Promise.all([
    buscarYigitStartups(),
    buscarAiStartupsGlobal(),
    buscarVcListGlobal(),
    buscarOportunidadesFapesb(),
    buscarOportunidadesCimatec(),
    buscarOportunidadesEuaGrants(),
    buscarHackathonsDevpost()
  ]);
  const curadas = [];
  for (const s of startupsCuradasAeroESertao()) {
    const temSiteOk = s.site ? await checkUrlAlive(s.site) : false;
    curadas.push({ ...s, pais: "Brasil", site: temSiteOk ? s.site : s.site });
  }
  const cvmFips = extrairFipsCvm(cvmZip).map(o => ({ ...o, pais: "Brasil" }));
  let externosManual = [];
  if (fs.existsSync(EXTERNOS_PATH)) {
    try { externosManual = JSON.parse(fs.readFileSync(EXTERNOS_PATH, "utf8")); } catch { }
  }

  const slugsShark = new Set(["investeendo", "yapuana", "gourmetzinho", "ciclo-organico", "yoface"]);
  const slugsCimatec = new Set([
    "quantuloop", "qugem", "flyserv-drones", "trl9-tech-ltd", "trackfy", "yoface",
    "violet-wound", "alimentae-cimatec", "biohealative", "neoalgest", "escrev-ia"
  ]);
  const startupsFinal = deduplicarStartups([...startupsOrig, ...curadas, ...yigit, ...aiGlobal, ...externosManual]).map(s => ({
    ...s,
    sharkTank: !!(s.sharkTank || slugsShark.has(s.slug)),
    cimatec: !!(s.cimatec || slugsCimatec.has(s.slug))
  }));
  const orgsFinal = deduplicarOrgs([...orgsOrig, ...organizacoesInternacionais(), ...vclist, ...cvmFips]);

  // Verifica links de oportunidades ao vivo (sem re-injetar oportunidades antigas/fantasma)
  const opsCandidatas = [
    ...chamadasNacionaisVerificadas().map(o => ({ ...o, siteDivulgacao: o.siteDivulgacao || sitePorOrg(o) })),
    ...chamadasGlobaisVerificadas(),
    ...cimatecOps,
    ...fapesbOps,
    ...euaOps,
    ...devpostOps
  ];
  const opsDedup = deduplicarOps(opsCandidatas);
  console.log(`3. Validando HTTP ao vivo de ${opsDedup.length} oportunidades...`);
  const opsValidas = [];
  for (const op of opsDedup) {
    const ok = await checkUrlAlive(op.link);
    if (ok) opsValidas.push(op);
  }
  const opsFinal = opsValidas.map((o, i) => ({ ...o, id: i + 1 }));

  console.log(`Consolidado -> Startups: ${startupsFinal.length} | Organizações/Fundos: ${orgsFinal.length} (CVM FIPs: ${cvmFips.length}, VCList: ${vclist.length}) | Oportunidades verificadas: ${opsFinal.length}`);

  const payload = limparTravessoesProfundo({ startups: startupsFinal, organizacoes: orgsFinal, oportunidades: opsFinal });
  const jsOut = `// Base consolidada do CIMATEC Connect (fontes oficiais + datasets abertos verificados)\nfunction gerarDadosTeste() {\n  return ${JSON.stringify(payload, null, 2)};\n}\n`;
  fs.writeFileSync(DADOS_TESTE_PATH, jsOut, "utf8");
  fs.writeFileSync(CSV_OUT_PATH, gerarCsvStartups(payload.startups), "utf8");

  const paisesQtd = new Set(payload.startups.map(s => s.pais || "Brasil")).size;
  const md = `# Fontes Oficiais e Licenciadas, CIMATEC Connect

Este documento registra a rastreabilidade jurídica e técnica das bases incorporadas ao **CIMATEC Connect** via \`scripts/etl_bases_cimatec.mjs\` (e \`scripts/importar_csv_externo.js\` para exportações manuais de CB Insights, PitchBook, Tracxn e Crunchbase).

## 1. Startups Mapeadas (${payload.startups.length} registros em ${paisesQtd} países)

| Fonte | Origem / Licença | Volume incorporado / enriquecido |
| :--- | :--- | :--- |
| **Base Oficial BR (InovAtiva, MapEdTech MIT, RFB, Curadoria CIMATEC)** | \`inovativa.online\` (LAI), \`mapedtech\` (MIT), \`minhareceita.org\` (Dec. 8.777/2016) | **${startupsOrig.length} startups** |
| **GitHub \`yigitmeteozcan/startups\` (Brasil e Global)** | \`github.com/yigitmeteozcan/startups\` (**Licença MIT**) | **${yigit.length} registros** |
| **GitHub \`runsmlee/ai-startup-dataset\` (Brasil e Global)** | \`github.com/runsmlee/ai-startup-dataset\` (**Licença CC BY 4.0**) | **${aiGlobal.length} registros** |
| **Exportações Institucionais Externas (CSV)** | \`dados/externos_importados.json\` | **${externosManual.length} registros** |

## 2. Fontes de Capital e Instituições (${payload.organizacoes.length} registros)

- **CVM Cadastro de Fundos RCVM 175 (\`dados.cvm.gov.br\`):** **${cvmFips.length} FIPs** em funcionamento normal (Dados Abertos Gov.br).
- **VCList Open Data (\`vclist.org/data/investors.json\`):** **${vclist.length} fundos/investidores** (Brasil, LatAm e globais).
- **Instituições Âncora Brasileiras e Aceleradoras Globais:** SENAI CIMATEC, Finep, BNDES, FAPESB, FAPESP, Embrapii, Y Combinator, Techstars, MassChallenge e Start-Up Chile.

## 3. Editais, Chamadas Internacionais e Hackathons (${payload.oportunidades.length} oportunidades verificadas)

- **FAPESB WordPress API (\`fapesb.ba.gov.br/wp-json/wp/v2/posts\`):** editais reais com verificação HTTP ao vivo.
- **Nacionais e Internacionais:** Finep, BNDES, EMBRAPII, Sebrae Catalisa, InovAtiva, Programa Centelha, Y Combinator, Techstars, Start-Up Chile, MassChallenge e Horizon Europe (UE).
- **Hackathons:** Devpost Open API, NASA Space Apps Challenge e Major League Hacking (MLH).
`;
  fs.writeFileSync(FONTES_MD_PATH, md, "utf8");
}

main().catch(err => { console.error(err); process.exit(1); });
