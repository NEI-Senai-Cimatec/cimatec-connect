// =============================================================
// LAYOUT E FUNÇÕES DE APOIO (PADRÃO SENAI CIMATEC)
// Monta o cabeçalho e o rodapé institucional sem repetição dos
// botões da navbar, cards quadrados compactos e animação de scroll.
// =============================================================

(function carregarFontesInstitucionais() {
  if (!document.head || document.getElementById("fontes-cimatec")) return;
  const link = document.createElement("link");
  link.id = "fontes-cimatec";
  link.rel = "stylesheet";
  link.href = "https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800&family=Nunito+Sans:wght@400;600;700&family=Poppins:wght@500;600;700&display=swap";
  document.head.appendChild(link);
})();

const LOGO_CIMATEC_URL = "assets/cimatec_connect.png";
const LOGO_SELO_CIMATEC_URL = "assets/logo-cimatec.png";
const LOGO_SELO_SHARKTANK_URL = "assets/logo-shark-tank-brasil.png";

function aplicarTemaLayout() {
  document.documentElement.setAttribute("data-tema", "cimatec");
  if (document.body) document.body.setAttribute("data-tema", "cimatec");
}

function esc(texto) {
  return (texto ?? "").toString().replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function formatarData(iso) {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}

function tempoAtras(iso) {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (dias <= 0) return "hoje";
  if (dias === 1) return "ontem";
  if (dias < 30) return `há ${dias} dias`;
  const meses = Math.floor(dias / 30);
  return meses === 1 ? "há 1 mês" : `há ${meses} meses`;
}

function seloNivel(nivel) {
  if (!nivel) return "";
  const slug = typeof normalizarSlugNivel === "function" ? normalizarSlugNivel(nivel) : nivel;
  return `<span class="selo selo-${esc(slug)}">${esc(nomeDe("niveis", slug))}</span>`;
}

function avatar(nome, tamanho = "") {
  const iniciais = (nome || "?").slice(0, 2).toUpperCase();
  const cor = [...(nome || "")].reduce((t, c) => t + c.charCodeAt(0), 0) % 6;
  return `<div class="avatar avatar-cor${cor} ${tamanho}">${esc(iniciais)}</div>`;
}

function extrairDominio(site) {
  if (!site) return "";
  try {
    const url = site.startsWith("http") ? site : `https://${site}`;
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch (e) {
    return "";
  }
}

function avatarLogo(s, tamanho = "") {
  const fallback = avatar(s.nome, tamanho);
  const dominio = extrairDominio(s.site);
  const urlLogo = s.logo || (dominio ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(dominio)}&sz=128` : "");
  if (!urlLogo) return fallback;
  const classeFundo = s.logoFundoEscuro ? " avatar-logo-escuro" : "";
  return `<div class="avatar-logo-wrap ${tamanho}${classeFundo}">
    <img class="avatar-logo-img" src="${esc(urlLogo)}" alt="Logo ${esc(s.nome)}" loading="lazy" onerror="this.parentElement.outerHTML=this.dataset.fallback" data-fallback="${esc(fallback)}">
  </div>`;
}

function botaoInfoTooltip(titulo, itensOuHtml, direcao = "auto") {
  const corpo = Array.isArray(itensOuHtml)
    ? `<ul class="info-tooltip-lista">${itensOuHtml.map(t => `<li>${t}</li>`).join("")}</ul>`
    : String(itensOuHtml || "");
  return `
    <span class="info-tooltip-wrap info-tooltip-${esc(direcao)}">
      <button type="button" class="info-tooltip-btn" aria-label="${esc(titulo)}" aria-expanded="false" title="${esc(titulo)}">i</button>
      <span class="info-tooltip-box" role="tooltip">
        <strong>${esc(titulo)}</strong>
        ${corpo}
      </span>
    </span>`;
}

(function vincularTooltipsGlobais() {
  if (typeof document === "undefined" || document._infoTooltipLigado) return;
  document._infoTooltipLigado = true;
  document.addEventListener("click", e => {
    const btn = e.target.closest(".info-tooltip-btn");
    if (btn) {
      e.preventDefault();
      e.stopPropagation();
      const wrap = btn.closest(".info-tooltip-wrap");
      const aberto = wrap.classList.contains("aberto");
      document.querySelectorAll(".info-tooltip-wrap.aberto").forEach(w => {
        w.classList.remove("aberto");
        w.querySelector(".info-tooltip-btn")?.setAttribute("aria-expanded", "false");
      });
      if (!aberto) {
        wrap.classList.add("aberto");
        btn.setAttribute("aria-expanded", "true");
      }
      return;
    }
    if (!e.target.closest(".info-tooltip-box")) {
      document.querySelectorAll(".info-tooltip-wrap.aberto").forEach(w => {
        w.classList.remove("aberto");
        w.querySelector(".info-tooltip-btn")?.setAttribute("aria-expanded", "false");
      });
    }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      document.querySelectorAll(".info-tooltip-wrap.aberto").forEach(w => {
        w.classList.remove("aberto");
        w.querySelector(".info-tooltip-btn")?.setAttribute("aria-expanded", "false");
      });
    }
  });
})();

function badgesDiferenciais(s) {
  const itens = [];
  if (s.cimatec) {
    itens.push(`<span class="badge-diferencial-logo badge-cimatec-logo" title="Comunidade CIMATEC Startups" aria-label="Comunidade CIMATEC Startups"><img src="${LOGO_SELO_CIMATEC_URL}" alt="CIMATEC Startups"></span>`);
  }
  if (s.sharkTank) {
    itens.push(`<span class="badge-diferencial-logo badge-sharktank-logo" title="Participante Shark Tank Brasil" aria-label="Shark Tank Brasil"><img src="${LOGO_SELO_SHARKTANK_URL}" alt="Shark Tank Brasil"></span>`);
  }
  return itens.length ? `<div class="badges-diferenciais-icones">${itens.join("")}</div>` : "";
}

// Card de startup limpo e organizado: logo + nome + ícones CIMATEC/Shark Tank, local, descrição, tags e botão Ver Startup
function cardStartup(s, indice = 0) {
  const atraso = (indice % 4) * 90;
  const path = typeof location !== "undefined" ? location.pathname : "";
  const abreModalLocal = /(explorar|index)\.html$/i.test(path) || path === "" || /\/$/.test(path);
  const href = `explorar.html?abrir=${encodeURIComponent(s.slug)}`;
  const localTexto = `${esc(s.cidade)}, ${esc(s.uf)}${s.anoFundacao ? ` · ${esc(s.anoFundacao)}` : ""}`;
  const setorNome = s.setor === "nao-informado" ? "Setor não informado" : nomeDe("setores", s.setor);

  const conteudo = `
      <div class="card-startup-cabecalho">
        <div class="card-startup-identidade">
          ${avatarLogo(s)}
          <div class="card-startup-nome-bloco">
            <h3>${esc(s.nome)}</h3>
            <p class="card-quadrado-local">${localTexto}</p>
          </div>
        </div>
        ${badgesDiferenciais(s)}
      </div>
      <div class="card-quadrado-corpo card-startup-corpo">
        <p class="card-quadrado-desc">${esc(s.descricao)}</p>
      </div>
      <div class="card-quadrado-rodape card-startup-rodape">
        <div class="card-startup-tags">
          <span class="tag-pill">${esc(setorNome)}</span>
          ${s.estagio && s.estagio !== "nao-informado" ? `<span class="tag-pill">${esc(nomeDe("estagios", s.estagio))}</span>` : ""}
        </div>
        <span class="botao-ver-startup">Ver Startup →</span>
      </div>`;

  if (abreModalLocal) {
    return `<article class="card-quadrado card-startup card-clicavel" data-startup-slug="${esc(s.slug)}" tabindex="0" role="button" aria-label="Ver detalhes de ${esc(s.nome)}">${conteudo}</article>`;
  }
  return `<a class="card-quadrado card-startup" href="${href}" data-startup-slug="${esc(s.slug)}">${conteudo}</a>`;
}

function blocoRestritoHtml(conteudoHtml, titulo = "Disponível no Plano Premium") {
  if (typeof API !== "undefined" && API.ehPremium()) return conteudoHtml;
  return `
    <div class="bloco-restrito-basico">
      <div class="conteudo-borrado-basico" aria-hidden="true">${conteudoHtml}</div>
      <div class="aviso-vidro-premium">
        <span>🔒 ${esc(titulo)}</span>
      </div>
    </div>`;
}

function garantirModalStartup() {
  let modal = document.getElementById("janela-startup");
  if (!modal) {
    modal = document.createElement("div");
    modal.className = "janela-fundo oculto";
    modal.id = "janela-startup";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "st-modal-titulo");
    modal.innerHTML = `
      <div class="janela janela-larga">
        <div class="janela-cabecalho">
          <div style="display:flex;gap:14px;align-items:center;min-width:0">
            <div id="st-modal-logo"></div>
            <div style="min-width:0">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                <h2 id="st-modal-titulo" style="margin:0"></h2>
                <span id="st-modal-badges"></span>
              </div>
              <p class="muted" id="st-modal-sub" style="margin:4px 0 0;font-size:0.86rem"></p>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
            <span id="st-modal-acoes"></span>
            <button type="button" class="janela-fechar" id="st-modal-fechar" aria-label="Fechar janela">×</button>
          </div>
        </div>
        <div id="st-modal-corpo"></div>
      </div>`;
    document.body.appendChild(modal);
  }
  if (!modal.dataset.eventosLigados) {
    modal.dataset.eventosLigados = "1";
    const fecharBtn = document.getElementById("st-modal-fechar");
    if (fecharBtn) fecharBtn.addEventListener("click", fecharModalStartup);
    modal.addEventListener("click", e => { if (e.target === modal) fecharModalStartup(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") fecharModalStartup(); });
  }
  return modal;
}

function abrirDetalhesStartup(slug) {
  if (typeof API === "undefined") return;
  const s = API.buscarStartup(slug);
  if (!s) return;

  const modal = garantirModalStartup();
  document.getElementById("st-modal-logo").innerHTML = avatarLogo(s, "grande");
  document.getElementById("st-modal-titulo").textContent = s.nome;
  document.getElementById("st-modal-badges").innerHTML = badgesDiferenciais(s);
  document.getElementById("st-modal-sub").textContent =
    `${s.razaoSocial ? s.razaoSocial + " · " : ""}${s.cnpj ? "CNPJ " + s.cnpj + " · " : ""}${s.cidade}/${s.uf} · atualizado ${tempoAtras(s.atualizadoEm)}`;
  const acoesEl = document.getElementById("st-modal-acoes");
  if (acoesEl) {
    acoesEl.innerHTML = s.site
      ? `<a class="botao botao-linha botao-pequeno" href="${esc(s.site)}" target="_blank" rel="noopener">Visitar site ↗</a>`
      : "";
  }

  const dado = (rotulo, valor) => valor ? `<div><dt>${rotulo}</dt><dd>${esc(valor)}</dd></div>` : "";
  const oportunidades = API.oportunidadesPara(s).slice(0, 5);
  const ehPremium = API.ehPremium();
  const selosDealroom = [
    s.isBCorp ? "B Corp" : "",
    s.isUnicorn ? "Unicórnio" : "",
    s.isExit ? "Exit / M&A" : ""
  ].filter(Boolean).join(" · ");

  const fichaTecnicaConteudo = `
      <p>${esc(s.descricao)}</p>
      <dl class="dados-lista">
        ${dado("CNPJ", s.cnpj)}
        ${dado("Razão Social", s.razaoSocial)}
        ${dado("Setor produtivo", nomeDe("setores", s.setor))}
        ${dado("Estágio de maturidade", s.estagio && nomeDe("estagios", s.estagio))}
        ${dado("Modelo de negócio", s.modelo && nomeDe("modelos", s.modelo))}
        ${dado("Público-alvo", s.publico && nomeDe("publicos", s.publico))}
        ${dado("Ano de fundação", s.anoFundacao)}
        ${dado("Porte da equipe", s.tamanhoTime && nomeDe("tamanhosTime", s.tamanhoTime))}
        ${dado("Faixa de faturamento", s.faturamento && nomeDe("faixasFaturamento", s.faturamento))}
        ${dado("Captação / Investimento", s.investimento && nomeDe("investimentos", s.investimento))}
        ${dado("Status de captação", s.statusCaptacao)}
        ${dado("Total captado", s.totalCaptado)}
        ${dado("Programa de aceleração", s.programaAceleracao)}
        ${dado("Investidores", Array.isArray(s.investidores) && s.investidores.length ? s.investidores.join(", ") : "")}
        ${dado("Destaques", selosDealroom)}
        ${dado("Marco Legal (LC 182/2021)", s.marcoLegal ? "Enquadrada nos critérios legais" : "Não declarado")}
        ${dado("Propriedade Intelectual", s.patente ? "Possui patente / registro no INPI" : "Não informada")}
        ${dado("Fonte da base", s.fonteDados)}
      </dl>
      ${s.tecnologias && s.tecnologias.length ? `<h4 style="margin:16px 0 8px">Tecnologias habilitadoras</h4>
        <div class="tags">${s.tecnologias.map(t => `<span class="tag">${esc(nomeDe("tecnologias", t))}</span>`).join("")}</div>` : ""}`;

  const oportunidadesConteudo = `
      ${oportunidades.length
      ? oportunidades.map(o => {
        const motivos = typeof API.explicarAfinidadeOportunidade === "function"
          ? API.explicarAfinidadeOportunidade(s, o)
          : [];
        return `<div style="margin:10px 0">
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px">
              <a href="oportunidades.html#op-${o.id}" style="min-width:0"><strong>${esc(o.titulo)}</strong></a>
              ${motivos.length ? botaoInfoTooltip("Motivo da seleção", motivos.map(m => esc(m)), "esq") : ""}
            </div>
            <small class="muted">${esc(o.fonte || o.organizacao || "")} · ${o.fluxoContinuo ? "Fluxo contínuo" : "Prazo: " + formatarData(o.prazo)}</small>
          </div>`;
      }).join("")
      : '<p class="muted" style="margin:0">Nenhuma oportunidade aberta para este recorte no momento.</p>'}`;

  const contatoConteudo = `
      ${s.email ? `<p style="margin:0"><a href="mailto:${esc(s.email)}" style="font-size:0.9rem">${esc(s.email)}</a></p>` : '<p class="muted" style="margin:0">E-mail institucional não informado.</p>'}`;

  document.getElementById("st-modal-corpo").innerHTML = `
    <div class="perfil-grade" style="margin-top:16px">
      <div>
        <div class="card">
          <h3>Ficha técnica e modelo de operação</h3>
          ${blocoRestritoHtml(fichaTecnicaConteudo, "Disponível no Plano Premium")}
        </div>
      </div>
      <aside>
        ${!ehPremium ? `
          <div class="card" style="background:var(--nevoa);margin-bottom:16px">
            <h3 style="margin-top:0">${API.nivelAcesso() === "convidado" ? "Acesso Convidado" : "Plano Básico"}</h3>
            <p class="muted" style="font-size:0.86rem;margin-bottom:10px">${API.nivelAcesso() === "convidado"
        ? "Faça login para liberar Organizações e Oportunidades (Básico) ou assine o Plano Premium para visualizar ficha técnica e contatos completos."
        : "No Plano Básico você visualiza Organizações e Oportunidades. O Plano Premium desbloqueia ficha técnica, oportunidades compatíveis e contato institucional."
      }</p>
            <a class="botao botao-pequeno" href="${API.nivelAcesso() === "convidado" ? "login.html?voltar=" + encodeURIComponent(location.pathname.split("/").pop() || "index.html") : "sobre.html"}">${API.nivelAcesso() === "convidado" ? "Entrar ou criar conta" : "Saiba mais sobre o Premium"}</a>
          </div>` : ""}
        <div class="card" style="margin-top:16px">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">
            <h3 style="margin:0">Oportunidades compatíveis</h3>
            ${botaoInfoTooltip("Como selecionamos as oportunidades", [
        "<strong>Setor produtivo:</strong> editais cujo escopo inclui o setor da startup ou são multissetoriais.",
        "<strong>Abrangência / UF:</strong> chamadas nacionais, internacionais ou específicas do estado (UF) da empresa.",
        "<strong>Estágio de maturidade:</strong> oportunidades aderentes à fase operacional atual da startup."
      ], "esq-baixo")}
          </div>
          ${blocoRestritoHtml(oportunidadesConteudo, "Disponível no Plano Premium")}
        </div>
        <div class="card" style="margin-top:16px">
          <h3>Contato institucional</h3>
          ${blocoRestritoHtml(contatoConteudo, "Disponível no Plano Premium")}
        </div>
      </aside>
    </div>
  `;

  modal.classList.remove("oculto");
}

function fecharModalStartup() {
  const modal = document.getElementById("janela-startup");
  if (modal) modal.classList.add("oculto");
  if (typeof location !== "undefined") {
    const url = new URL(location.href);
    if (url.searchParams.has("abrir")) {
      url.searchParams.delete("abrir");
      history.replaceState(null, "", url.search ? url.pathname + url.search : url.pathname);
    }
  }
}

// Observador de rolagem configurado para disparar quando o card já subiu um pouco na tela
// (rootMargin negativo na base: -22% da altura da janela), tornando a animação bem visível.
let observadorScroll = null;
function ativarAnimacaoScroll(escopo = document) {
  const elementos = escopo.querySelectorAll(".revelar-scroll:not(.visivel)");
  if (!elementos.length) return;

  if (!("IntersectionObserver" in window)) {
    elementos.forEach(el => el.classList.add("visivel"));
    return;
  }

  if (!observadorScroll) {
    observadorScroll = new IntersectionObserver((entradas) => {
      entradas.forEach(entrada => {
        if (entrada.isIntersecting) {
          entrada.target.classList.add("visivel");
          observadorScroll.unobserve(entrada.target);
        }
      });
    }, {
      threshold: 0.02,
      rootMargin: "0px 0px 140px 0px"
    });
  }

  elementos.forEach(el => {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight + 140) {
      el.classList.add("visivel");
    } else {
      observadorScroll.observe(el);
    }
  });
}

function ordenarItensAlfabeticamente(itens) {
  return [...(itens || [])].sort((a, b) => {
    const na = typeof a === "string" ? a : (a.nome || a.titulo || a.slug || "");
    const nb = typeof b === "string" ? b : (b.nome || b.titulo || b.slug || "");
    return String(na).localeCompare(String(nb), "pt-BR", { sensitivity: "base" });
  });
}

function preencherSelect(select, itens, primeiro) {
  if (!select) return;
  const ordenados = ordenarItensAlfabeticamente(itens);
  select.innerHTML = (primeiro !== undefined ? `<option value="">${esc(primeiro)}</option>` : "") +
    ordenados.map(i => typeof i === "string"
      ? `<option value="${esc(i)}">${esc(i)}</option>`
      : `<option value="${esc(i.slug)}">${esc(i.nome)}</option>`).join("");
}

function preencherDatalist(datalistId, itens) {
  const dl = document.getElementById(datalistId);
  if (!dl) return;
  const ordenados = ordenarItensAlfabeticamente(itens);
  dl.innerHTML = ordenados.map(i => typeof i === "string"
    ? `<option value="${esc(i)}">`
    : `<option value="${esc(i.nome)}" data-slug="${esc(i.slug)}">`).join("");
}

function inicializarAlternarFiltros(btnId) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  const seletor = "details.filtro-categoria-acordeao, details.filtro-acordeao";
  const atualizarRotulo = () => {
    const todos = [...document.querySelectorAll(seletor)];
    btn.textContent = todos.some(d => !d.open) ? "Expandir" : "Recolher";
  };
  atualizarRotulo();
  btn.addEventListener("click", () => {
    const todos = [...document.querySelectorAll(seletor)];
    const abrirTodos = todos.some(d => !d.open);
    todos.forEach(d => { d.open = abrirTodos; });
    atualizarRotulo();
  });
}

function montarLayout(paginaAtiva) {
  aplicarTemaLayout();

  const usuario = API.usuarioAtual();
  const nivelAtual = API.nivelAcesso();
  document.documentElement.setAttribute("data-plano", nivelAtual);
  if (document.body) document.body.setAttribute("data-plano", nivelAtual);

  const nomesNiveis = {
    convidado: "Convidado",
    basico: "Básico",
    premium: "Premium",
    desenvolvedor: "Desenvolvedor"
  };

  const explorarAtivo = ["dashboard", "explorar", "oportunidades", "organizacoes"].includes(paginaAtiva);
  const subLinksExplorar = [
    ["dashboard.html", "Ecossistema", "dashboard"],
    ["explorar.html", "Startups", "explorar"],
    ["oportunidades.html", "Oportunidades", "oportunidades"],
    ["organizacoes.html", "Organizações", "organizacoes"]
  ];
  const iconePremiumSvg = `<svg class="icone-premium" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3 18h18v2H3v-2Zm0-2 2-9 4.5 3.5L12 5l2.5 5.5L19 7l2 9H3Z"/></svg>`;
  const cabecalho = document.createElement("header");
  cabecalho.className = "cabecalho";
  cabecalho.innerHTML = `
    <a href="#conteudo" class="pular">Pular para o conteúdo</a>

    <!-- NAVBAR PRINCIPAL PADRÃO CIMATEC CONNECT -->
    <div class="container cabecalho-linha">
      <div class="marca-bloco">
        <a class="logo-cimatec-wrap" href="index.html" aria-label="CIMATEC Connect">
          <img class="logo-cimatec-img" src="${LOGO_CIMATEC_URL}" alt="CIMATEC Connect" width="86" height="48">
        </a>
        <span class="marca-divisor" aria-hidden="true"></span>
        <a class="logo" href="index.html">
          <span class="logo-barra" aria-hidden="true"></span>
          <span class="logo-texto-bloco">
            <span class="logo-titulo">${esc(CONFIG.nomeSite)}</span>
          </span>
        </a>
      </div>
      <button class="menu-botao" aria-label="Abrir menu" aria-expanded="false">☰</button>
      <nav class="menu">
        <a href="index.html" class="${paginaAtiva === "inicio" ? "ativo" : ""}">Início</a>
        <div class="menu-dropdown">
          <button type="button" class="menu-dropdown-btn${explorarAtivo ? " ativo" : ""}" aria-expanded="false" aria-haspopup="true">
            Explorar <span class="menu-seta" aria-hidden="true">▾</span>
          </button>
          <div class="menu-dropdown-lista" role="menu">
            ${subLinksExplorar.map(([href, texto, id]) => `<a role="menuitem" href="${href}" class="${id === paginaAtiva ? "ativo" : ""}">${texto}</a>`).join("")}
          </div>
        </div>
        <a href="sobre.html" class="${paginaAtiva === "sobre" ? "ativo" : ""}">Sobre</a>
        ${API.ehDesenvolvedor() ? `<a href="moderacao.html" class="${paginaAtiva === "moderacao" ? "ativo" : ""}">Painel Dev</a>` : ""}
        ${usuario
      ? `<div class="usuario-menu">
               <button type="button" class="usuario-menu-btn" aria-expanded="false" aria-haspopup="true">
                 <span class="selo-acesso-topo selo-acesso-${esc(nivelAtual)}">${esc(nomesNiveis[nivelAtual] || nivelAtual)}</span>
                 <span class="usuario-menu-nome">${esc((usuario.nome || "").trim().split(/\s+/)[0] || usuario.nome)}</span>
                 <span class="menu-seta" aria-hidden="true">▾</span>
               </button>
               <div class="usuario-menu-lista" role="menu">
                 <div class="usuario-menu-email">${esc(usuario.email || "")}</div>
                 <a role="menuitem" href="login.html?acao=alterar-senha">Alterar senha</a>
                 <a role="menuitem" href="#" id="botao-sair" class="usuario-menu-sair">Sair</a>
               </div>
             </div>`
      : `<a href="login.html" class="botao botao-linha botao-pequeno botao-login-premium">${iconePremiumSvg}<span>Login Premium</span></a>`}
        <a href="cadastro.html" class="botao botao-pequeno botao-cta-topo">Cadastrar startup</a>
      </nav>
    </div>`;
  document.body.prepend(cabecalho);

  aplicarTemaLayout();

  const botaoMenu = cabecalho.querySelector(".menu-botao");
  botaoMenu.addEventListener("click", () => {
    const aberto = cabecalho.classList.toggle("menu-aberto");
    botaoMenu.setAttribute("aria-expanded", aberto);
  });
  const dropdown = cabecalho.querySelector(".menu-dropdown");
  const dropdownBtn = cabecalho.querySelector(".menu-dropdown-btn");
  if (dropdown && dropdownBtn) {
    dropdownBtn.addEventListener("click", e => {
      e.stopPropagation();
      const aberto = dropdown.classList.toggle("aberto");
      dropdownBtn.setAttribute("aria-expanded", aberto);
    });
    document.addEventListener("click", e => {
      if (!dropdown.contains(e.target)) {
        dropdown.classList.remove("aberto");
        dropdownBtn.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        dropdown.classList.remove("aberto");
        dropdownBtn.setAttribute("aria-expanded", "false");
      }
    });
  }
  const userMenu = cabecalho.querySelector(".usuario-menu");
  const userMenuBtn = cabecalho.querySelector(".usuario-menu-btn");
  if (userMenu && userMenuBtn) {
    userMenuBtn.addEventListener("click", e => {
      e.stopPropagation();
      const aberto = userMenu.classList.toggle("aberto");
      userMenuBtn.setAttribute("aria-expanded", aberto);
    });
    document.addEventListener("click", e => {
      if (!userMenu.contains(e.target)) {
        userMenu.classList.remove("aberto");
        userMenuBtn.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        userMenu.classList.remove("aberto");
        userMenuBtn.setAttribute("aria-expanded", "false");
      }
    });
  }
  const sair = cabecalho.querySelector("#botao-sair");
  if (sair) sair.addEventListener("click", async e => { e.preventDefault(); await API.sair(); location.href = "index.html"; });

  // Sincroniza sessão real com o servidor Neon Auth quando rodando via HTTP
  if (typeof API.sincronizarSessao === "function" && API.temBackendHttp && API.temBackendHttp()) {
    API.sincronizarSessao().then(u => {
      const novoNivel = u ? (u.nivel || "basico") : "convidado";
      if (novoNivel !== nivelAtual) location.reload();
    });
  }

  // Faixa hero interna padrão SENAI CIMATEC nas páginas internas
  const mainEl = document.getElementById("conteudo");
  if (mainEl && paginaAtiva !== "inicio") {
    const h1 = mainEl.querySelector("h1");
    if (h1 && !mainEl.querySelector(".cimatec-hero-interna")) {
      const nomesPaginas = {
        explorar: "EXPLORAR STARTUPS",
        oportunidades: "EDITAIS, CURSOS E CHAMADAS",
        organizacoes: "ECOSSISTEMA E APOIADORES",
        dashboard: "PAINEL DE INDICADORES"
      };
      const rotuloCrumb = nomesPaginas[paginaAtiva] || "PLATAFORMA";
      const bannerInterno = document.createElement("section");
      bannerInterno.className = "cimatec-hero-interna";
      bannerInterno.innerHTML = `
        <div class="container cimatec-hero-interna-inner">
          <div class="cimatec-breadcrumbs">
            <a href="index.html">INÍCIO</a> <span>/</span> <span>${esc(rotuloCrumb)}</span>
          </div>
          <div class="cimatec-hero-interna-Poligono" aria-hidden="true"></div>
        </div>
      `;
      document.body.insertBefore(bannerInterno, mainEl);
    }
  }

  // Rodapé institucional enxuto (sem repetir os botões da navbar)
  const rodape = document.createElement("footer");
  rodape.className = "rodape";
  rodape.innerHTML = `
    <div class="container rodape-grid-clean">
      <div class="rodape-col-marca">
        <a class="logo rodape-logo" href="index.html">
          <span class="logo-barra" aria-hidden="true"></span>
          <span class="logo-titulo">${esc(CONFIG.nomeSite)}</span>
        </a>
        <p class="muted rodape-desc">${esc(CONFIG.descricaoRodape)}</p>
        <ul class="rodape-redes" aria-label="Canais institucionais do SENAI CIMATEC">
          <li>
            <a href="https://senaicimatec.com.br/" target="_blank" rel="noopener" aria-label="Site oficial do SENAI CIMATEC">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="9.5"></circle>
                <line x1="2.5" y1="12" x2="21.5" y2="12"></line>
                <path d="M12 2.5a14.8 14.8 0 0 1 3.8 9.5 14.8 14.8 0 0 1-3.8 9.5 14.8 14.8 0 0 1-3.8-9.5 14.8 14.8 0 0 1 3.8-9.5z"></path>
              </svg>
            </a>
          </li>
          <li>
            <a href="https://www.facebook.com/cimatecoficial/?locale=pt_BR" target="_blank" rel="noopener" aria-label="SENAI CIMATEC no Facebook">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path fill="currentColor" d="M15.12 5.32H17V2.14A26.11 26.11 0 0 0 14.26 2C11.55 2 9.7 3.66 9.7 6.7v2.62H6.61v3.56H9.7V22h3.7v-9.12h3.06l.46-3.56h-3.52V7.05c0-1.03.28-1.73 1.72-1.73Z" />
              </svg>
            </a>
          </li>
          <li>
            <a href="https://www.instagram.com/cimatecoficial/" target="_blank" rel="noopener" aria-label="SENAI CIMATEC no Instagram">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5" fill="none" stroke="currentColor" stroke-width="1.9" />
                <circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" stroke-width="1.9" />
                <circle cx="17.3" cy="6.7" r="1.25" fill="currentColor" />
              </svg>
            </a>
          </li>
          <li>
            <a href="https://www.linkedin.com/school/senaicimatec/posts/?feedView=all" target="_blank" rel="noopener" aria-label="SENAI CIMATEC no LinkedIn">
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path fill="currentColor" d="M6.94 5a2 2 0 1 1-4.001-.001A2 2 0 0 1 6.94 5ZM7 8.48H3V21h4V8.48Zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.72-2.91l.04-1.68Z" />
              </svg>
            </a>
          </li>
        </ul>
      </div>

      <div class="rodape-col-links">
        <span class="rodape-col-titulo">Institucional</span>
        <a href="sobre.html">Sobre a iniciativa</a>
        <a href="sobre.html#glossario">Glossário de termos</a>
        <a href="sobre.html#termos">Termos de uso</a>
        <a href="sobre.html#privacidade">Privacidade e LGPD</a>
        <a href="mailto:${esc(CONFIG.emailContato)}">Contato institucional</a>
      </div>

      <div class="rodape-col-equipe">
        <span class="rodape-col-titulo">Realização &amp; Curadoria</span>
        <p class="rodape-nei-mini"><strong>SENAI CIMATEC</strong><br>Superintendência de Planejamento e Novos Negócios: André Souza Oliveira</p>
        <p class="rodape-nei-mini"><strong>Núcleo de Economia Industrial (NEI)</strong><br>Resp. técnico: Mabel Diz Marques Mota<br>Curadoria: Mabel Diz Marques Mota, Felipe Dourado Figueiroa, Yuri Conrado Dantas, Raphael de Oliveira Silva</p>
      </div>
    </div>

    <div class="rodape-nei">
      <div class="container rodape-legal">
        <p class="rodape-nei-mini">© 2026 SENAI CIMATEC. Núcleo de Economia Industrial - Transformando conhecimento econômico em vantagem competitiva.</p>
        <nav class="rodape-legais" aria-label="Informações legais">
          <a href="https://senaicimatec.com.br/seguranca-da-informacao/" target="_blank" rel="noopener">
            Política de privacidade e segurança da informação
          </a>
        </nav>
      </div>
    </div>`;
  document.body.append(rodape);

  document.title = document.title ? `${document.title} · ${CONFIG.nomeSite}` : CONFIG.nomeSite;

  setTimeout(() => ativarAnimacaoScroll(document), 40);
}
