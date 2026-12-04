// Diretório de organizações e apoiadores: filtros laterais iguais ao Explorar + modal detalhado
montarLayout("organizacoes");

const fBusca = document.getElementById("g-busca");
const fEscopo = document.getElementById("g-escopo");
const fTipo = document.getElementById("g-tipo");
const fUf = document.getElementById("g-uf");
const fPais = document.getElementById("g-pais");
const fEstagio = document.getElementById("g-estagio");
const selectOrgPorPagina = document.getElementById("g-por-pagina");
let paginaOrgAtual = 1;

function gerarBotoesPaginacaoOrg(atual, total) {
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
    : `<button type="button" class="botao botao-pequeno ${p === atual ? "" : "botao-linha"}" data-org-pagina="${p}">${p}</button>`
  ).join("");
}

const paisesOrgs = [...new Set(API.listarOrganizacoes().map(o => o.pais || "Brasil"))];
const estagiosOrgs = TAXONOMIAS.estagiosCapital || ["Pré-seed", "Seed", "Série A", "Série B", "Growth", "Multiestágio"];
preencherDatalist("dl-g-escopo", ["Internacional", "Nacional"]);
preencherDatalist("dl-g-tipo", TAXONOMIAS.tiposOrganizacao);
preencherDatalist("dl-g-uf", TAXONOMIAS.estadosLista);
preencherDatalist("dl-g-pais", paisesOrgs);
preencherDatalist("dl-g-estagio", estagiosOrgs);
preencherSelect(document.getElementById("n-tipo"), TAXONOMIAS.tiposOrganizacao, "Escolha");
preencherSelect(document.getElementById("n-uf"), TAXONOMIAS.estadosLista, "Escolha");

function resolverOrgSlug(valor, lista) {
  const v = normalizar((valor || "").trim());
  if (!v) return "";
  const ex = (lista || []).find(i => normalizar(i.slug) === v || normalizar(i.nome) === v);
  if (ex) return ex.slug;
  const parc = (lista || []).find(i => normalizar(i.nome).includes(v));
  return parc ? parc.slug : v;
}

function abrirDetalhesOrganizacao(id) {
  const o = API.buscarOrganizacao(id);
  if (!o) return;

  const modal = document.getElementById("janela-organizacao");
  document.getElementById("org-modal-avatar").innerHTML = avatar(o.nome, "grande");
  document.getElementById("org-modal-tags").innerHTML = `
    <span class="tag">${esc(nomeDe("tiposOrganizacao", o.tipo))}</span>
    <span class="tag tag-suave">${esc(o.cidade)} · ${esc(o.uf)}</span>
  `;
  document.getElementById("org-modal-titulo").textContent = o.nome;
  document.getElementById("org-modal-local").textContent = o.endereco || `${o.cidade}, ${o.uf}`;

  const setoresTexto = (o.setoresFoco && o.setoresFoco.length)
    ? o.setoresFoco.map(s => nomeDe("setores", s)).join(", ")
    : "Multissetorial (agnóstico)";
  const estagiosTexto = (o.estagiosFoco && o.estagiosFoco.length)
    ? o.estagiosFoco.map(e => nomeDe("estagios", e)).join(", ")
    : "Todos os estágios de maturidade";

  const temServicosProprios = Array.isArray(o.servicos) && o.servicos.length > 0;
  const patFmt = o.patrimonioLiquido > 0
    ? Number(o.patrimonioLiquido).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 })
    : "";

  const opRelacionadas = API.listarOportunidades().filter(op =>
    normalizar(op.organizacao).includes(normalizar(o.nome.split(/[-|]/)[0].trim()))
  );

  document.getElementById("org-modal-corpo").innerHTML = `
    <div class="janela-secao">
      <span class="janela-rotulo">Atuação institucional</span>
      <p style="margin:4px 0 8px">${esc(o.descricao)}</p>
      ${o.sobre && o.sobre !== o.descricao ? `<p class="muted" style="margin:0;font-size:0.92rem">${esc(o.sobre)}</p>` : ""}
    </div>

    ${temServicosProprios ? `
      <div class="janela-secao">
        <span class="janela-rotulo">Programas, infraestrutura e serviços oferecidos</span>
        <ul style="margin:6px 0 0;padding-left:18px;font-size:0.92rem">${o.servicos.map(s => `<li style="margin-bottom:4px">${esc(s)}</li>`).join("")}</ul>
      </div>` : ((o.gestor && normalizar(o.gestor) !== normalizar(o.nome)) || o.cnpjFundo || patFmt) ? `
      <div class="janela-secao">
        <span class="janela-rotulo">Estrutura e registro do fundo</span>
        <dl class="dados-lista" style="margin-top:6px">
          ${(o.gestor && normalizar(o.gestor) !== normalizar(o.nome)) ? `<div><dt>Gestora / Administrador</dt><dd>${esc(o.gestor)}</dd></div>` : ""}
          ${o.cnpjFundo ? `<div><dt>CNPJ do fundo</dt><dd>${esc(o.cnpjFundo)}</dd></div>` : ""}
          ${patFmt ? `<div><dt>Patrimônio líquido</dt><dd>${esc(patFmt)}</dd></div>` : ""}
          ${o.fonteDados ? `<div><dt>Fonte dos dados</dt><dd>${esc(o.fonteDados)}</dd></div>` : ""}
        </dl>
      </div>` : ""}

    <div class="janela-secao">
      <dl class="dados-lista">
        <div>
          <dt>Modalidade de apoio / Ticket</dt>
          <dd>${esc(o.ticketOuApoio || "Apoio institucional, mentoria e conexão")}</dd>
        </div>
        <div>
          <dt>Estágios atendidos</dt>
          <dd>${esc(estagiosTexto)}</dd>
        </div>
        <div style="grid-column:span 2">
          <dt>Setores prioritários / Tese</dt>
          <dd>${esc(setoresTexto)}</dd>
        </div>
      </dl>
    </div>

    ${opRelacionadas.length ? `
      <div class="janela-secao">
        <span class="janela-rotulo">Oportunidades abertas desta organização</span>
        ${opRelacionadas.map(op => `
          <p style="margin:6px 0">
            <a href="oportunidades.html#op-${op.id}"><strong>${esc(op.titulo)}</strong></a>
            <span class="muted" style="font-size:0.84rem"> · Prazo: ${formatarData(op.prazo)}</span>
          </p>
        `).join("")}
      </div>` : ""}

    <div class="janela-secao" style="background:var(--nevoa);padding:14px;border:1px solid var(--cor-borda)">
      <span class="janela-rotulo">Canais oficiais e contato</span>
      ${o.site ? `<p style="margin:4px 0 6px;font-size:0.88rem;word-break:break-all">Site: <a href="${esc(o.site)}" target="_blank" rel="noopener">${esc(o.site)}</a></p>` : ""}
      ${o.email ? `<p class="muted" style="margin:0 0 12px;font-size:0.86rem">E-mail: <a href="mailto:${esc(o.email)}">${esc(o.email)}</a></p>` : ""}
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        ${o.site ? `<a class="botao" href="${esc(o.site)}" target="_blank" rel="noopener">Visitar site oficial ↗</a>` : ""}
        ${o.email ? `<a class="botao botao-linha" href="mailto:${esc(o.email)}">Entrar em contato</a>` : ""}
        <button type="button" class="botao botao-linha" id="org-modal-fechar-rodape">Fechar</button>
      </div>
    </div>
  `;

  modal.classList.remove("oculto");
  const btnRodape = document.getElementById("org-modal-fechar-rodape");
  if (btnRodape) btnRodape.addEventListener("click", fecharModalOrganizacao);
}

function fecharModalOrganizacao() {
  document.getElementById("janela-organizacao").classList.add("oculto");
}

document.getElementById("org-modal-fechar").addEventListener("click", fecharModalOrganizacao);
document.getElementById("janela-organizacao").addEventListener("click", e => {
  if (e.target.id === "janela-organizacao") fecharModalOrganizacao();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") fecharModalOrganizacao();
});

function atualizar() {
  const podeVer = API.podeVerOportunidadesOrganizacoes();
  const termo = normalizar(fBusca?.value || "");
  const escopoNorm = normalizar(fEscopo?.value || "");
  const tipoF = resolverOrgSlug(fTipo?.value, TAXONOMIAS.tiposOrganizacao);
  const ufRes = resolverOrgSlug(fUf?.value, TAXONOMIAS.estadosLista);
  const ufNorm = normalizar(fUf?.value || "");
  const paisNorm = normalizar(fPais?.value || "");
  const estNorm = normalizar(fEstagio?.value || "");

  const ativos = [fBusca?.value, fEscopo?.value, fTipo?.value, fUf?.value, fPais?.value, fEstagio?.value].filter(v => (v || "").trim()).length;
  const qtdEl = document.getElementById("g-qtd-filtros");
  if (qtdEl) qtdEl.textContent = ativos;

  const lista = API.listarOrganizacoes(tipoF)
    .filter(o => !termo || normalizar(`${o.nome} ${o.gestor || ""} ${o.cnpjFundo || ""} ${o.descricao} ${o.cidade}`).includes(termo))
    .filter(o => {
      if (!escopoNorm) return true;
      const ehBr = (o.pais || "Brasil") === "Brasil";
      if (escopoNorm.includes("internacional") || escopoNorm.includes("global")) return !ehBr;
      if (escopoNorm.includes("nacional") || escopoNorm === "brasil") return ehBr;
      return true;
    })
    .filter(o => {
      if (!ufNorm) return true;
      const sigla = TAXONOMIAS.ufs[ufRes.toUpperCase()] ? ufRes.toUpperCase() : (fUf.value || "").trim().toUpperCase();
      return (o.pais || "Brasil") === "Brasil" && (o.uf || "").toUpperCase() === sigla;
    })
    .filter(o => !paisNorm || normalizar(o.pais || "Brasil").includes(paisNorm))
    .filter(o => !estNorm || (o.estagiosFoco || []).some(e => normalizar(e).includes(estNorm)));

  const porPagina = Number(selectOrgPorPagina?.value) || 12;
  const totalPaginas = Math.max(1, Math.ceil(lista.length / porPagina));
  paginaOrgAtual = Math.min(Math.max(1, paginaOrgAtual), totalPaginas);
  const inicio = (paginaOrgAtual - 1) * porPagina;
  const fim = Math.min(inicio + porPagina, lista.length);
  const exibidas = lista.slice(inicio, fim);

  document.getElementById("g-contador").textContent = `${lista.length.toLocaleString("pt-BR")} organizaç${lista.length === 1 ? "ão mapeada" : "ões mapeadas"}`;
  const faixaEl = document.getElementById("g-faixa-exibicao");
  if (faixaEl) {
    faixaEl.textContent = lista.length
      ? `Exibindo ${inicio + 1}-${fim} de ${lista.length.toLocaleString("pt-BR")} (Página ${paginaOrgAtual} de ${totalPaginas})`
      : "";
  }
  document.getElementById("g-lista").innerHTML = exibidas.length ? exibidas.map((o, idx) => `
    <article class="card-quadrado card-clicavel revelar-scroll ${podeVer ? "" : "card-restrito-basico"}" style="--atraso-anim:${(idx % 4) * 110}ms" data-org-id="${o.id}" tabindex="0" role="button" aria-label="Ver detalhes de ${esc(o.nome)}">
      <div class="card-quadrado-interno ${podeVer ? "" : "conteudo-borrado-basico"}">
        <div class="card-quadrado-topo">
          ${avatar(o.nome)}
          <span class="tag">${esc(nomeDe("tiposOrganizacao", o.tipo))}</span>
        </div>
        <div class="card-quadrado-corpo">
          <h3>${esc(o.nome)}</h3>
          <p class="card-quadrado-local">${esc(o.cidade)} · ${esc(o.uf)}</p>
          <p class="card-quadrado-desc">${esc(o.descricao)}</p>
        </div>
        <div class="card-quadrado-rodape">
          ${(o.setoresFoco && o.setoresFoco.length)
      ? o.setoresFoco.slice(0, 3).map(s => `<span class="tag tag-suave">${esc(nomeDe("setores", s))}</span>`).join("")
      : `<span class="tag tag-suave">Multissetorial</span>`}
        </div>
      </div>
      ${podeVer ? "" : `<div class="aviso-vidro-premium"><span>🔒 Faça login (Plano Básico+) para visualizar</span></div>`}
    </article>`).join("") : '<p class="vazio">Nenhuma organização encontrada com esses filtros.</p>';

  const pagEl = document.getElementById("g-paginacao");
  if (pagEl) {
    pagEl.innerHTML = lista.length > porPagina ? `
      <span class="muted texto-paginacao-padrao">
        Exibindo ${inicio + 1}-${fim} de ${lista.length.toLocaleString("pt-BR")} instituições (Página ${paginaOrgAtual} de ${totalPaginas})
      </span>
      <div class="paginacao-botoes">
        <button type="button" class="botao botao-pequeno botao-linha botao-pag-icone" data-org-pagina="${paginaOrgAtual - 1}" ${paginaOrgAtual <= 1 ? "disabled" : ""} title="Página anterior" aria-label="Página anterior">←</button>
        ${gerarBotoesPaginacaoOrg(paginaOrgAtual, totalPaginas)}
        <button type="button" class="botao botao-pequeno botao-linha botao-pag-icone" data-org-pagina="${paginaOrgAtual + 1}" ${paginaOrgAtual >= totalPaginas ? "disabled" : ""} title="Próxima página" aria-label="Próxima página">→</button>
      </div>
    ` : "";
  }

  ativarAnimacaoScroll(document.getElementById("g-lista"));
}

document.getElementById("g-lista").addEventListener("click", e => {
  const card = e.target.closest("[data-org-id]");
  if (!card) return;
  if (!API.podeVerOportunidadesOrganizacoes()) { location.href = "login.html?voltar=organizacoes.html"; return; }
  abrirDetalhesOrganizacao(card.dataset.orgId);
});

document.getElementById("g-lista").addEventListener("keydown", e => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const card = e.target.closest("[data-org-id]");
  if (!card) return;
  e.preventDefault();
  if (!API.podeVerOportunidadesOrganizacoes()) { location.href = "login.html?voltar=organizacoes.html"; return; }
  abrirDetalhesOrganizacao(card.dataset.orgId);
});

[fBusca, fEscopo, fTipo, fUf, fPais, fEstagio].forEach(f => {
  if (f) f.addEventListener("input", () => { paginaOrgAtual = 1; atualizar(); });
});

if (selectOrgPorPagina) {
  selectOrgPorPagina.addEventListener("change", () => { paginaOrgAtual = 1; atualizar(); });
}

const pagOrgEl = document.getElementById("g-paginacao");
if (pagOrgEl) {
  pagOrgEl.addEventListener("click", e => {
    const btn = e.target.closest("button[data-org-pagina]");
    if (!btn || btn.disabled) return;
    paginaOrgAtual = Number(btn.dataset.orgPagina);
    atualizar();
    document.getElementById("g-contador")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

inicializarAlternarFiltros("g-alternar-filtros");

const btnLimparOrg = document.getElementById("g-limpar");
if (btnLimparOrg) {
  btnLimparOrg.addEventListener("click", () => {
    [fBusca, fEscopo, fTipo, fUf, fPais, fEstagio].forEach(f => { if (f) f.value = ""; });
    paginaOrgAtual = 1;
    atualizar();
  });
}

document.getElementById("form-org").addEventListener("submit", e => {
  e.preventDefault();
  const valor = id => document.getElementById(id).value.trim();
  API.cadastrarOrganizacao({
    nome: valor("n-nome"),
    tipo: valor("n-tipo"),
    cidade: valor("n-cidade"),
    uf: valor("n-uf"),
    ticketOuApoio: valor("n-ticket"),
    email: valor("n-email"),
    descricao: valor("n-desc"),
    sobre: valor("n-desc"),
    site: valor("n-site")
  });
  e.target.reset();
  document.getElementById("n-ok").classList.remove("oculto");
  atualizar();
});

atualizar();
