// Página inicial: indicadores, ticker de oportunidades, vitrine de 8 startups, capital, planos e contato
montarLayout("inicio");
document.getElementById("hero-titulo").textContent = CONFIG.slogan;

const ind = API.indicadores();
document.getElementById("indicadores").innerHTML = [
  [ind.total.toLocaleString("pt-BR"), "startups mapeadas"],
  [ind.organizacoes.toLocaleString("pt-BR"), "organizações mapeadas"],
  [ind.paises.toLocaleString("pt-BR"), ind.paises === 1 ? "país representado" : "países representados"],
  [ind.setores.toLocaleString("pt-BR"), "setores produtivos"]
].map(([numero, texto]) =>
  `<div class="indicador"><strong>${numero}</strong><span>${texto}</span></div>`
).join("");

const oportunidadesTicker = API.listarOportunidades().slice(0, 14);
const itensTicker = oportunidadesTicker.map(o =>
  `<a href="oportunidades.html#op-${o.id}">${esc(o.titulo)}</a>`
).join("");
const tickerEl = document.getElementById("ticker");
if (tickerEl) {
  tickerEl.innerHTML = itensTicker ? (itensTicker + itensTicker) : '<span class="muted">Nenhuma oportunidade aberta no momento.</span>';
}

const destaques = API.listarStartups()
  .filter(s => s.cimatec || s.sharkTank)
  .sort((a, b) => {
    const peso = x => (x.cimatec && x.sharkTank ? 4 : x.cimatec && x.logo ? 3 : x.cimatec ? 2 : 1);
    return peso(b) - peso(a);
  })
  .slice(0, 8);

const destaquesEl = document.getElementById("destaques");
destaquesEl.innerHTML = destaques.length
  ? destaques.map((s, idx) => cardStartup(s, idx)).join("")
  : '<p class="vazio">Nenhuma startup em destaque no momento.</p>';

if (destaquesEl) {
  destaquesEl.addEventListener("click", e => {
    const item = e.target.closest("[data-startup-slug]");
    if (!item) return;
    e.preventDefault();
    abrirDetalhesStartup(item.dataset.startupSlug);
  });
  destaquesEl.addEventListener("keydown", e => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const item = e.target.closest("[data-startup-slug]");
    if (!item) return;
    e.preventDefault();
    abrirDetalhesStartup(item.dataset.startupSlug);
  });
}

const cap = API.resumoCapital();
const kpisEl = document.getElementById("home-capital-kpis");
if (kpisEl) {
  kpisEl.innerHTML = [
    [cap.fontes.toLocaleString("pt-BR"), "fontes de capital e instituições"],
    [cap.fipsCvm.toLocaleString("pt-BR"), "FIPs ativos na CVM"],
    [cap.chamadasAbertas.toLocaleString("pt-BR"), `chamadas abertas (${cap.vencem30d} vencem em 30d)`]
  ].map(([num, rot]) => `<div class="kpi-humano"><strong class="kpi-humano-valor">${num}</strong><span class="kpi-humano-rotulo">${rot}</span></div>`).join("");
}

const DESCRICOES_ESTAGIO_CAPITAL = {
  "Pré-seed": "Capital inicial para validar ideia, pesquisa ou protótipo (MVP) antes das primeiras vendas estruturadas.",
  "Seed": "Investimento semente para estruturar produto, equipe e ganhar tração comercial inicial.",
  "Multiestágio": "Fundos ou instituições com mandato amplo que investem em mais de uma fase de maturidade.",
  "Série A": "Rodadas maiores para startups com modelo validado expandirem operação, vendas e equipe.",
  "Série B": "Aportes voltados à consolidação de liderança de mercado e expansão nacional ou global.",
  "Growth": "Capital de crescimento acelerado (late stage) para scale-ups em forte escala comercial.",
  "Sem estágio informado": "Instituições cujo foco de estágio não foi especificado na base de origem."
};

const estagioEl = document.getElementById("home-fontes-estagio");
if (estagioEl) {
  const totalFontes = Math.max(1, API.listarOrganizacoes().length);
  const listaEst = API.fontesPorEstagio().filter(x => x.total > 0).sort((a, b) => b.total - a.total);
  estagioEl.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
      <h3 style="margin:0">Fontes de capital por estágio</h3>
      ${botaoInfoTooltip("O que significa cada estágio", listaEst.map(x => `<strong>${esc(x.estagio)}:</strong> ${esc(DESCRICOES_ESTAGIO_CAPITAL[x.estagio] || "Fase de investimento atendida pela instituição.")}`), "dir-baixo")}
    </div>
    <p class="muted" style="font-size:0.86rem;margin-bottom:14px">Distribuição das ${totalFontes.toLocaleString("pt-BR")} instituições, fundos CVM, VCs e agências de fomento por fase atendida (não representa a quantidade de startups).</p>
    ${listaEst.map(x => `
      <div class="barra-estagio-item">
        <span>${esc(x.estagio)}</span>
        <div class="barra"><div style="width:${Math.min(100, Math.round((x.total / totalFontes) * 100))}%"></div></div>
        <strong>${x.total}</strong>
      </div>`).join("")}
  `;
}

const prazosEl = document.getElementById("home-proximos-prazos");
if (prazosEl) {
  const prazos = API.proximosPrazos(45).slice(0, 5);
  const abertas = prazos.length ? prazos : API.listarOportunidades().slice(0, 5);
  prazosEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px">
      <h3 style="margin:0">Próximos prazos e fluxos abertos</h3>
      <a href="oportunidades.html" style="font-size:0.85rem;font-weight:700">Ver todos →</a>
    </div>
    ${abertas.length ? abertas.map(o => {
    const dias = Math.max(0, Math.ceil((new Date(o.prazo).getTime() - Date.now()) / 86400000));
    return `
        <a class="prazo-item" href="oportunidades.html#op-${o.id}">
          <div>
            <strong>${esc(o.titulo)}</strong>
            <small class="muted">${esc(o.fonte || o.organizacao || "")}</small>
          </div>
          <span class="badge-prazo">${o.fluxoContinuo ? "Contínuo" : `${dias} d`}</span>
        </a>`;
  }).join("") : '<p class="muted">Nenhuma chamada com prazo próximo.</p>'}
  `;
}

document.getElementById("niveis").innerHTML = `
  <table class="tabela-planos" aria-label="Planos de acesso à plataforma">
    <thead>
      <tr>
        <th style="width:24%">Plano</th>
        <th style="width:40%">Escopo de acesso</th>
        <th style="width:36%">Recursos disponíveis</th>
      </tr>
    </thead>
    <tbody>
      ${TAXONOMIAS.niveis.map(n => `
        <tr>
          <td>
            <span class="plano-codigo">${esc(n.etapa || "")}</span>
            ${seloNivel(n.slug)}
          </td>
          <td>${esc(n.regra)}</td>
          <td class="muted">${esc(n.beneficio || "")}</td>
        </tr>`).join("")}
    </tbody>
  </table>`;

const formContato = document.getElementById("form-contato-home");
if (formContato) {
  formContato.addEventListener("submit", async e => {
    e.preventDefault();
    const btn = document.getElementById("ct-enviar");
    const fb = document.getElementById("ct-feedback");
    const orig = btn.textContent;
    fb.classList.add("oculto");
    fb.classList.remove("erro", "sucesso");
    btn.disabled = true;
    btn.textContent = "ENVIANDO...";
    try {
      const perfil = formContato.querySelector('input[name="ct-perfil"]:checked')?.value || "Startup";
      await API.enviarContato({
        nome: document.getElementById("ct-nome").value.trim(),
        empresa: document.getElementById("ct-empresa").value.trim(),
        perfil,
        email: document.getElementById("ct-email").value.trim(),
        telefone: document.getElementById("ct-telefone").value.trim(),
        mensagem: document.getElementById("ct-mensagem").value.trim()
      });
      fb.textContent = "Mensagem enviada com sucesso! Nossa equipe responderá em até cinco dias úteis.";
      fb.classList.add("sucesso");
      fb.classList.remove("oculto");
      formContato.reset();
    } catch (err) {
      fb.textContent = err.message || "Não foi possível enviar sua mensagem.";
      fb.classList.add("erro");
      fb.classList.remove("oculto");
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
    }
  });
}

ativarAnimacaoScroll(document);
