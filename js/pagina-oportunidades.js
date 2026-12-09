// Mural de oportunidades: filtros pesquisáveis igual ao Explorar + modal com site que divulga e URL direta
montarLayout("oportunidades");

const fBusca = document.getElementById("o-busca");
const fEscopo = document.getElementById("o-escopo");
const fTipo = document.getElementById("o-tipo");
const fSetor = document.getElementById("o-setor");
const fUf = document.getElementById("o-uf");
const fSituacao = document.getElementById("o-situacao");
const fOrdem = document.getElementById("o-ordem");

preencherDatalist("dl-o-escopo", ["Internacional", "Nacional"]);
preencherDatalist("dl-o-tipo", TAXONOMIAS.tiposOportunidade);
preencherDatalist("dl-o-setor", TAXONOMIAS.setores.filter(s => s.ativo));
preencherDatalist("dl-o-uf", TAXONOMIAS.estadosLista);
preencherDatalist("dl-o-situacao", (TAXONOMIAS.situacoesEdital || []).filter(s => s.slug !== "encerrada"));
preencherSelect(document.getElementById("p-tipo"), TAXONOMIAS.tiposOportunidade);

function resolverSlug(valor, lista) {
  const v = normalizar((valor || "").trim());
  if (!v) return "";
  const ex = (lista || []).find(i => normalizar(i.slug) === v || normalizar(i.nome) === v);
  if (ex) return ex.slug;
  const parc = (lista || []).find(i => normalizar(i.nome).includes(v));
  return parc ? parc.slug : v;
}

function diasRestantes(iso) {
  const d = Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
  return d <= 0 ? "encerra hoje" : `encerramento em ${d} dia${d === 1 ? "" : "s"}`;
}

function abrirDetalhesOportunidade(id) {
  if (!API.podeVerOportunidadesOrganizacoes()) {
    const destino = "oportunidades.html" + (id ? `#op-${id}` : "");
    location.href = "login.html?voltar=" + encodeURIComponent(destino);
    return;
  }
  const o = API.buscarOportunidade(id);
  if (!o) return;

  const modal = document.getElementById("janela-oportunidade");
  document.getElementById("op-modal-tags").innerHTML = `
    <span class="tag">${esc(nomeDe("tiposOportunidade", o.tipo))}</span>
    ${o.modalidade ? `<span class="tag tag-suave">${esc(o.modalidade)}</span>` : ""}
    <span class="tag tag-marco">${o.fluxoContinuo ? "Fluxo contínuo" : `Prazo: ${formatarData(o.prazo)} (${diasRestantes(o.prazo)})`}</span>
  `;
  document.getElementById("op-modal-titulo").textContent = o.titulo;
  document.getElementById("op-modal-org").textContent = `Instituição responsável: ${o.organizacao}`;

  const setoresTexto = (o.setores && o.setores.length)
    ? o.setores.map(s => nomeDe("setores", s)).join(", ")
    : "Aberta a todos os setores produtivos";
  const ehIntlModal = /internacional|global|estados unidos|eua|europa|asia|chile|singapura|coreia/i.test(`${o.modalidade || ""} ${o.local || ""}`);
  const ufsTexto = (o.ufs && o.ufs.length)
    ? o.ufs.join(", ")
    : (ehIntlModal ? "Internacional (sem restrição estadual no Brasil)" : "Abrangência nacional (todas as UFs)");
  const estagiosTexto = (o.estagios && o.estagios.length)
    ? o.estagios.map(e => nomeDe("estagios", e)).join(", ")
    : "Todos os estágios de maturidade";

  const urlDireta = o.link || "https://www.senaicimatec.com.br";
  const urlDivulga = o.siteDivulgacao || (() => {
    try { return new URL(urlDireta).origin + "/"; } catch { return urlDireta; }
  })();

  document.getElementById("op-modal-corpo").innerHTML = `
    <div class="janela-secao">
      <span class="janela-rotulo">Sobre o evento, curso ou chamada</span>
      <p style="margin:4px 0 10px">${esc(o.descricao)}</p>
      ${o.detalhes && o.detalhes !== o.descricao ? `<p class="muted" style="margin:0;font-size:0.93rem">${esc(o.detalhes)}</p>` : ""}
    </div>

    <div class="janela-secao">
      <dl class="dados-lista">
        <div>
          <dt>Recurso / Benefício</dt>
          <dd>${esc(o.valorOuBeneficio || "Consultar edital / página oficial")}</dd>
        </div>
        <div>
          <dt>Data limite de inscrição</dt>
          <dd>${o.fluxoContinuo ? "Fluxo contínuo (inscrições permanentes)" : `${formatarData(o.prazo)} (${diasRestantes(o.prazo)})`}</dd>
        </div>
        <div>
          <dt>Formato e Local</dt>
          <dd>${esc(o.local || o.modalidade || "Inscrição online")}</dd>
        </div>
        <div>
          <dt>Setores elegíveis</dt>
          <dd>${esc(setoresTexto)}</dd>
        </div>
        <div>
          <dt>Estágios de maturidade</dt>
          <dd>${esc(estagiosTexto)}</dd>
        </div>
        <div>
          <dt>Estados elegíveis (UF)</dt>
          <dd>${esc(ufsTexto)}</dd>
        </div>
      </dl>
    </div>

    ${o.requisitos ? `
      <div class="janela-secao">
        <span class="janela-rotulo">Requisitos e critérios de participação</span>
        <p style="margin:4px 0 0;font-size:0.92rem">${esc(o.requisitos)}</p>
      </div>` : ""}

    <div class="janela-secao" style="background:var(--nevoa);padding:14px;border:1px solid var(--cor-borda)">
      <span class="janela-rotulo">Fontes e links oficiais</span>
      <p style="margin:6px 0 4px;font-size:0.86rem;word-break:break-all">
        <strong>Site que divulga:</strong> <a href="${esc(urlDivulga)}" target="_blank" rel="noopener">${esc(urlDivulga)}</a>
      </p>
      <p style="margin:0 0 12px;font-size:0.86rem;word-break:break-all">
        <strong>Link direto da oportunidade:</strong> <a href="${esc(urlDireta)}" target="_blank" rel="noopener">${esc(urlDireta)}</a>
      </p>
      ${o.contato && o.contato.includes("@") ? `<p class="muted" style="margin:0 0 12px;font-size:0.86rem">Canal de dúvidas: <a href="mailto:${esc(o.contato)}">${esc(o.contato)}</a></p>` : ""}
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <a class="botao" href="${esc(urlDireta)}" target="_blank" rel="noopener">Ir direto para a oportunidade ↗</a>
        <a class="botao botao-linha" href="${esc(urlDivulga)}" target="_blank" rel="noopener">Abrir portal que divulga ↗</a>
        <button type="button" class="botao botao-linha" id="op-modal-fechar-rodape">Voltar ao mural</button>
      </div>
    </div>
  `;

  modal.classList.remove("oculto");
  const btnRodape = document.getElementById("op-modal-fechar-rodape");
  if (btnRodape) btnRodape.addEventListener("click", fecharModalOportunidade);
}

function fecharModalOportunidade() {
  document.getElementById("janela-oportunidade").classList.add("oculto");
}

document.getElementById("op-modal-fechar").addEventListener("click", fecharModalOportunidade);
document.getElementById("janela-oportunidade").addEventListener("click", e => {
  if (e.target.id === "janela-oportunidade") fecharModalOportunidade();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") fecharModalOportunidade();
});

function atualizar() {
  const podeVer = API.podeVerOportunidadesOrganizacoes();
  const termo = normalizar(fBusca?.value || "");
  const escopoNorm = normalizar(fEscopo?.value || "");
  const tipoF = resolverSlug(fTipo?.value, TAXONOMIAS.tiposOportunidade);
  const setorF = resolverSlug(fSetor?.value, TAXONOMIAS.setores);
  const ufVal = (fUf?.value || "").trim();
  const ufResolvida = resolverSlug(ufVal, TAXONOMIAS.estadosLista);
  const ufNorm = normalizar(ufVal);
  const sitF = resolverSlug(fSituacao?.value, TAXONOMIAS.situacoesEdital || []);

  const ativos = [fBusca?.value, fEscopo?.value, fTipo?.value, fSetor?.value, fUf?.value, fSituacao?.value].filter(v => (v || "").trim()).length;
  const qtdEl = document.getElementById("o-qtd-filtros");
  if (qtdEl) qtdEl.textContent = ativos;

  const ehInternacional = o => /internacional|global|estados unidos|eua|europa|asia|chile|singapura|coreia/i.test(`${o.modalidade || ""} ${o.local || ""}`);
  const lista = API.listarOportunidades(tipoF)
    .filter(o => !escopoNorm || (escopoNorm.includes("internacional") ? ehInternacional(o) : (escopoNorm.includes("nacional") ? !ehInternacional(o) : true)))
    .filter(o => !termo || normalizar(`${o.titulo} ${o.organizacao} ${o.descricao} ${o.tema || ""}`).includes(termo))
    .filter(o => !setorF || !o.setores || !o.setores.length || o.setores.includes(setorF))
    .filter(o => {
      if (!ufNorm) return true;
      const sigla = TAXONOMIAS.ufs[ufResolvida.toUpperCase()] ? ufResolvida.toUpperCase() : ufVal.toUpperCase();
      if (!o.ufs || !o.ufs.length) return !ehInternacional(o);
      return o.ufs.includes(sigla);
    })
    .filter(o => !sitF || o.situacao === sitF);

  const ordem = fOrdem?.value || "az";
  const tempoPrazo = o => {
    const t = Date.parse(o?.prazo || "");
    return Number.isFinite(t) ? t : null;
  };
  lista.sort((a, b) => {
    if (ordem === "za") {
      return String(b.titulo || "").localeCompare(String(a.titulo || ""), "pt-BR", { sensitivity: "base" });
    }
    if (ordem === "prazo_asc" || ordem === "prazo_desc") {
      if (!!a.fluxoContinuo !== !!b.fluxoContinuo) return a.fluxoContinuo ? 1 : -1;
      const ta = tempoPrazo(a);
      const tb = tempoPrazo(b);
      if (ta === null && tb !== null) return 1;
      if (ta !== null && tb === null) return -1;
      if (ta !== null && tb !== null && ta !== tb) {
        return ordem === "prazo_asc" ? ta - tb : tb - ta;
      }
    }
    return String(a.titulo || "").localeCompare(String(b.titulo || ""), "pt-BR", { sensitivity: "base" });
  });

  document.getElementById("o-contador").textContent = `${lista.length} oportunidade${lista.length === 1 ? "" : "s"} com inscrições abertas`;
  document.getElementById("o-lista").innerHTML = lista.length ? lista.map((o, idx) => `
    <article class="card-quadrado card-clicavel revelar-scroll ${podeVer ? "" : "card-restrito-basico"}" style="--atraso-anim:${(idx % 4) * 110}ms" id="op-${o.id}" data-op-id="${o.id}" tabindex="0" role="button" aria-label="Ver detalhes de ${esc(o.titulo)}">
      <div class="card-quadrado-interno ${podeVer ? "" : "conteudo-borrado-basico"}">
        <div class="card-quadrado-topo">
          <span class="tag">${esc(nomeDe("tiposOportunidade", o.tipo))}</span>
          <span class="tag tag-marco">${o.fluxoContinuo ? "Fluxo contínuo" : `Prazo: ${formatarData(o.prazo)}`}</span>
        </div>
        <div class="card-quadrado-corpo">
          <h3>${esc(o.titulo)}</h3>
          <p class="card-quadrado-local">${esc(o.organizacao)} · ${o.fluxoContinuo ? "Inscrições contínuas" : diasRestantes(o.prazo)}</p>
          <p class="card-quadrado-desc">${esc(o.descricao)}</p>
        </div>
        <div class="card-quadrado-rodape">
          ${o.modalidade ? `<span class="tag tag-suave">${esc(o.modalidade)}</span>` : ""}
          ${o.valorOuBeneficio ? `<span class="tag tag-suave">${esc(o.valorOuBeneficio)}</span>` : ""}
        </div>
      </div>
      ${podeVer ? "" : `<div class="aviso-vidro-premium"><span>🔒 Faça login (Plano Básico+) para visualizar</span></div>`}
    </article>`).join("") : '<p class="vazio">Nenhuma oportunidade encontrada com esses filtros.</p>';

  ativarAnimacaoScroll(document.getElementById("o-lista"));
}

document.getElementById("o-lista").addEventListener("click", e => {
  const card = e.target.closest("[data-op-id]");
  if (!card) return;
  if (!API.podeVerOportunidadesOrganizacoes()) { location.href = "login.html?voltar=oportunidades.html"; return; }
  abrirDetalhesOportunidade(card.dataset.opId);
});

document.getElementById("o-lista").addEventListener("keydown", e => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const card = e.target.closest("[data-op-id]");
  if (!card) return;
  e.preventDefault();
  if (!API.podeVerOportunidadesOrganizacoes()) { location.href = "login.html?voltar=oportunidades.html"; return; }
  abrirDetalhesOportunidade(card.dataset.opId);
});

[fBusca, fEscopo, fTipo, fSetor, fUf, fSituacao].forEach(f => {
  if (f) f.addEventListener("input", atualizar);
});
if (fOrdem) fOrdem.addEventListener("change", atualizar);

inicializarAlternarFiltros("o-alternar-filtros");

const btnLimparOp = document.getElementById("o-limpar");
if (btnLimparOp) {
  btnLimparOp.addEventListener("click", () => {
    [fBusca, fEscopo, fTipo, fSetor, fUf, fSituacao].forEach(f => { if (f) f.value = ""; });
    if (fOrdem) fOrdem.value = "az";
    atualizar();
  });
}

document.getElementById("abrir-publicar").addEventListener("click", () => {
  if (!API.usuarioAtual()) { location.href = "login.html?voltar=oportunidades.html"; return; }
  const secao = document.getElementById("publicar");
  secao.classList.remove("oculto");
  secao.scrollIntoView({ behavior: "smooth" });
});

document.getElementById("form-oportunidade").addEventListener("submit", e => {
  e.preventDefault();
  const valor = id => document.getElementById(id).value.trim();
  API.publicarOportunidade({
    titulo: valor("p-titulo"),
    tipo: valor("p-tipo"),
    organizacao: valor("p-org"),
    valorOuBeneficio: valor("p-valor"),
    modalidade: valor("p-modalidade"),
    descricao: valor("p-desc"),
    detalhes: valor("p-detalhes") || valor("p-desc"),
    link: valor("p-link"),
    prazo: new Date(valor("p-prazo") + "T23:59:00").toISOString(),
    setores: [],
    ufs: [],
    estagios: []
  });
  e.target.reset();
  document.getElementById("publicar").classList.add("oculto");
  atualizar();
});

atualizar();

if (location.hash && location.hash.startsWith("#op-")) {
  const idHash = location.hash.replace("#op-", "");
  if (API.podeVerOportunidadesOrganizacoes()) {
    abrirDetalhesOportunidade(idHash);
  } else {
    const cardAlvo = document.getElementById(`op-${idHash}`);
    if (cardAlvo) {
      cardAlvo.scrollIntoView({ behavior: "smooth", block: "center" });
      cardAlvo.focus({ preventScroll: true });
    }
  }
}
