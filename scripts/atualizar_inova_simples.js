/**
 * =============================================================
 * ETL OFICIAL: INOVA SIMPLES, RECEITA FEDERAL DO BRASIL (RFB)
 * =============================================================
 * Baixa os arquivos públicos de Dados Abertos do CNPJ da Receita Federal,
 * filtra EXCLUSIVAMENTE as empresas enquadradas no regime Inova Simples
 * (Natureza Jurídica 2348, Empresa Simples de Inovação, LC 167/2019)
 * e gera um arquivo JSON/CSV pronto para importação no Radar de Startups.
 *
 * Requisitos: Node.js 18+ e utilitário unzip/tar ou PowerShell Expand-Archive (Windows).
 * Uso:
 *   node scripts/atualizar_inova_simples.js
 * =============================================================
 */

const fs = require("fs");
const path = require("path");
const readline = require("readline");
const { execSync } = require("child_process");

// Espelho oficial Nextcloud dos Dados Abertos CNPJ da Receita Federal
const URL_SHARE_RFB = "https://arquivos.receitafederal.gov.br/public.php/dav/files/YggdBLfdninEJX9/";
const DIR_TMP = path.join(__dirname, "_tmp_rfb");
const OUT_JSON = path.join(__dirname, "..", "dados", "inova_simples_rfb.json");
const OUT_CSV = path.join(__dirname, "..", "dados", "inova_simples_rfb.csv");

async function descobrirMesMaisRecente() {
  const res = await fetch(URL_SHARE_RFB, {
    method: "PROPFIND",
    headers: { Depth: "1", "User-Agent": "RadarStartups-ETL/1.0" }
  });
  if (!res.ok) {
    throw new Error(`Falha ao listar diretórios da Receita Federal (HTTP ${res.status}).`);
  }
  const xml = await res.text();
  const pastas = [...xml.matchAll(/(\d{4}-\d{2})\//g)].map(m => m[1]);
  const unicas = [...new Set(pastas)].sort();
  if (!unicas.length) throw new Error("Nenhuma pasta mensal encontrada no repositório da RFB.");
  return unicas[unicas.length - 1];
}

async function baixarArquivo(url, destino) {
  console.log(`Baixando: ${url}`);
  const res = await fetch(url, { headers: { "User-Agent": "RadarStartups-ETL/1.0" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} ao baixar ${url}`);
  const fileStream = fs.createWriteStream(destino);
  const reader = res.body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    fileStream.write(Buffer.from(value));
  }
  fileStream.end();
  await new Promise(resolve => fileStream.on("finish", resolve));
}

function extrairZip(zipPath, destDir) {
  if (process.platform === "win32") {
    execSync(`powershell -NoProfile -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${destDir}' -Force"`, { stdio: "inherit" });
  } else {
    execSync(`unzip -o "${zipPath}" -d "${destDir}"`, { stdio: "inherit" });
  }
}

async function lerEmpresasInovaSimples(csvDir) {
  const empresasInova = new Map();
  const arquivos = fs.readdirSync(csvDir).filter(f => /EMPRE/i.test(f));

  for (const arq of arquivos) {
    const rl = readline.createInterface({
      input: fs.createReadStream(path.join(csvDir, arq), { encoding: "latin1" }),
      crlfDelay: Infinity
    });
    for await (const linha of rl) {
      // Layout RFB Empresas: "cnpj_basico";"razao_social";"natureza_juridica";"qualificacao";"capital_social";"porte";"ente"
      const cols = linha.split(";").map(c => c.replace(/^"|"$/g, "").trim());
      if (cols[2] === "2348") { // 234-8 = Empresa Simples de Inovação (Inova Simples)
        empresasInova.set(cols[0], {
          cnpjBasico: cols[0],
          razaoSocial: cols[1],
          naturezaJuridica: "2348",
          porte: cols[5] || ""
        });
      }
    }
  }
  return empresasInova;
}

async function cruzarEstabelecimentos(csvDir, empresasInova) {
  const resultado = [];
  const arquivos = fs.readdirSync(csvDir).filter(f => /ESTABELE/i.test(f));

  for (const arq of arquivos) {
    const rl = readline.createInterface({
      input: fs.createReadStream(path.join(csvDir, arq), { encoding: "latin1" }),
      crlfDelay: Infinity
    });
    for await (const linha of rl) {
      const cols = linha.split(";").map(c => c.replace(/^"|"$/g, "").trim());
      const cnpjBasico = cols[0];
      const emp = empresasInova.get(cnpjBasico);
      if (!emp) continue;

      const situacao = cols[5]; // "02" = ATIVA
      if (situacao !== "02") continue;

      const cnpjCompleto = `${cols[0]}${cols[1]}${cols[2]}`;
      const cnpjFormatado = cnpjCompleto.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");

      resultado.push({
        cnpj: cnpjFormatado,
        razaoSocial: emp.razaoSocial,
        nomeFantasia: cols[4] || emp.razaoSocial,
        dataAbertura: cols[10],
        cnaePrincipal: cols[11],
        uf: cols[19],
        municipioCodigo: cols[20],
        fonteLegal: "Receita Federal, Dados Abertos CNPJ (Inova Simples 234-8)"
      });
    }
  }
  return resultado;
}

async function main() {
  if (!fs.existsSync(DIR_TMP)) fs.mkdirSync(DIR_TMP, { recursive: true });
  const mes = await descobrirMesMaisRecente();
  console.log(`Competência mais recente na Receita Federal: ${mes}`);

  // Baixa os 10 blocos de Empresas e Estabelecimentos
  for (let i = 0; i <= 9; i++) {
    const zipEmp = path.join(DIR_TMP, `Empresas${i}.zip`);
    if (!fs.existsSync(zipEmp)) {
      await baixarArquivo(`${URL_SHARE_RFB}${mes}/Empresas${i}.zip`, zipEmp);
      extrairZip(zipEmp, DIR_TMP);
    }
  }

  console.log("Filtrando CNPJs com Natureza Jurídica 2348 (Inova Simples)...");
  const empresasInova = await lerEmpresasInovaSimples(DIR_TMP);
  console.log(`Total de empresas Inova Simples encontradas: ${empresasInova.size}`);

  for (let i = 0; i <= 9; i++) {
    const zipEst = path.join(DIR_TMP, `Estabelecimentos${i}.zip`);
    if (!fs.existsSync(zipEst)) {
      await baixarArquivo(`${URL_SHARE_RFB}${mes}/Estabelecimentos${i}.zip`, zipEst);
      extrairZip(zipEst, DIR_TMP);
    }
  }

  const startupsAtivas = await cruzarEstabelecimentos(DIR_TMP, empresasInova);
  console.log(`Startups Inova Simples ATIVAS consolidadas: ${startupsAtivas.length}`);

  fs.writeFileSync(OUT_JSON, JSON.stringify(startupsAtivas, null, 2), "utf-8");
  const cols = ["cnpj", "razaoSocial", "nomeFantasia", "dataAbertura", "cnaePrincipal", "uf", "municipioCodigo", "fonteLegal"];
  const csv = "\uFEFF" + [cols.join(";")].concat(
    startupsAtivas.map(s => cols.map(c => `"${(s[c] ?? "").toString().replace(/"/g, '""')}"`).join(";"))
  ).join("\n");
  fs.writeFileSync(OUT_CSV, csv, "utf-8");
  console.log(`Arquivos gerados com sucesso:\n- ${OUT_JSON}\n- ${OUT_CSV}`);
}

if (require.main === module) {
  main().catch(err => {
    console.error("Erro no ETL Inova Simples:", err.message);
    process.exit(1);
  });
}
