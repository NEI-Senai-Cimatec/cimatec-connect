// Painel de dados estruturado: filtros laterais (igual ao Explorar), KPIs visíveis no Básico,
// gráficos e detalhamento borrados no Básico, rosca com % (valor) visível e tabela ordenável/buscável.
montarLayout("dashboard");

const CAMPOS_DASH = ["escopo", "pais", "regiao", "uf", "setor", "estagio", "modelo", "publico", "diferencial"];
const campoDash = nome => document.getElementById("d-" + nome);

preencherDatalist("dl-d-escopo", ["Internacional", "Nacional"]);
preencherDatalist("dl-d-pais", [...new Set(API.listarStartups().map(s => s.pais || "Brasil"))]);
preencherDatalist("dl-d-regiao", TAXONOMIAS.regioes);
preencherDatalist("dl-d-uf", TAXONOMIAS.estadosLista);
preencherDatalist("dl-d-setor", TAXONOMIAS.setores.filter(s => s.ativo));
preencherDatalist("dl-d-estagio", TAXONOMIAS.estagios);
preencherDatalist("dl-d-modelo", TAXONOMIAS.modelos);
preencherDatalist("dl-d-publico", TAXONOMIAS.publicos);
preencherDatalist("dl-d-diferencial", TAXONOMIAS.diferenciais);

// Mapa georreferenciado no Dashboard (mesma arquitetura Leaflet + Canvas do Explorar)
let mapaDash = null, camadaPontosDash = null, renderizadorCanvasDash = null;
const mapaDashEl = document.getElementById("mapa-dash");
if (mapaDashEl && window.L) {
  mapaDash = L.map("mapa-dash", { scrollWheelZoom: true, preferCanvas: true }).setView([-14.5, -51], 4);
  renderizadorCanvasDash = L.canvas({ padding: 0.5 });
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18, attribution: "© OpenStreetMap"
  }).addTo(mapaDash);
  camadaPontosDash = L.layerGroup().addTo(mapaDash);
} else if (mapaDashEl) {
  mapaDashEl.innerHTML = '<p class="vazio">Não foi possível carregar o mapa interativo.</p>';
}

garantirModalStartup();
document.addEventListener("click", e => {
  const linkMapa = e.target.closest("a[data-abrir-startup]");
  if (!linkMapa) return;
  e.preventDefault();
  abrirDetalhesStartup(linkMapa.dataset.abrirStartup);
});

function atualizarMapaDash(lista) {
  if (!camadaPontosDash) return;
  camadaPontosDash.clearLayers();
  let comCoords = 0;
  lista.filter(s => s.lat && s.lng).forEach(s => {
    comCoords++;
    L.circleMarker([s.lat, s.lng], {
      renderer: renderizadorCanvasDash,
      radius: 6,
      color: "#018FF7",
      fillColor: "#012A5E",
      weight: 1.5,
      fillOpacity: 0.78
    })
      .bindPopup(`
        <strong>${esc(s.nome)}</strong><br>
        <span style="font-size:12px;color:#4C5064">${esc(s.cidade)} · ${esc(s.uf)}</span><br>
        <span style="font-size:12px">${esc(nomeDe("setores", s.setor))}</span><br>
        <a href="#" data-abrir-startup="${esc(s.slug)}">Abrir perfil →</a>
      `)
      .addTo(camadaPontosDash);
  });
  const subMapa = document.getElementById("sub-mapa-dash");
  if (subMapa) {
    subMapa.textContent = `${comCoords.toLocaleString("pt-BR")} startup${comCoords === 1 ? "" : "s"} georreferenciada${comCoords === 1 ? "" : "s"} no recorte selecionado.`;
  }
}

inicializarAlternarFiltros("d-alternar-filtros");

// Padroniza a fonte do Chart.js
if (window.Chart) {
  Chart.defaults.font.family = '"Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  Chart.defaults.font.size = 12.5;
  Chart.defaults.color = "#393939";
}

const COR_AZUL_ESCURO = "#012A5E";
const COR_AZUL_MEDIO = "#164194";
const COR_AZUL_CLARO = "#018FF7";
const PALETA_SOBRIA = ["#012A5E", "#164194", "#018FF7", "#5D98CD", "#82B1DC"];
const graficos = {};
const dadosGraficos = {};
let abaAtivaDash = "startups";

let ultimaListaFiltrada = [];
let ordenacaoMunicipio = { coluna: "qtd", dir: "desc" };

function captouExterno(s) {
  return !!(s.investimento && !["nenhum", "proprio"].includes(s.investimento));
}

function lerFiltrosDash() {
  const f = {};
  CAMPOS_DASH.forEach(c => {
    const el = campoDash(c);
    if (el && el.value.trim()) f[c] = el.value.trim();
  });
  return f;
}

function obterListaFiltrada() {
  return API.listarStartups(lerFiltrosDash());
}

function atualizarEstadoPlano() {
  const ehPremium = API.ehPremium();
  const wrap = document.getElementById("dashboard-conteudo-premium");
  const aviso = document.getElementById("aviso-dashboard-basico");
  const btnCsv = document.getElementById("baixar-csv");
  if (wrap) wrap.classList.toggle("conteudo-borrado-basico", !ehPremium);
  if (aviso) aviso.classList.toggle("oculto", ehPremium);
  if (btnCsv) {
    btnCsv.disabled = !ehPremium;
    btnCsv.title = ehPremium ? "Exportar recorte em CSV" : "Disponível no Plano Premium";
  }
  document.querySelectorAll(".botao-export").forEach(b => {
    b.disabled = !ehPremium;
    b.title = ehPremium ? `Exportar gráfico em ${b.dataset.fmt.toUpperCase()}` : "Disponível no Plano Premium";
  });
}

// 1. Indicadores-chave (sempre visíveis, inclusive no Plano Básico)
function renderizarKpis(lista) {
  const totalBase = API.listarStartups().length;
  const total = lista.length;
  const paises = new Set(lista.map(s => s.pais || "Brasil")).size;
  const listaBr = lista.filter(s => (s.pais || "Brasil") === "Brasil");
  const ufsBr = new Set(listaBr.filter(s => TAXONOMIAS.ufs[s.uf]).map(s => s.uf)).size;
  const cidades = new Set(lista.filter(s => s.cidade).map(s => `${s.cidade}|${s.pais || "Brasil"}`)).size;
  const capitaisBr = listaBr.filter(s => s.capital).length;
  const pctCapital = listaBr.length ? Math.round((capitaisBr / listaBr.length) * 100) : 0;

  const captaram = lista.filter(captouExterno).length;
  const pctCaptaram = total ? Math.round((captaram / total) * 100) : 0;

  const valorTerritorial = paises > 1
    ? `${paises} ${paises === 1 ? "país" : "países"}`
    : `${cidades.toLocaleString("pt-BR")} ${cidades === 1 ? "município" : "municípios"}`;
  const notaTerritorial = paises > 1
    ? `Em ${ufsBr} estados brasileiros e ${cidades.toLocaleString("pt-BR")} cidades no mundo`
    : `Em ${ufsBr} estados brasileiros (${pctCapital}% nas capitais · ${listaBr.length ? 100 - pctCapital : 0}% no interior)`;

  document.getElementById("kpis").innerHTML = `
    <div class="kpi-humano">
      <span class="kpi-humano-rotulo">Startups no recorte</span>
      <strong class="kpi-humano-valor">${total.toLocaleString("pt-BR")}</strong>
      <span class="kpi-humano-nota">${total === totalBase ? "100% da base publicada" : `${Math.round((total / Math.max(1, totalBase)) * 100)}% do total de ${totalBase.toLocaleString("pt-BR")} empresas`}</span>
    </div>
    <div class="kpi-humano">
      <span class="kpi-humano-rotulo">Abrangência territorial</span>
      <strong class="kpi-humano-valor">${valorTerritorial}</strong>
      <span class="kpi-humano-nota">${notaTerritorial}</span>
    </div>
    <div class="kpi-humano">
      <span class="kpi-humano-rotulo">Acesso a capital externo</span>
      <strong class="kpi-humano-valor">${pctCaptaram}%</strong>
      <span class="kpi-humano-nota">${captaram.toLocaleString("pt-BR")} ${captaram === 1 ? "empresa captou" : "empresas captaram"} fomento, anjo, aceleração ou fundos</span>
    </div>
  `;
}

// Plugin para exibir percentual + quantidade com setas apontando para cada fatia (inclusive B2G pequeno)
const pluginRotuloRosca = {
  id: "rotuloRoscaPercentual",
  afterDatasetsDraw(chart) {
    if (chart.config.type !== "doughnut") return;
    const { ctx } = chart;
    const meta = chart.getDatasetMeta(0);
    const data = chart.data.datasets[0]?.data || [];
    const labels = chart.data.labels || [];
    const total = data.reduce((a, b) => a + b, 0);
    if (!total || !meta?.data?.length) return;

    const mobile = chart.width <= 380;
    ctx.save();
    ctx.font = mobile ? '700 9.5px "Nunito Sans", sans-serif' : '700 10.5px "Nunito Sans", sans-serif';
    ctx.textBaseline = "middle";

    const itens = [];
    const area = chart.chartArea || { left: 0, right: chart.width, top: 0, bottom: chart.height };
    meta.data.forEach((arc, i) => {
      const val = data[i];
      if (!val) return;
      const pct = (val / total) * 100;
      const props = arc.getProps(["x", "y", "startAngle", "endAngle", "outerRadius"], true);
      const mid = (props.startAngle + props.endAngle) / 2;
      const cos = Math.cos(mid);
      const sin = Math.sin(mid);
      const ladoDir = cos >= 0;
      const pctFmt = pct > 0 && pct < 1 ? pct.toFixed(1).replace(".", ",") : Math.round(pct);
      const rotuloBase = (labels[i] || "").split(":")[0].trim();
      const texto = `${rotuloBase}: ${pctFmt}% (${val.toLocaleString("pt-BR")})`;
      const desloc = mobile ? 8 : 14;

      itens.push({
        i,
        cx: props.x,
        cy: props.y,
        r: props.outerRadius,
        cos,
        sin,
        ladoDir,
        ax: props.x + cos * (props.outerRadius + 2),
        ay: props.y + sin * (props.outerRadius + 2),
        bx: props.x + cos * (props.outerRadius + desloc),
        by: props.y + sin * (props.outerRadius + desloc),
        texto
      });
    });

    // Evita sobreposição vertical nas laterais esquerda e direita
    [true, false].forEach(dir => {
      const grupo = itens.filter(it => it.ladoDir === dir).sort((a, b) => a.by - b.by);
      const minGap = mobile ? 14 : 16;
      for (let k = 1; k < grupo.length; k++) {
        if (grupo[k].by - grupo[k - 1].by < minGap) {
          grupo[k].by = grupo[k - 1].by + minGap;
        }
      }
    });

    itens.forEach(it => {
      const exBruto = it.ladoDir ? Math.max(it.bx + 8, it.cx + it.r + 12) : Math.min(it.bx - 8, it.cx - it.r - 12);
      const ex = exBruto;
      const espacoDisp = it.ladoDir ? Math.max(40, chart.width - ex - 10) : Math.max(40, ex - 10);
      const txtW = ctx.measureText(it.texto).width;
      const ey = Math.max(area.top + 12, Math.min(area.bottom - 12, it.by));

      // Linha + seta apontando para a fatia
      ctx.strokeStyle = "#164194";
      ctx.fillStyle = "#164194";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(it.bx, ey);
      ctx.lineTo(it.ax, it.ay);
      ctx.stroke();

      // Ponta da seta na borda da fatia
      const ang = Math.atan2(it.ay - ey, it.ax - it.bx);
      const tamSeta = 5;
      ctx.beginPath();
      ctx.moveTo(it.ax, it.ay);
      ctx.lineTo(it.ax - tamSeta * Math.cos(ang - Math.PI / 6), it.ay - tamSeta * Math.sin(ang - Math.PI / 6));
      ctx.lineTo(it.ax - tamSeta * Math.cos(ang + Math.PI / 6), it.ay - tamSeta * Math.sin(ang + Math.PI / 6));
      ctx.closePath();
      ctx.fill();

      // Texto sempre fora do anel; quebra em 2 linhas se espaço lateral for estreito
      ctx.fillStyle = "#012A5E";
      ctx.textAlign = it.ladoDir ? "left" : "right";
      const xTxt = it.ladoDir ? ex + 4 : ex - 4;
      if (txtW <= espacoDisp || !it.texto.includes(":")) {
        ctx.fillText(it.texto, xTxt, ey);
      } else {
        const [p1, p2] = it.texto.split(":");
        ctx.fillText(`${p1.trim()}:`, xTxt, ey - 6);
        ctx.fillText((p2 || "").trim(), xTxt, ey + 6);
      }
    });

    ctx.restore();
  }
};

// Plugin para exibir o valor exato na ponta das barras (garante leitura mesmo ao baixar PNG/SVG)
const pluginValorBarras = {
  id: "valorNasBarras",
  afterDatasetsDraw(chart) {
    const tipo = chart.config.type;
    if (tipo !== "bar" && tipo !== "line") return;
    const { ctx } = chart;
    const meta = chart.getDatasetMeta(0);
    const data = chart.data.datasets[0]?.data || [];
    if (!meta?.data?.length) return;
    const horizontal = chart.options.indexAxis === "y";

    const total = data.reduce((a, b) => a + Number(b || 0), 0);
    const mostrarPct = chart.canvas?.id === "g-publico";

    ctx.save();
    ctx.font = '700 11px "Nunito Sans", sans-serif';
    ctx.fillStyle = "#012A5E";

    meta.data.forEach((el, i) => {
      const val = Number(data[i] ?? 0);
      const pct = total ? (val / total) * 100 : 0;
      const pctFmt = pct > 0 && pct < 1 ? pct.toFixed(1).replace(".", ",") : Math.round(pct);
      const txt = mostrarPct ? `${val.toLocaleString("pt-BR")} (${pctFmt}%)` : val.toLocaleString("pt-BR");
      const { x, y } = el.getProps(["x", "y"], true);
      if (tipo === "line") {
        ctx.save();
        ctx.font = '700 10px "Nunito Sans", sans-serif';
        ctx.translate(x, y - 9);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.94)";
        ctx.strokeText(txt, 0, 0);
        ctx.fillText(txt, 0, 0);
        ctx.restore();
      } else if (horizontal) {
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(txt, x + 6, y);
      } else {
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(txt, x, y - 5);
      }
    });
    ctx.restore();
  }
};

function formatarRotuloGrafico(id, rotulo) {
  const s = String(rotulo || "");
  if (id === "g-estagio") {
    if (s === "Validação (MVP)") return ["Validação", "(MVP)"];
    if (s === "Escala (Scale-up)") return ["Escala", "(Scale-up)"];
    if (s === "Não encontrado") return ["Não", "encontrado"];
  }
  if (id === "g-publico") {
    if (s.includes("B2B2C")) return ["Empresas e", "consumidor (B2B2C)"];
    if (s.includes("B2B")) return ["Empresas /", "Indústria (B2B)"];
    if (s.includes("B2C")) return ["Consumidor", "final (B2C)"];
    if (s.includes("B2G")) return ["Setor público /", "Governo (B2G)"];
  }
  if (id === "g-investimento") {
    if (s.includes("Bootstrapping")) return ["Bootstrapping", "(sem captação)"];
    if (s.includes("Subvenção")) return ["Subvenção / fomento", "(Finep, FAPs, Sebrae)"];
    if (s.includes("Programa de")) return ["Programa de", "aceleração"];
    if (s.includes("Venture Capital")) return ["Venture Capital", "(Série A+)"];
  }
  return s;
}

// 2. Função de desenho de gráficos limpos
function desenhar(id, tipo, rotulos, valores, cor = COR_AZUL_MEDIO) {
  if (!window.Chart) return;
  if (graficos[id]) graficos[id].destroy();
  const deitado = tipo === "barh";
  const rosca = tipo === "doughnut";
  const totalRosca = rosca ? valores.reduce((a, b) => a + b, 0) : 0;

  const rotulosFinais = rosca
    ? rotulos.map((r, i) => {
      const val = valores[i] || 0;
      const pct = totalRosca ? ((val / totalRosca) * 100) : 0;
      const pctFmt = pct > 0 && pct < 1 ? pct.toFixed(1).replace(".", ",") : Math.round(pct);
      const sigla = (r || "").match(/\(([^)]+)\)/)?.[1] || r;
      return `${sigla}: ${pctFmt}% (${val.toLocaleString("pt-BR")})`;
    })
    : rotulos.map(r => formatarRotuloGrafico(id, r));

  const ehMobile = typeof window !== "undefined" && window.innerWidth <= 640;
  const rotulosFinalGrafico = (!rosca && ehMobile && deitado && id !== "g-publico" && id !== "g-investimento")
    ? rotulosFinais.map(r => (!Array.isArray(r) && String(r).length > 18 ? String(r).slice(0, 17) + "…" : r))
    : rotulosFinais;

  const paddingCfg = rosca
    ? (ehMobile ? { top: 18, bottom: 8, left: 10, right: 10 } : { top: 22, bottom: 8, left: 16, right: 16 })
    : deitado
      ? { top: 6, right: id === "g-publico" ? 96 : 56, bottom: 4, left: id === "g-publico" ? 8 : 4 }
      : (tipo === "line" ? { top: 52, right: 20, bottom: 4, left: 10 } : { top: 28, right: 20, bottom: 14, left: 10 });

  graficos[id] = new Chart(document.getElementById(id), {
    type: deitado ? "bar" : tipo,
    data: {
      labels: rotulosFinalGrafico,
      datasets: [{
        data: valores,
        backgroundColor: rosca ? PALETA_SOBRIA : (tipo === "line" ? "rgba(22, 65, 148, 0.10)" : cor),
        borderColor: rosca ? "#FFFFFF" : COR_AZUL_ESCURO,
        borderWidth: rosca ? 2 : (tipo === "line" ? 2.2 : 0),
        fill: tipo === "line",
        tension: 0.2,
        borderRadius: rosca ? 0 : 3,
        maxBarThickness: 26,
        radius: rosca ? (ehMobile ? "42%" : "48%") : undefined
      }]
    },
    options: {
      indexAxis: deitado ? "y" : "x",
      maintainAspectRatio: false,
      responsive: true,
      cutout: rosca ? "56%" : undefined,
      layout: { padding: paddingCfg },
      plugins: {
        legend: {
          display: rosca,
          position: "bottom",
          labels: { boxWidth: 11, padding: ehMobile ? 8 : 12, font: { size: ehMobile ? 10.5 : 11.5 } }
        },
        tooltip: rosca ? {
          callbacks: {
            label(ctx) {
              const val = ctx.parsed || 0;
              const pct = totalRosca ? ((val / totalRosca) * 100) : 0;
              const pctFmt = pct > 0 && pct < 1 ? pct.toFixed(1).replace(".", ",") : Math.round(pct);
              return ` ${pctFmt}% (${val.toLocaleString("pt-BR")})`;
            }
          }
        } : {}
      },
      scales: rosca ? {} : {
        x: {
          grace: deitado ? "14%" : undefined,
          grid: { color: deitado ? "#EEF2F6" : "transparent" },
          ticks: {
            precision: 0,
            autoSkip: deitado || tipo === "line",
            maxRotation: 0,
            padding: 4,
            font: { size: id === "g-estagio" ? (ehMobile ? 9.5 : 10.5) : 11 }
          }
        },
        y: {
          min: deitado ? undefined : 0,
          grace: deitado ? undefined : (tipo === "line" ? "20%" : "14%"),
          grid: { color: deitado ? "transparent" : "#EEF2F6" },
          afterFit: (id === "g-publico" || id === "g-investimento")
            ? (scale => { scale.width = Math.max(scale.width, ehMobile ? 120 : 148); })
            : undefined,
          ticks: { precision: 0, autoSkip: false, font: { size: id === "g-publico" ? 11 : 11.5 } }
        }
      }
    },
    plugins: rosca ? [pluginRotuloRosca] : [pluginValorBarras]
  });
}

function nomeEstadoPorUf(uf) {
  const sigla = String(uf || "").toUpperCase();
  const item = (TAXONOMIAS.estadosLista || []).find(e => e.slug === sigla);
  return item ? item.nome : sigla;
}

function porCampo(lista, campo, listaTaxonomia, limite) {
  let pares = API.contarPor(lista, campo);
  if (limite) pares = pares.slice(0, limite);
  return [
    pares.map(([k]) => listaTaxonomia ? nomeDe(listaTaxonomia, k) : k),
    pares.map(([, v]) => v)
  ];
}

const desenharOriginal = desenhar;
desenhar = function (id, tipo, labels, valores, cor) {
  dadosGraficos[id] = { labels: [...labels], valores: [...valores] };
  return desenharOriginal(id, tipo, labels, valores, cor);
};

let paginaTabelaDash = 1;
const POR_PAGINA_TABELA = 10;

function gerarBotoesPaginacaoDash(atual, total) {
  const paginas = [];
  if (total <= 7) {
    for (let i = 1; i <= total; i++) paginas.push(i);
  } else {
    paginas.push(1);
    const ini = Math.max(2, atual - 1);
    const fim = Math.min(total - 1, atual + 1);
    if (ini > 2) paginas.push("...");
    for (let i = ini; i <= fim; i++) paginas.push(i);
    if (fim < total - 1) paginas.push("...");
    paginas.push(total);
  }
  return paginas.map(p => p === "..."
    ? `<span class="muted" style="padding:4px 6px;align-self:center">…</span>`
    : `<button type="button" class="botao botao-pequeno ${p === atual ? "" : "botao-linha"}" data-dash-pag="${p}">${p}</button>`
  ).join("");
}

// 3. Tabela detalhada de startups com busca por palavra-chave e ordenação por coluna
function renderizarTabelaStartups(lista) {
  const buscaEl = document.getElementById("busca-municipio");
  const termo = normalizar(buscaEl ? buscaEl.value : "");
  let dados = lista.map(s => {
    const ehBr = (s.pais || "Brasil") === "Brasil";
    const locUfPais = ehBr ? (nomeEstadoPorUf(s.uf) || s.uf || "") : (s.pais || "");
    return {
      slug: s.slug,
      nome: s.nome || "-",
      localizacao: `${s.cidade || "-"} / ${locUfPais || "-"}`,
      setor: nomeDe("setores", s.setor),
      estagio: s.estagio ? nomeDe("estagios", s.estagio) : "-",
      modelo: s.modelo ? nomeDe("modelos", s.modelo) : "-",
      publico: s.publico ? s.publico.toUpperCase() : "-",
      anoFundacao: Number(s.anoFundacao) || 0,
      tamanhoTime: s.tamanhoTime ? nomeDe("tamanhosTime", s.tamanhoTime) : "-",
      investimento: s.investimento ? nomeDe("investimentos", s.investimento) : "-",
      _busca: s._buscaNorm || normalizar(`${s.nome} ${s.cidade} ${s.uf} ${locUfPais} ${s.pais || ""} ${s.setor} ${s.modelo} ${s.estagio} ${s.publico}`)
    };
  });

  if (termo) {
    dados = dados.filter(s =>
      s._busca.includes(termo) ||
      normalizar(`${s.setor} ${s.estagio} ${s.modelo} ${s.publico} ${s.investimento} ${s.anoFundacao}`).includes(termo)
    );
  }

  const colValida = ["nome", "localizacao", "setor", "estagio", "modelo", "publico", "anoFundacao", "tamanhoTime", "investimento"].includes(ordenacaoMunicipio.coluna);
  const coluna = colValida ? ordenacaoMunicipio.coluna : "nome";
  const dir = colValida ? ordenacaoMunicipio.dir : "asc";
  const fator = dir === "asc" ? 1 : -1;

  dados.sort((a, b) => {
    const va = a[coluna];
    const vb = b[coluna];
    if (typeof va === "number" && typeof vb === "number") return (va - vb) * fator;
    return String(va).localeCompare(String(vb), "pt-BR") * fator;
  });

  const pagEl = document.getElementById("dash-paginacao");
  if (!dados.length) {
    document.getElementById("tabela-polos").innerHTML = '<p class="vazio">Nenhuma startup encontrada para os critérios selecionados.</p>';
    if (pagEl) pagEl.innerHTML = "";
    return;
  }

  const totalPaginas = Math.max(1, Math.ceil(dados.length / POR_PAGINA_TABELA));
  paginaTabelaDash = Math.min(Math.max(1, paginaTabelaDash), totalPaginas);
  const ini = (paginaTabelaDash - 1) * POR_PAGINA_TABELA;
  const fim = Math.min(ini + POR_PAGINA_TABELA, dados.length);
  const exibidos = dados.slice(ini, fim);

  const th = (col, rotulo) => {
    const ativo = coluna === col;
    const seta = ativo ? (dir === "asc" ? " ↑" : " ↓") : " ⇅";
    return `<th class="th-ordenavel ${ativo ? "ordenado" : ""}" data-ordenar="${col}" tabindex="0" role="button">${rotulo}<span class="seta-ordem">${seta}</span></th>`;
  };

  const linhas = exibidos.map(s => `
    <tr>
      <td><a href="explorar.html?abrir=${encodeURIComponent(s.slug)}"><strong>${esc(s.nome)}</strong></a></td>
      <td>${esc(s.localizacao)}</td>
      <td>${esc(s.setor)}</td>
      <td>${esc(s.estagio)}</td>
      <td>${esc(s.modelo)}</td>
      <td>${esc(s.publico)}</td>
      <td>${s.anoFundacao || "-"}</td>
      <td>${esc(s.tamanhoTime)}</td>
      <td>${esc(s.investimento)}</td>
    </tr>`).join("");

  document.getElementById("tabela-polos").innerHTML = `
    <table class="tabela-dados">
      <thead>
        <tr>
          ${th("nome", "Startup")}
          ${th("localizacao", "Localização")}
          ${th("setor", "Setor produtivo")}
          ${th("estagio", "Estágio")}
          ${th("modelo", "Modelo de negócio")}
          ${th("publico", "Público")}
          ${th("anoFundacao", "Fundação")}
          ${th("tamanhoTime", "Porte")}
          ${th("investimento", "Captação")}
        </tr>
      </thead>
      <tbody>${linhas}</tbody>
    </table>`;

  if (pagEl) {
    pagEl.innerHTML = `
      <span class="muted texto-paginacao-padrao">
        Exibindo ${ini + 1}-${fim} de ${dados.length.toLocaleString("pt-BR")} startups (Página ${paginaTabelaDash} de ${totalPaginas})
      </span>
      <div class="paginacao-botoes">
        <button type="button" class="botao botao-pequeno botao-linha botao-pag-icone" data-dash-pag="1" ${paginaTabelaDash <= 1 ? "disabled" : ""} title="Voltar ao início" aria-label="Voltar ao início">«</button>
        <button type="button" class="botao botao-pequeno botao-linha botao-pag-icone" data-dash-pag="${paginaTabelaDash - 1}" ${paginaTabelaDash <= 1 ? "disabled" : ""} title="Voltar 1 página" aria-label="Voltar 1 página">←</button>
        ${gerarBotoesPaginacaoDash(paginaTabelaDash, totalPaginas)}
        <label class="paginacao-ir-para" title="Escolher número da página">
          <input id="dash-pag-input" type="number" min="1" max="${totalPaginas}" value="${paginaTabelaDash}" aria-label="Escolher número da página" title="Escolher número da página">
        </label>
        <button type="button" class="botao botao-pequeno botao-linha botao-pag-icone" id="dash-pag-ir" title="Ir para a página escolhida" aria-label="Ir para a página escolhida">↵</button>
        <button type="button" class="botao botao-pequeno botao-linha botao-pag-icone" data-dash-pag="${paginaTabelaDash + 1}" ${paginaTabelaDash >= totalPaginas ? "disabled" : ""} title="Avançar 1 página" aria-label="Avançar 1 página">→</button>
        <button type="button" class="botao botao-pequeno botao-linha botao-pag-icone" data-dash-pag="${totalPaginas}" ${paginaTabelaDash >= totalPaginas ? "disabled" : ""} title="Ir para o final" aria-label="Ir para o final">»</button>
      </div>`;
  }
}

function atualizar() {
  atualizarEstadoPlano();

  const filtros = lerFiltrosDash();
  document.getElementById("d-qtd-filtros").textContent = Object.keys(filtros).length;
  CAMPOS_DASH.forEach(c => {
    const el = campoDash(c);
    if (!el) return;
    const det = el.closest("details.filtro-acordeao");
    if (det) det.classList.toggle("filtro-ativo", !!el.value.trim());
  });

  const lista = obterListaFiltrada();
  ultimaListaFiltrada = lista;
  paginaTabelaDash = 1;

  renderizarKpis(lista);
  atualizarMapaDash(lista);
  renderizarTabelaStartups(lista);

  const topSetor = API.contarPor(lista, "setor")[0];
  document.getElementById("sub-setor").textContent = topSetor
    ? `Liderado por ${nomeDe("setores", topSetor[0])} (${topSetor[1]} ${topSetor[1] === 1 ? "empresa" : "empresas"}).`
    : "Participação dos principais setores no recorte selecionado.";

  const listaBrUf = lista.filter(s => (s.pais || "Brasil") === "Brasil" && TAXONOMIAS.ufs[s.uf]);
  const paresUf = API.contarPor(listaBrUf, "uf").slice(0, 10);
  const topUf = paresUf[0];
  document.getElementById("sub-uf").textContent = topUf
    ? `${nomeEstadoPorUf(topUf[0])} concentra ${topUf[1].toLocaleString("pt-BR")} ${topUf[1] === 1 ? "startup brasileira" : "startups brasileiras"} neste recorte.`
    : "Nenhuma startup brasileira no recorte selecionado.";

  const paresPais = API.contarPor(lista, "pais").slice(0, 10);
  const topPais = paresPais[0];
  const subPaisEl = document.getElementById("sub-pais");
  if (subPaisEl) {
    subPaisEl.textContent = topPais
      ? `${topPais[0]} concentra ${topPais[1].toLocaleString("pt-BR")} ${topPais[1] === 1 ? "startup" : "startups"} neste recorte.`
      : "Países com maior volume de startups mapeadas.";
  }

  desenhar("g-setor", "barh", ...porCampo(lista, "setor", "setores", 10), COR_AZUL_ESCURO);
  desenhar("g-uf", "barh", paresUf.map(([uf]) => nomeEstadoPorUf(uf)), paresUf.map(([, v]) => v), COR_AZUL_MEDIO);
  desenhar("g-pais", "barh", paresPais.map(([p]) => p || "Brasil"), paresPais.map(([, v]) => v), COR_AZUL_ESCURO);

  const naOrdem = (campo, tax) => {
    const itens = TAXONOMIAS[tax];
    return [itens.map(i => i.nome), itens.map(i => lista.filter(s => s[campo] === i.slug).length)];
  };

  desenhar("g-estagio", "bar", ...naOrdem("estagio", "estagios"), COR_AZUL_CLARO);
  desenhar("g-investimento", "barh", ...porCampo(lista, "investimento", "investimentos"), COR_AZUL_MEDIO);
  desenhar("g-time", "barh", ...naOrdem("tamanhoTime", "tamanhosTime"), COR_AZUL_ESCURO);
  desenhar("g-publico", "barh", ...porCampo(lista, "publico", "publicos"), COR_AZUL_MEDIO);

  const anos = [...new Set(lista.map(s => s.anoFundacao))].filter(a => a && Number(a) >= 1995).sort();
  desenhar("g-ano", "line", anos, anos.map(a => lista.filter(s => s.anoFundacao === a).length));

  if (abaAtivaDash === "capital") renderizarAbaCapital();
  if (abaAtivaDash === "editais") renderizarAbaEditais();
}

function renderizarAbaCapital() {
  const porEstagio = API.fontesPorEstagio()
    .filter(x => x.total > 0)
    .sort((a, b) => b.total - a.total);
  desenhar("g-cap-estagio", "barh", porEstagio.map(x => x.estagio), porEstagio.map(x => x.total), COR_AZUL_ESCURO);

  const orgs = API.listarOrganizacoes().map(o => ({ ...o, tipo: o.tipo === "anjo" ? "anjos" : o.tipo }));
  desenhar("g-cap-tipo", "barh", ...porCampo(orgs, "tipo", "tiposOrganizacao", 10), COR_AZUL_CLARO);

  const contagemSetor = {};
  orgs.forEach(o => (o.setoresFoco || []).forEach(s => { contagemSetor[s] = (contagemSetor[s] || 0) + 1; }));
  const topSetores = Object.entries(contagemSetor).sort((a, b) => b[1] - a[1]).slice(0, 10);
  desenhar("g-cap-setor", "barh", topSetores.map(([k]) => nomeDe("setores", k)), topSetores.map(([, v]) => v), COR_AZUL_MEDIO);
}

function renderizarAbaEditais() {
  const ops = API.listarOportunidades(null, { incluirEncerradas: true });
  const rotSit = { aberta: "Aberta", "fluxo-continuo": "Fluxo contínuo", encerrada: "Encerrada" };
  const sitPares = API.contarPor(ops, "situacao");
  desenhar("g-ed-situacao", "doughnut", sitPares.map(([k]) => rotSit[k] || k), sitPares.map(([, v]) => v));

  desenhar("g-ed-fonte", "barh", ...porCampo(ops, "fonte", null, 10), COR_AZUL_ESCURO);
  desenhar("g-ed-tema", "barh", ...porCampo(ops, "tema", null, 10), COR_AZUL_CLARO);
}

function baixarArquivo(href, nome) {
  const a = document.createElement("a");
  a.href = href;
  a.download = nome;
  a.click();
}

document.querySelectorAll(".dash-tab").forEach(btn => {
  btn.addEventListener("click", () => {
    abaAtivaDash = btn.dataset.dashAba;
    document.querySelectorAll(".dash-tab").forEach(b => {
      const ativo = b === btn;
      b.classList.toggle("ativo", ativo);
      b.setAttribute("aria-selected", ativo ? "true" : "false");
    });
    document.querySelectorAll(".dash-aba-painel").forEach(p => {
      p.classList.toggle("oculto", p.id !== `aba-${abaAtivaDash}`);
    });
    if (abaAtivaDash === "startups" && mapaDash) setTimeout(() => mapaDash.invalidateSize(), 60);
    if (abaAtivaDash === "capital") renderizarAbaCapital();
    if (abaAtivaDash === "editais") renderizarAbaEditais();
  });
});

document.addEventListener("click", e => {
  const btn = e.target.closest(".botao-export");
  if (!btn || !API.ehPremium()) return;
  const box = btn.closest(".grafico-acoes");
  const id = box?.dataset.exportId;
  const fmt = btn.dataset.fmt;
  if (!id || !fmt) return;

  if (fmt === "csv") {
    const d = dadosGraficos[id];
    if (!d) return;
    const linhas = ["\"Categoria\";\"Quantidade\""].concat(
      d.labels.map((l, i) => `"${(Array.isArray(l) ? l.join(" ") : String(l)).replace(/"/g, '""')}";${d.valores[i] ?? 0}`)
    );
    const blob = new Blob(["\uFEFF" + linhas.join("\n")], { type: "text/csv;charset=utf-8" });
    baixarArquivo(URL.createObjectURL(blob), `${id}.csv`);
    return;
  }

  const chart = graficos[id];
  if (!chart) return;
  const dataUrl = chart.toBase64Image("image/png", 1);
  if (fmt === "png") {
    baixarArquivo(dataUrl, `${id}.png`);
  } else if (fmt === "svg") {
    const w = chart.width || 800;
    const h = chart.height || 400;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#ffffff"/><image href="${dataUrl}" width="${w}" height="${h}"/></svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    baixarArquivo(URL.createObjectURL(blob), `${id}.svg`);
  }
});

// Eventos dos filtros laterais (aceita digitação e seleção da lista)
CAMPOS_DASH.forEach(c => {
  const el = campoDash(c);
  if (el) el.addEventListener("input", atualizar);
});

document.getElementById("d-limpar").addEventListener("click", () => {
  CAMPOS_DASH.forEach(c => { if (campoDash(c)) campoDash(c).value = ""; });
  atualizar();
});

document.getElementById("busca-municipio").addEventListener("input", () => {
  paginaTabelaDash = 1;
  renderizarTabelaStartups(ultimaListaFiltrada);
});

document.getElementById("tabela-polos").addEventListener("click", e => {
  const th = e.target.closest("th[data-ordenar]");
  if (!th) return;
  const col = th.dataset.ordenar;
  if (ordenacaoMunicipio.coluna === col) {
    ordenacaoMunicipio.dir = ordenacaoMunicipio.dir === "asc" ? "desc" : "asc";
  } else {
    ordenacaoMunicipio = { coluna: col, dir: col === "anoFundacao" ? "desc" : "asc" };
  }
  paginaTabelaDash = 1;
  renderizarTabelaStartups(ultimaListaFiltrada);
});

document.getElementById("dash-paginacao").addEventListener("click", e => {
  if (e.target.id === "dash-pag-ir") {
    const inp = document.getElementById("dash-pag-input");
    const num = Number(inp?.value);
    if (Number.isFinite(num) && num >= 1) {
      paginaTabelaDash = Math.floor(num);
      renderizarTabelaStartups(ultimaListaFiltrada);
    }
    return;
  }
  const btn = e.target.closest("button[data-dash-pag]");
  if (!btn || btn.disabled) return;
  paginaTabelaDash = Number(btn.dataset.dashPag);
  renderizarTabelaStartups(ultimaListaFiltrada);
});

document.getElementById("dash-paginacao").addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.id === "dash-pag-input") {
    e.preventDefault();
    const num = Number(e.target.value);
    if (Number.isFinite(num) && num >= 1) {
      paginaTabelaDash = Math.floor(num);
      renderizarTabelaStartups(ultimaListaFiltrada);
    }
  }
});

campoDash("uf")?.addEventListener("change", () => {
  const ufVal = campoDash("uf").value.trim().toUpperCase();
  if (ufVal && TAXONOMIAS.ufs[ufVal]) {
    campoDash("regiao").value = TAXONOMIAS.ufs[ufVal];
    atualizar();
  }
});

document.getElementById("tabela-polos").addEventListener("keydown", e => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const th = e.target.closest("th[data-ordenar]");
  if (!th) return;
  e.preventDefault();
  th.click();
});

const btnDashPrem = document.getElementById("dash-ativar-premium");
if (btnDashPrem) {
  const conv = API.nivelAcesso() === "convidado";
  btnDashPrem.textContent = conv ? "Entrar na plataforma" : "Conhecer níveis de acesso";
  btnDashPrem.addEventListener("click", () => {
    location.href = conv ? "login.html?voltar=dashboard.html" : "sobre.html";
  });
}

// Exportação CSV
document.getElementById("baixar-csv").addEventListener("click", () => {
  if (!API.ehPremium()) return;
  const lista = obterListaFiltrada();
  const colunas = [
    "nome", "razaoSocial", "cnpj", "pais", "cidade", "uf", "regiao",
    "setor", "estagio", "modelo", "publico", "anoFundacao",
    "tamanhoTime", "faturamento", "investimento", "marcoLegal", "patente"
  ];
  const linha = valores => valores.map(v => `"${(v ?? "").toString().replace(/"/g, '""')}"`).join(";");
  const csv = "\uFEFF" + [linha(colunas)].concat(lista.map(s => linha(colunas.map(c => s[c])))).join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = "painel-startups-nei.csv";
  link.click();
});

atualizar();
