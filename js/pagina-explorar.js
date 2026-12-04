// Diretório Explorar: painel lateral esquerdo com categorias e filtros retráteis (digitação + lista),
// mapa interativo (Canvas) com zoom por scroll do mouse, seletor 12/36/96 por página, buscas salvas e modal de detalhes.
montarLayout("explorar");

const CAMPOS = [
  "busca", "cnpj", "diferencial", "escopo", "pais", "regiao", "uf", "localidade",
  "setor", "estagio", "modelo", "publico",
  "tecnologia", "tamanhoTime", "faturamento", "investimento", "anoMin",
  "marcoLegal", "patente"
];
const campo = nome => document.getElementById("f-" + nome);

preencherDatalist("dl-f-diferencial", TAXONOMIAS.diferenciais);
preencherDatalist("dl-f-escopo", ["Internacional", "Nacional"]);
preencherDatalist("dl-f-pais", [...new Set(API.listarStartups().map(s => s.pais || "Brasil"))]);
preencherDatalist("dl-f-regiao", TAXONOMIAS.regioes);
preencherDatalist("dl-f-uf", TAXONOMIAS.estadosLista);
preencherDatalist("dl-f-setor", TAXONOMIAS.setores.filter(s => s.ativo));
preencherDatalist("dl-f-estagio", TAXONOMIAS.estagios);
preencherDatalist("dl-f-modelo", TAXONOMIAS.modelos);
preencherDatalist("dl-f-publico", TAXONOMIAS.publicos);
preencherDatalist("dl-f-tecnologia", TAXONOMIAS.tecnologias);
preencherDatalist("dl-f-tamanhoTime", TAXONOMIAS.tamanhosTime);
preencherDatalist("dl-f-faturamento", TAXONOMIAS.faixasFaturamento);
preencherDatalist("dl-f-investimento", [
  { slug: "captou-externo", nome: "Já captou recurso externo (Anjo/Seed/VC/Fomento)" },
  ...TAXONOMIAS.investimentos
]);

const parametros = new URLSearchParams(location.search);
CAMPOS.forEach(c => {
  const val = parametros.get(c);
  if (val && campo(c)) {
    campo(c).value = val;
    const details = campo(c).closest("details.filtro-acordeao");
    if (details) details.open = true;
    const cat = campo(c).closest("details.filtro-categoria-acordeao");
    if (cat) cat.open = true;
  }
});

inicializarAlternarFiltros("alternar-todos-filtros");

// Seletor de quantidade por página (12, 36 ou 96; padrão 12)
const selectPorPagina = document.getElementById("f-por-pagina");
if (parametros.get("porPagina") && ["12", "36", "96"].includes(parametros.get("porPagina"))) {
  selectPorPagina.value = parametros.get("porPagina");
}

// Mapa interativo (Leaflet + Canvas de alta performance) COM scrollWheelZoom: true
let mapa = null, camadaPontos = null, renderizadorCanvas = null;
if (window.L) {
  mapa = L.map("mapa", { scrollWheelZoom: true, preferCanvas: true }).setView([-14.5, -51], 4);
  renderizadorCanvas = L.canvas({ padding: 0.5 });
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18, attribution: "© OpenStreetMap"
  }).addTo(mapa);
  camadaPontos = L.layerGroup().addTo(mapa);
} else {
  document.getElementById("mapa").innerHTML = '<p class="vazio">Não foi possível carregar o mapa interativo.</p>';
}

let paginaAtual = 1;

function lerFiltros() {
  const f = {};
  CAMPOS.forEach(c => {
    const el = campo(c);
    if (el && el.value.trim()) f[c] = el.value.trim();
  });
  return f;
}

function atualizarIndicadoresAcordeao() {
  CAMPOS.forEach(c => {
    const el = campo(c);
    if (!el) return;
    const details = el.closest("details.filtro-acordeao");
    if (!details) return;
    details.classList.toggle("filtro-ativo", !!el.value.trim());
  });
}

function resumirFiltros(f) {
  const partes = [];
  if (f.busca) partes.push(`"${f.busca}"`);
  if (f.cnpj) partes.push(`CNPJ ${f.cnpj}`);
  if (f.diferencial) partes.push(f.diferencial);
  if (f.setor) partes.push(f.setor);
  if (f.uf) partes.push(f.uf);
  else if (f.regiao) partes.push(f.regiao);
  if (f.estagio) partes.push(f.estagio);
  if (f.tecnologia) partes.push(f.tecnologia);
  return partes.length ? partes.join(" · ") : "Todas as startups";
}

function renderizarBuscasSalvas() {
  const salvas = Armazem.ler("rs_buscas", []);
  const painel = document.getElementById("painel-buscas-salvas");
  const container = document.getElementById("lista-buscas-salvas");
  if (!salvas.length) {
    painel.classList.add("oculto");
    return;
  }
  painel.classList.remove("oculto");
  container.innerHTML = salvas.map((b, idx) => `
    <span class="busca-salva-chip">
      <a href="#" data-aplicar-busca="${idx}">${esc(b.rotulo || resumirFiltros(b.filtros))}</a>
      <button type="button" data-remover-busca="${idx}" title="Remover busca salva" aria-label="Remover busca salva">×</button>
    </span>
  `).join("");
}

function gerarBotoesPaginacao(atual, total) {
  const paginas = [];
  if (total <= 9) {
    for (let i = 1; i <= total; i++) paginas.push(i);
  } else {
    paginas.push(1);
    const ini = Math.max(2, atual - 2);
    const fim = Math.min(total - 1, atual + 2);
    if (ini > 2) paginas.push("...");
    for (let i = ini; i <= fim; i++) paginas.push(i);
    if (fim < total - 1) paginas.push("...");
    paginas.push(total);
  }
  return paginas.map(p => p === "..."
    ? `<span class="muted" style="padding:4px 6px;align-self:center">…</span>`
    : `<button type="button" class="botao botao-pequeno ${p === atual ? "" : "botao-linha"}" data-pagina="${p}">${p}</button>`
  ).join("");
}

function atualizar() {
  const filtros = lerFiltros();
  const qtdAtivos = Object.keys(filtros).length;
  document.getElementById("qtd-filtros-ativos").textContent = qtdAtivos;
  atualizarIndicadoresAcordeao();

  const paramsUrl = new URLSearchParams(filtros);
  if (selectPorPagina.value !== "12") paramsUrl.set("porPagina", selectPorPagina.value);
  const queryStr = paramsUrl.toString();
  history.replaceState(null, "", queryStr ? "?" + queryStr : location.pathname);

  const resultado = API.listarStartups(filtros);
  document.getElementById("contador").textContent =
    `${resultado.length.toLocaleString("pt-BR")} startup${resultado.length === 1 ? "" : "s"} encontrada${resultado.length === 1 ? "" : "s"}`;

  // Pontos no mapa renderizados em Canvas
  if (camadaPontos) {
    camadaPontos.clearLayers();
    resultado.filter(s => s.lat).forEach(s => {
      L.circleMarker([s.lat, s.lng], {
        renderer: renderizadorCanvas,
        radius: 6,
        color: "#018FF7",
        fillColor: "#012A5E",
        weight: 1.5,
        fillOpacity: .78
      })
        .bindPopup(`
          <strong>${esc(s.nome)}</strong><br>
          <span style="font-size:12px;color:#4C5064">${esc(s.cidade)} · ${esc(s.uf)}</span><br>
          <span style="font-size:12px">${esc(nomeDe("setores", s.setor))}</span><br>
          <a href="#" data-abrir-startup="${esc(s.slug)}">Abrir perfil →</a>
        `)
        .addTo(camadaPontos);
    });
  }

  // Lista paginada com seletor 12, 36 ou 96 por página
  const porPagina = Number(selectPorPagina.value) || CONFIG.itensPorPagina || 12;
  const totalPaginas = Math.max(1, Math.ceil(resultado.length / porPagina));
  paginaAtual = Math.min(Math.max(1, paginaAtual), totalPaginas);
  const inicioIdx = (paginaAtual - 1) * porPagina;
  const fimIdx = Math.min(inicioIdx + porPagina, resultado.length);
  const pagina = resultado.slice(inicioIdx, fimIdx);

  document.getElementById("faixa-exibicao").textContent = resultado.length
    ? `Exibindo ${inicioIdx + 1}-${fimIdx} de ${resultado.length.toLocaleString("pt-BR")}`
    : "Nenhum registro para o filtro selecionado";

  document.getElementById("lista").innerHTML = pagina.length
    ? pagina.map((s, idx) => cardStartup(s, idx)).join("")
    : '<p class="vazio">Nenhuma startup encontrada com os critérios selecionados. Limpe um ou mais filtros no painel lateral.</p>';

  ativarAnimacaoScroll(document.getElementById("lista"));

  if (resultado.length > 0) {
    document.getElementById("paginacao").innerHTML = `
      <span class="muted texto-paginacao-padrao">
        Página ${paginaAtual} de ${totalPaginas} (${porPagina} por página)
      </span>
      <div class="paginacao-botoes">
        <button type="button" class="botao botao-pequeno botao-linha botao-pag-icone" data-pagina="${paginaAtual - 1}" ${paginaAtual <= 1 ? "disabled" : ""} title="Página anterior" aria-label="Página anterior">←</button>
        ${gerarBotoesPaginacao(paginaAtual, totalPaginas)}
        <button type="button" class="botao botao-pequeno botao-linha botao-pag-icone" data-pagina="${paginaAtual + 1}" ${paginaAtual >= totalPaginas ? "disabled" : ""} title="Próxima página" aria-label="Próxima página">→</button>
      </div>`;
  } else {
    document.getElementById("paginacao").innerHTML = "";
  }
}

CAMPOS.forEach(c => {
  const el = campo(c);
  if (!el) return;
  el.addEventListener("input", () => { paginaAtual = 1; atualizar(); });
});

selectPorPagina.addEventListener("change", () => {
  paginaAtual = 1;
  atualizar();
});

campo("uf").addEventListener("change", () => {
  const ufVal = campo("uf").value.trim().toUpperCase();
  if (ufVal && TAXONOMIAS.ufs[ufVal]) {
    campo("regiao").value = TAXONOMIAS.ufs[ufVal];
    atualizar();
  }
});

document.getElementById("limpar").addEventListener("click", () => {
  CAMPOS.forEach(c => { if (campo(c)) campo(c).value = ""; });
  paginaAtual = 1;
  atualizar();
});

document.getElementById("lista").addEventListener("click", e => {
  const card = e.target.closest("[data-startup-slug]");
  if (!card) return;
  e.preventDefault();
  abrirDetalhesStartup(card.dataset.startupSlug);
});

document.getElementById("lista").addEventListener("keydown", e => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const card = e.target.closest("[data-startup-slug]");
  if (!card) return;
  e.preventDefault();
  abrirDetalhesStartup(card.dataset.startupSlug);
});

document.addEventListener("click", e => {
  const linkMapa = e.target.closest("a[data-abrir-startup]");
  if (!linkMapa) return;
  e.preventDefault();
  abrirDetalhesStartup(linkMapa.dataset.abrirStartup);
});

garantirModalStartup();

document.getElementById("paginacao").addEventListener("click", e => {
  const botao = e.target.closest("button[data-pagina]");
  if (!botao || botao.disabled) return;
  paginaAtual = Number(botao.dataset.pagina);
  atualizar();
  document.getElementById("contador").scrollIntoView({ behavior: "smooth" });
});

document.getElementById("salvar-busca").addEventListener("click", e => {
  e.preventDefault();
  const filtrosAtuais = lerFiltros();
  const salvas = Armazem.ler("rs_buscas", []);
  const rotulo = resumirFiltros(filtrosAtuais);
  salvas.unshift({ filtros: filtrosAtuais, rotulo, em: new Date().toISOString() });
  Armazem.salvar("rs_buscas", salvas.slice(0, 8));
  renderizarBuscasSalvas();
  const btn = e.currentTarget;
  const textoOriginal = btn.textContent;
  btn.textContent = "Busca salva nos favoritos ✓";
  setTimeout(() => { btn.textContent = textoOriginal; }, 2200);
});

document.getElementById("painel-buscas-salvas").addEventListener("click", e => {
  const linkAplicar = e.target.closest("[data-aplicar-busca]");
  if (linkAplicar) {
    e.preventDefault();
    const idx = Number(linkAplicar.dataset.aplicarBusca);
    const salvas = Armazem.ler("rs_buscas", []);
    if (salvas[idx]) {
      CAMPOS.forEach(c => {
        if (campo(c)) {
          campo(c).value = salvas[idx].filtros[c] || "";
          if (campo(c).value) {
            const details = campo(c).closest("details.filtro-acordeao");
            if (details) details.open = true;
            const cat = campo(c).closest("details.filtro-categoria-acordeao");
            if (cat) cat.open = true;
          }
        }
      });
      paginaAtual = 1;
      atualizar();
    }
    return;
  }
  const btnRemover = e.target.closest("[data-remover-busca]");
  if (btnRemover) {
    const idx = Number(btnRemover.dataset.removerBusca);
    const salvas = Armazem.ler("rs_buscas", []);
    salvas.splice(idx, 1);
    Armazem.salvar("rs_buscas", salvas);
    renderizarBuscasSalvas();
  }
});

renderizarBuscasSalvas();
atualizar();

const abrirSlug = parametros.get("abrir");
if (abrirSlug) {
  abrirDetalhesStartup(abrirSlug);
}
