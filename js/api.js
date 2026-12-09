// =============================================================
// CAMADA DE DADOS (OTIMIZADA PARA 4.500+ STARTUPS REAIS)
// Todas as páginas pegam e salvam dados por estas funções.
// =============================================================

const Armazem = {
  ler(chave, padrao) {
    try { const v = localStorage.getItem(chave); return v ? JSON.parse(v) : padrao; }
    catch (e) { return padrao; }
  },
  salvar(chave, valor) {
    try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* sem armazenamento */ }
  },
  apagar(chave) {
    try { localStorage.removeItem(chave); } catch (e) { /* sem armazenamento */ }
  }
};

function calcularNivel(s) {
  const essenciais = s.nome && s.descricao && s.setor && s.cidade && s.uf;
  if (!essenciais) return null;
  const completo = s.setor !== "nao-informado"
    && s.estagio && s.estagio !== "nao-informado"
    && s.modelo && s.modelo !== "nao-informado"
    && s.publico && s.site && s.email;
  if (!completo) return "essencial";
  const ts = s._ts || new Date(s.atualizadoEm).getTime();
  const dias = (Date.now() - ts) / 86400000;
  const limiteDias = CONFIG.diasParaVerificado || CONFIG.diasParaOuro || 90;
  return dias <= limiteDias ? "verificado" : "qualificado";
}

const CAMPOS_PERFIL = [
  "nome", "cnpj", "descricao", "setor", "cidade", "uf", "estagio", "modelo", "publico",
  "site", "email", "anoFundacao", "tamanhoTime", "investimento", "tecnologias"
];
function percentualPerfil(s) {
  const preenchidos = CAMPOS_PERFIL.filter(c => Array.isArray(s[c]) ? s[c].length : s[c]).length;
  return Math.round((preenchidos / CAMPOS_PERFIL.length) * 100);
}

function normalizar(texto) {
  return (texto || "").toString().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function apenasDigitos(texto) {
  return (texto || "").toString().replace(/\D+/g, "");
}

// Resolve valor digitado ou selecionado em filtro (aceita slug, nome completo ou trecho)
function resolverFiltroTaxonomia(valor, lista) {
  if (!valor) return "";
  const v = normalizar(valor.trim());
  if (!v) return "";
  const exato = (lista || []).find(i =>
    typeof i === "string"
      ? normalizar(i) === v
      : (normalizar(i.slug) === v || normalizar(i.nome) === v)
  );
  if (exato) return typeof exato === "string" ? exato : exato.slug;
  return v; // retorna texto normalizado para busca parcial
}

function combinaFiltro(valorStartup, filtroResolvido, listaTaxonomia) {
  if (!filtroResolvido) return true;
  if (!valorStartup) return false;
  if (valorStartup === filtroResolvido) return true;
  if (normalizar(valorStartup) === filtroResolvido) return true;
  if (listaTaxonomia) {
    const rotulo = normalizar(nomeDe(listaTaxonomia, valorStartup));
    return rotulo.includes(filtroResolvido);
  }
  return normalizar(valorStartup).includes(filtroResolvido);
}

function indexarStartup(s) {
  if (!s._indexada) {
    s._ts = new Date(s.atualizadoEm).getTime() || 0;
    s._tsCriado = new Date(s.criadoEm).getTime() || 0;
    s.nivel = calcularNivel(s);
    s._cnpjDigitos = apenasDigitos(s.cnpj);
    s._buscaNorm = normalizar(
      `${s.nome} ${s.razaoSocial || ""} ${s.cnpj || ""} ${s.descricao} ${s.cidade} ${s.uf} ${nomeDe("setores", s.setor)}`
    );
    s._indexada = true;
  }
  return s;
}

const BASE = gerarDadosTeste();
BASE.startups.forEach(indexarStartup);

function todasStartups() {
  const extras = Armazem.ler("rs_startups", []).map(indexarStartup);
  return extras.length ? BASE.startups.concat(extras) : BASE.startups;
}

const API = {
  listarStartups(filtros = {}) {
    const termo = normalizar(filtros.busca);
    const cnpjBusca = apenasDigitos(filtros.cnpj);
    const cnpjTexto = normalizar(filtros.cnpj);
    const regiaoF = resolverFiltroTaxonomia(filtros.regiao, TAXONOMIAS.regioes);
    const ufResolvido = resolverFiltroTaxonomia(filtros.uf, TAXONOMIAS.estadosLista);
    const ufF = ufResolvido ? ufResolvido.toUpperCase() : "";
    const setorF = resolverFiltroTaxonomia(filtros.setor, TAXONOMIAS.setores);
    const estagioF = resolverFiltroTaxonomia(filtros.estagio, TAXONOMIAS.estagios);
    const modeloF = resolverFiltroTaxonomia(filtros.modelo, TAXONOMIAS.modelos);
    const publicoF = resolverFiltroTaxonomia(filtros.publico, TAXONOMIAS.publicos);
    const tecF = resolverFiltroTaxonomia(filtros.tecnologia, TAXONOMIAS.tecnologias);
    const timeF = resolverFiltroTaxonomia(filtros.tamanhoTime, TAXONOMIAS.tamanhosTime);
    const fatF = resolverFiltroTaxonomia(filtros.faturamento, TAXONOMIAS.faixasFaturamento);
    const invF = resolverFiltroTaxonomia(filtros.investimento, TAXONOMIAS.investimentos);
    const difF = normalizar(filtros.diferencial || "");
    const nivelFiltro = filtros.nivel ? normalizarSlugNivel(filtros.nivel) : "";
    const ordemNivel = { verificado: 0, qualificado: 1, essencial: 2 };

    return todasStartups()
      .filter(s => s.status === "publicado")
      .filter(s => !termo || s._buscaNorm.includes(termo))
      .filter(s => {
        if (!filtros.cnpj) return true;
        if (cnpjBusca) return s._cnpjDigitos.includes(cnpjBusca);
        return normalizar(s.cnpj).includes(cnpjTexto);
      })
      .filter(s => {
        if (!filtros.escopo) return true;
        const esc = normalizar(filtros.escopo);
        const ehBr = (s.pais || "Brasil") === "Brasil";
        if (esc.includes("internacional") || esc.includes("global")) return !ehBr;
        if (esc.includes("nacional") || esc === "brasil") return ehBr;
        return true;
      })
      .filter(s => !filtros.pais || normalizar(s.pais || "Brasil").includes(normalizar(filtros.pais)))
      .filter(s => !regiaoF || combinaFiltro(s.regiao, regiaoF))
      .filter(s => {
        if (!ufF) return true;
        if (TAXONOMIAS.ufs[ufF]) return (s.pais || "Brasil") === "Brasil" && (s.uf || "").toUpperCase() === ufF;
        return (s.uf || "").toUpperCase().includes(ufF);
      })
      .filter(s => {
        if (!filtros.localidade) return true;
        const loc = normalizar(filtros.localidade);
        if (loc === "capital" || loc.includes("capital")) return !!s.capital;
        if (loc === "interior" || loc.includes("interior")) return !s.capital;
        return true;
      })
      .filter(s => !setorF || combinaFiltro(s.setor, setorF, "setores"))
      .filter(s => !estagioF || combinaFiltro(s.estagio, estagioF, "estagios"))
      .filter(s => !modeloF || combinaFiltro(s.modelo, modeloF, "modelos"))
      .filter(s => !publicoF || combinaFiltro(s.publico, publicoF, "publicos"))
      .filter(s => !tecF || (Array.isArray(s.tecnologias) && s.tecnologias.some(t => combinaFiltro(t, tecF, "tecnologias"))))
      .filter(s => !timeF || combinaFiltro(s.tamanhoTime, timeF, "tamanhosTime"))
      .filter(s => {
        if (!invF) return true;
        if (invF === "captou-externo" || invF.includes("captou recurso externo")) {
          return s.investimento && !["nenhum", "proprio"].includes(s.investimento);
        }
        return combinaFiltro(s.investimento, invF, "investimentos");
      })
      .filter(s => !fatF || combinaFiltro(s.faturamento, fatF, "faixasFaturamento"))
      .filter(s => !filtros.anoMin || (s.anoFundacao && Number(s.anoFundacao) >= Number(filtros.anoMin)))
      .filter(s => {
        if (!filtros.marcoLegal) return true;
        const ml = normalizar(filtros.marcoLegal);
        return (ml === "sim" || ml.includes("enquadrada")) ? !!s.marcoLegal : !s.marcoLegal;
      })
      .filter(s => {
        if (!filtros.patente) return true;
        const pt = normalizar(filtros.patente);
        return (pt === "sim" || pt.includes("com patente")) ? !!s.patente : !s.patente;
      })
      .filter(s => {
        if (!difF) return true;
        if (difF.includes("cimatec")) return !!s.cimatec;
        if (difF.includes("shark")) return !!s.sharkTank;
        return !!s.cimatec || !!s.sharkTank;
      })
      .filter(s => !nivelFiltro || normalizarSlugNivel(s.nivel) === nivelFiltro)
      .sort((a, b) => (ordemNivel[a.nivel] - ordemNivel[b.nivel]) || (b._ts - a._ts));
  },

  buscarStartup(slug) {
    const s = todasStartups().find(x => x.slug === slug);
    return s ? { ...s, nivel: s.nivel || calcularNivel(s) } : null;
  },

  indicadores() {
    const lista = this.listarStartups();
    return {
      total: lista.length,
      organizacoes: this.listarOrganizacoes().length,
      paises: new Set(lista.map(s => s.pais || "Brasil")).size,
      estados: new Set(lista.filter(s => (s.pais || "Brasil") === "Brasil" && TAXONOMIAS.ufs[s.uf]).map(s => s.uf)).size,
      setores: new Set(lista.map(s => s.setor).filter(v => v && v !== "nao-informado")).size
    };
  },

  ultimasAtualizacoes(qtd = 10) {
    return this.listarStartups()
      .slice()
      .sort((a, b) => b._ts - a._ts)
      .slice(0, qtd);
  },

  contarPor(lista, campo) {
    const contagem = {};
    lista.forEach(s => {
      const valores = Array.isArray(s[campo]) ? s[campo] : [s[campo]];
      valores.filter(Boolean).forEach(v => { contagem[v] = (contagem[v] || 0) + 1; });
    });
    return Object.entries(contagem).sort((a, b) => b[1] - a[1]);
  },

  temBackendHttp() {
    return typeof location !== "undefined" && (location.protocol.startsWith("http") || !!CONFIG.apiBaseUrl);
  },
  _apiBase() {
    return (CONFIG.apiBaseUrl || "").replace(/\/$/, "");
  },
  async sincronizarSessao() {
    if (!this.temBackendHttp()) return this.usuarioAtual();
    try {
      const r = await fetch(`${this._apiBase()}/api/auth/me`, { credentials: "include" });
      if (!r.ok) return this.usuarioAtual();
      const d = await r.json();
      if (d.usuario) Armazem.salvar("rs_sessao", d.usuario);
      else Armazem.apagar("rs_sessao");
      return d.usuario || null;
    } catch {
      return this.usuarioAtual();
    }
  },
  async enviarCadastro(dados) {
    if (this.temBackendHttp()) {
      try {
        const cidade = (typeof CIDADES !== "undefined" ? CIDADES : []).find(c => normalizar(c.nome) === normalizar(dados.cidade) && c.uf === dados.uf);
        const payload = {
          ...dados,
          regiao: TAXONOMIAS.ufs[dados.uf],
          lat: cidade?.lat,
          lng: cidade?.lng,
          capital: !!cidade?.capital
        };
        const r = await fetch(`${this._apiBase()}/api/startups`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (r.ok) {
          const j = await r.json();
          if (j.startup) return j.startup;
        }
      } catch { /* fallback local abaixo */ }
    }
    const extras = Armazem.ler("rs_startups", []);
    const agora = new Date().toISOString();
    const slugBase = normalizar(dados.nome).replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "startup";
    let slug = slugBase, n = 2;
    while (todasStartups().some(s => s.slug === slug)) slug = `${slugBase}-${n++}`;
    const nova = {
      ...dados,
      id: Date.now(),
      slug,
      razaoSocial: dados.razaoSocial || `${dados.nome} Tecnologia Ltda.`,
      regiao: TAXONOMIAS.ufs[dados.uf],
      status: "pendente",
      criadoEm: agora,
      atualizadoEm: agora
    };
    const cidade = (typeof CIDADES !== "undefined" ? CIDADES : []).find(c => normalizar(c.nome) === normalizar(dados.cidade) && c.uf === dados.uf);
    if (cidade) { nova.lat = cidade.lat; nova.lng = cidade.lng; nova.capital = cidade.capital; }
    extras.push(nova);
    Armazem.salvar("rs_startups", extras);
    return nova;
  },

  async listarPendentes() {
    if (this.temBackendHttp()) {
      try {
        const r = await fetch(`${this._apiBase()}/api/startups/pendentes`, { credentials: "include" });
        if (r.ok) {
          const d = await r.json();
          return d.startups || [];
        }
      } catch { /* fallback local */ }
    }
    return Armazem.ler("rs_startups", []).filter(s => s.status === "pendente");
  },

  async moderar(id, decisao) {
    if (this.temBackendHttp()) {
      try {
        const r = await fetch(`${this._apiBase()}/api/startups/${id}/moderar`, {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decisao })
        });
        if (r.ok) return true;
      } catch { /* fallback local */ }
    }
    const extras = Armazem.ler("rs_startups", []);
    const s = extras.find(x => x.id === id);
    if (s) { s.status = decisao; s.atualizadoEm = new Date().toISOString(); }
    Armazem.salvar("rs_startups", extras);
  },

  salvarRascunho(dados) { Armazem.salvar("rs_rascunho", dados); },
  lerRascunho() { return Armazem.ler("rs_rascunho", null); },
  apagarRascunho() { Armazem.apagar("rs_rascunho"); },

  listarOrganizacoes(tipo) {
    const lista = BASE.organizacoes.concat(Armazem.ler("rs_organizacoes", []))
      .filter(o => !o.status || o.status === "publicado")
      .filter(o => !tipo || o.tipo === tipo)
      .sort((a, b) => String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR", { sensitivity: "base" }));
    return lista;
  },
  buscarOrganizacao(id) {
    return this.listarOrganizacoes().find(o => Number(o.id) === Number(id)) || null;
  },
  cadastrarOrganizacao(dados) {
    const lista = Armazem.ler("rs_organizacoes", []);
    lista.push({
      ...dados,
      id: Date.now(),
      status: "pendente",
      criadoEm: new Date().toISOString(),
      sobre: dados.sobre || dados.descricao,
      servicos: dados.servicos || ["Apoio institucional e conexão com o ecossistema"],
      setoresFoco: dados.setoresFoco || [],
      estagiosFoco: dados.estagiosFoco || []
    });
    Armazem.salvar("rs_organizacoes", lista);
  },
  listarOrganizacoesPendentes() {
    return Armazem.ler("rs_organizacoes", []).filter(o => o.status === "pendente");
  },
  moderarOrganizacao(id, decisao) {
    const lista = Armazem.ler("rs_organizacoes", []);
    const org = lista.find(o => Number(o.id) === Number(id));
    if (org) org.status = decisao;
    Armazem.salvar("rs_organizacoes", lista);
  },
  listarOportunidades(tipo, opts = {}) {
    const agora = Date.now() - 86400000;
    const lista = BASE.oportunidades.concat(Armazem.ler("rs_oportunidades", []))
      .filter(o => opts.incluirEncerradas || o.fluxoContinuo || o.situacao === "fluxo-continuo" || new Date(o.prazo).getTime() >= agora)
      .filter(o => !tipo || o.tipo === tipo)
      .sort((a, b) => String(a.titulo || "").localeCompare(String(b.titulo || ""), "pt-BR", { sensitivity: "base" }));
    return lista;
  },
  buscarOportunidade(id) {
    return this.listarOportunidades(null, { incluirEncerradas: true }).find(o => Number(o.id) === Number(id)) || null;
  },
  publicarOportunidade(dados) {
    const lista = Armazem.ler("rs_oportunidades", []);
    lista.push({
      ...dados,
      id: Date.now(),
      detalhes: dados.detalhes || dados.descricao,
      modalidade: dados.modalidade || "Inscrição online",
      requisitos: dados.requisitos || "Consultar regulamento oficial na página da instituição organizadora."
    });
    Armazem.salvar("rs_oportunidades", lista);
  },

  oportunidadesPara(startup) {
    if (!startup) return [];
    const setor = startup.setor || "";
    const uf = (startup.uf || "").toUpperCase();
    const estagio = startup.estagio || "";
    return this.listarOportunidades().filter(o => {
      const matchSetor = !o.setores || !o.setores.length || !setor || setor === "outro" || setor === "nao-informado" || o.setores.includes(setor);
      const matchUf = !o.ufs || !o.ufs.length || !uf || o.ufs.includes(uf);
      const matchEstagio = !o.estagios || !o.estagios.length || !estagio || estagio === "nao-informado" || o.estagios.includes(estagio);
      return matchSetor && matchUf && matchEstagio;
    });
  },

  explicarAfinidadeOportunidade(startup, op) {
    if (!startup || !op) return "";
    const motivos = [];
    const setorStartup = startup.setor && startup.setor !== "nao-informado" ? nomeDe("setores", startup.setor) : "";
    if (!op.setores || !op.setores.length) {
      motivos.push("Setor: chamada aberta a todos os setores produtivos (multissetorial)");
    } else if (setorStartup && op.setores.includes(startup.setor)) {
      motivos.push(`Setor: compatível com ${setorStartup}`);
    } else {
      motivos.push(`Setor: recorte amplo de setores elegíveis`);
    }

    const ehIntl = /internacional|global|estados unidos|eua|europa|asia|chile|singapura|coreia/i.test(`${op.modalidade || ""} ${op.local || ""}`);
    if (op.ufs && op.ufs.length) {
      motivos.push(`Localização: elegível no estado ${startup.uf || op.ufs.join(", ")}`);
    } else if (ehIntl) {
      motivos.push("Localização: chamada de abrangência internacional");
    } else {
      motivos.push("Localização: abrangência nacional (todas as UFs do Brasil)");
    }

    const estagioStartup = startup.estagio && startup.estagio !== "nao-informado" ? nomeDe("estagios", startup.estagio) : "";
    if (!op.estagios || !op.estagios.length) {
      motivos.push("Maturidade: aberta a todos os estágios de maturidade");
    } else if (estagioStartup && op.estagios.includes(startup.estagio)) {
      motivos.push(`Maturidade: atende o estágio ${estagioStartup}`);
    } else {
      motivos.push("Maturidade: compatível com o perfil da chamada");
    }
    return motivos;
  },

  fontesPorEstagio() {
    const orgs = this.listarOrganizacoes();
    const estagios = TAXONOMIAS.estagiosCapital || ["Pré-seed", "Seed", "Série A", "Série B", "Growth", "Multiestágio"];
    const aliasEstagio = {
      ideacao: "Pré-seed",
      validacao: "Pré-seed",
      mvp: "Pré-seed",
      operacao: "Seed",
      tracao: "Série A",
      escala: "Growth"
    };
    const counts = Object.fromEntries(estagios.map(e => [e, 0]));
    counts["Sem estágio informado"] = 0;
    orgs.forEach(o => {
      const lista = Array.isArray(o.estagiosFoco) && o.estagiosFoco.length ? o.estagiosFoco : [];
      if (!lista.length) {
        counts["Sem estágio informado"]++;
      } else {
        lista.forEach(raw => {
          const mapped = raw in counts ? raw : (aliasEstagio[raw] || "Sem estágio informado");
          counts[mapped]++;
        });
      }
    });
    return Object.entries(counts).map(([estagio, total]) => ({ estagio, total }));
  },

  mapaSetores(limite = 8) {
    const startups = this.listarStartups();
    const orgs = this.listarOrganizacoes();
    const mapa = new Map();
    TAXONOMIAS.setores.forEach(s => mapa.set(s.slug, { slug: s.slug, nome: s.nome, totalStartups: 0, totalFontes: 0 }));
    startups.forEach(s => {
      const item = mapa.get(s.setor);
      if (item) item.totalStartups++;
    });
    orgs.forEach(o => {
      (o.setoresFoco || []).forEach(slug => {
        const item = mapa.get(slug);
        if (item) item.totalFontes++;
      });
    });
    return [...mapa.values()]
      .filter(x => x.totalStartups > 0 || x.totalFontes > 0)
      .sort((a, b) => b.totalStartups - a.totalStartups)
      .slice(0, limite);
  },

  proximosPrazos(dias = 30) {
    const agora = Date.now();
    const limite = agora + dias * 86400000;
    return this.listarOportunidades()
      .filter(o => !o.fluxoContinuo && new Date(o.prazo).getTime() >= agora && new Date(o.prazo).getTime() <= limite)
      .sort((a, b) => new Date(a.prazo) - new Date(b.prazo));
  },

  resumoCapital() {
    const startups = this.listarStartups();
    const orgs = this.listarOrganizacoes();
    const opsTodas = this.listarOportunidades(null, { incluirEncerradas: true });
    const opsAbertas = this.listarOportunidades();
    const fipsCvm = orgs.filter(o => String(o.fonteDados || "").includes("CVM") || o.cnpjFundo).length;
    const vencem30d = this.proximosPrazos(30).length;
    return {
      startups: startups.length,
      fontes: orgs.length,
      fipsCvm,
      chamadasAbertas: opsAbertas.length,
      chamadasTotal: opsTodas.length,
      vencem30d
    };
  },

  pedirConexao(slugStartup, de, mensagem) {
    const lista = Armazem.ler("rs_conexoes", []);
    lista.push({ slugStartup, de, mensagem, em: new Date().toISOString(), status: "aguardando" });
    Armazem.salvar("rs_conexoes", lista);
  },

  usuarioAtual() {
    const u = Armazem.ler("rs_sessao", null);
    if (!u) return null;
    const todos = Armazem.ler("rs_usuarios", []);
    const registro = todos.find(x => x.email === u.email);
    return registro ? { ...u, ...registro } : u;
  },
  nivelAcesso() {
    const u = this.usuarioAtual();
    if (!u) return "convidado";
    if (["basico", "premium", "desenvolvedor"].includes(u.nivel)) return u.nivel;
    if (u.papel === "admin" || u.papel === "desenvolvedor") return "desenvolvedor";
    return u.plano === "premium" ? "premium" : "basico";
  },
  planoUsuario() {
    return this.nivelAcesso();
  },
  ehDesenvolvedor() {
    return this.nivelAcesso() === "desenvolvedor";
  },
  ehPremium() {
    const n = this.nivelAcesso();
    return n === "premium" || n === "desenvolvedor";
  },
  podeVerOportunidadesOrganizacoes() {
    const n = this.nivelAcesso();
    return n === "basico" || n === "premium" || n === "desenvolvedor";
  },
  _garantirUsuariosIniciais() {
    let lista = Armazem.ler("rs_usuarios", null);
    if (!lista) {
      lista = [
        { email: "dev@cimatec.org.br", nome: "Desenvolvedor CIMATEC", nivel: "desenvolvedor", statusConta: "ativo", termoVersao: CONFIG.versaoTermos || "2026.1", termoAceitoEm: "2026-01-10T12:00:00Z" },
        { email: "premium@empresa.com.br", nome: "Assinante Premium", nivel: "premium", statusConta: "ativo", termoVersao: CONFIG.versaoTermos || "2026.1", termoAceitoEm: "2026-02-15T12:00:00Z" },
        { email: "basico@startup.com.br", nome: "Usuário Básico", nivel: "basico", statusConta: "ativo", termoVersao: CONFIG.versaoTermos || "2026.1", termoAceitoEm: "2026-03-01T12:00:00Z" }
      ];
      Armazem.salvar("rs_usuarios", lista);
    }
    return lista;
  },
  async listarUsuarios() {
    if (this.temBackendHttp()) {
      try {
        const r = await fetch(`${this._apiBase()}/api/dev/usuarios`, { credentials: "include" });
        if (r.ok) {
          const d = await r.json();
          return d.usuarios || [];
        }
      } catch { /* fallback local */ }
    }
    return this._garantirUsuariosIniciais();
  },
  async alterarNivelUsuario(idOuEmail, novoNivel) {
    if (!this.ehDesenvolvedor()) return false;
    if (!["basico", "premium", "desenvolvedor"].includes(novoNivel)) return false;
    if (this.temBackendHttp() && /^[0-9a-f-]{36}$/i.test(String(idOuEmail))) {
      const r = await fetch(`${this._apiBase()}/api/dev/usuarios/${idOuEmail}/nivel`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nivel: novoNivel })
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.error || "Erro ao alterar nível no Neon.");
      }
      return true;
    }
    const lista = this._garantirUsuariosIniciais();
    const u = lista.find(x => x.email === idOuEmail || x.id === idOuEmail);
    if (!u) return false;
    u.nivel = novoNivel;
    u.atualizadoEm = new Date().toISOString();
    Armazem.salvar("rs_usuarios", lista);
    const logs = Armazem.ler("rs_audit_logs", []);
    logs.unshift({ ator: this.usuarioAtual()?.email, acao: "ALTERAR_NIVEL_USUARIO", alvo: u.email, nivel: novoNivel, em: new Date().toISOString() });
    Armazem.salvar("rs_audit_logs", logs.slice(0, 100));
    return true;
  },
  async entrar(email, dadosExtras = {}) {
    const emailNorm = (email || "").trim().toLowerCase();
    if (this.temBackendHttp() && dadosExtras.senha) {
      const resp = await fetch(`${this._apiBase()}/api/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailNorm, senha: dadosExtras.senha })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.error || "E-mail ou senha inválidos.");
      }
      if (data.usuario) {
        Armazem.salvar("rs_sessao", data.usuario);
        Armazem.apagar("rs_plano_usuario");
        return data.usuario;
      }
    }

    const lista = this._garantirUsuariosIniciais();
    let reg = lista.find(x => x.email === emailNorm);
    if (!reg) {
      let nivelInferido = "basico";
      if (emailNorm.startsWith("admin") || emailNorm.startsWith("dev@") || dadosExtras.nivel === "desenvolvedor") nivelInferido = "desenvolvedor";
      else if (emailNorm.includes("premium") || dadosExtras.nivel === "premium") nivelInferido = "premium";
      reg = {
        email: emailNorm,
        nome: dadosExtras.nome || emailNorm.split("@")[0],
        empresa: dadosExtras.empresa || "",
        nivel: nivelInferido,
        statusConta: "ativo",
        termoVersao: CONFIG.versaoTermos || "2026.1",
        termoAceitoEm: new Date().toISOString()
      };
      lista.push(reg);
      Armazem.salvar("rs_usuarios", lista);
    }
    const usuario = {
      email: reg.email,
      nome: reg.nome,
      nivel: reg.nivel,
      papel: reg.nivel === "desenvolvedor" ? "admin" : "user"
    };
    Armazem.salvar("rs_sessao", usuario);
    Armazem.apagar("rs_plano_usuario");
    return usuario;
  },
  async cadastrarUsuario({ nome, email, senha, empresa, aceitouTermos }) {
    const emailNorm = (email || "").trim().toLowerCase();
    if (!aceitouTermos) throw new Error("É necessário aceitar os Termos de Uso e a Política de Privacidade (LGPD).");
    if (this.temBackendHttp()) {
      const resp = await fetch(`${this._apiBase()}/api/auth/register`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, email: emailNorm, senha, empresa, aceitouTermos: true })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.error || "Não foi possível criar a conta no Neon Auth.");
      }
      if (data.usuario) {
        Armazem.salvar("rs_sessao", data.usuario);
        Armazem.apagar("rs_plano_usuario");
        return data.usuario;
      }
    }
    return this.entrar(emailNorm, { nome, empresa, senha, nivel: "basico" });
  },
  async esqueciSenha(email) {
    const emailNorm = (email || "").trim().toLowerCase();
    if (!emailNorm) throw new Error("Informe seu e-mail.");
    if (this.temBackendHttp()) {
      const resp = await fetch(`${this._apiBase()}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailNorm })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || "Não foi possível enviar a recuperação de senha.");
      return data;
    }
    return { ok: true, local: true };
  },
  async redefinirSenha({ token, novaSenha }) {
    if (!novaSenha || novaSenha.length < 8) throw new Error("A nova senha deve ter no mínimo 8 caracteres.");
    if (this.temBackendHttp()) {
      const resp = await fetch(`${this._apiBase()}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, novaSenha })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || "Não foi possível redefinir a senha.");
      return data;
    }
    return { ok: true, local: true };
  },
  async alterarSenha({ senhaAtual, novaSenha }) {
    const u = this.usuarioAtual();
    if (!u) throw new Error("Você precisa estar logado para alterar a senha.");
    if (!novaSenha || novaSenha.length < 8) throw new Error("A nova senha deve ter no mínimo 8 caracteres.");
    if (this.temBackendHttp()) {
      const resp = await fetch(`${this._apiBase()}/api/auth/change-password`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senhaAtual, novaSenha })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || "Não foi possível alterar a senha.");
      return data;
    }
    const lista = this._garantirUsuariosIniciais();
    const reg = lista.find(x => x.email === u.email);
    if (reg) {
      reg.atualizadoEm = new Date().toISOString();
      Armazem.salvar("rs_usuarios", lista);
    }
    return { ok: true, local: true };
  },
  async enviarContato(dados) {
    if (this.temBackendHttp()) {
      try {
        const resp = await fetch(`${this._apiBase()}/api/contato`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(dados)
        });
        if (resp.ok) return await resp.json();
      } catch { /* fallback local abaixo */ }
    }
    const lista = Armazem.ler("rs_contatos", []);
    lista.push({ ...dados, em: new Date().toISOString() });
    Armazem.salvar("rs_contatos", lista);
    return { ok: true, local: true };
  },
  async sair() {
    if (this.temBackendHttp()) {
      try { await fetch(`${this._apiBase()}/api/auth/logout`, { method: "POST", credentials: "include" }); } catch { /* ignore */ }
    }
    Armazem.apagar("rs_sessao");
    Armazem.apagar("rs_plano_usuario");
  }
};
