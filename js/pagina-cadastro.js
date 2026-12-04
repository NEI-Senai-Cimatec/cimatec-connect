// Cadastro de startup em 5 etapas, com rascunho, % do perfil e prévia do nível
montarLayout("");

const NOMES_ETAPAS = [
  ["Responsável", "Quem está cadastrando"],
  ["Startup", "Dados gerais"],
  ["Marco Legal", "LC 182/2021"],
  ["Detalhes", "Produto e equipe"],
  ["Revisão", "Conferir e enviar"]
];
let etapaAtual = 1;
const form = document.getElementById("form-cadastro");
const el = id => document.getElementById(id);

const LISTA_CIDADES_BR = (typeof CIDADES !== "undefined" && Array.isArray(CIDADES) && CIDADES.length)
  ? CIDADES
  : [...new Map(
      API.listarStartups({ escopo: "Nacional" })
        .filter(s => s.cidade && s.uf)
        .map(s => [`${s.cidade}|${s.uf}`, { nome: s.cidade, uf: s.uf, lat: s.lat, lng: s.lng, capital: s.capital }])
    ).values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

// Preenche as listas
preencherSelect(el("setor"), TAXONOMIAS.setores.filter(s => s.ativo), "Escolha");
preencherSelect(el("uf"), TAXONOMIAS.estadosLista, "Escolha");
preencherSelect(el("estagio"), TAXONOMIAS.estagios, "Escolha");
preencherSelect(el("modelo"), TAXONOMIAS.modelos, "Escolha");
preencherSelect(el("publico"), TAXONOMIAS.publicos, "Escolha");
preencherSelect(el("tamanhoTime"), TAXONOMIAS.tamanhosTime, "Escolha");
preencherSelect(el("investimento"), TAXONOMIAS.investimentos, "Escolha");
el("lista-cidades").innerHTML = LISTA_CIDADES_BR.map(c => `<option value="${esc(c.nome)}">`).join("");
el("tecnologias").innerHTML = TAXONOMIAS.tecnologias.map(t =>
  `<label class="checkbox"><input type="checkbox" name="tecnologias" value="${t.slug}"> ${esc(t.nome)}</label>`).join("");

// Ao escolher uma cidade conhecida, o estado é preenchido sozinho
el("cidade").addEventListener("change", () => {
  const c = LISTA_CIDADES_BR.find(x => normalizar(x.nome) === normalizar(el("cidade").value));
  if (c) el("uf").value = c.uf;
});

// Lê todos os campos do formulário num objeto
function lerFormulario() {
  const dados = {};
  form.querySelectorAll("input, select, textarea").forEach(campo => {
    if (!campo.id || campo.name === "tecnologias") return;
    dados[campo.id] = campo.type === "checkbox" ? campo.checked : campo.value.trim();
  });
  dados.tecnologias = [...form.querySelectorAll('input[name="tecnologias"]:checked')].map(c => c.value);
  dados.anoFundacao = dados.anoFundacao ? Number(dados.anoFundacao) : "";
  dados.marcoLegal = dados.mlFaturamento && dados.mlIdade && dados.mlInovacao;
  dados.atualizadoEm = new Date().toISOString();
  return dados;
}

function preencherFormulario(dados) {
  Object.entries(dados).forEach(([id, valor]) => {
    const campo = el(id);
    if (!campo || campo.name === "tecnologias") return;
    if (campo.type === "checkbox") campo.checked = !!valor; else campo.value = valor ?? "";
  });
  (dados.tecnologias || []).forEach(t => {
    const c = form.querySelector(`input[name="tecnologias"][value="${t}"]`);
    if (c) c.checked = true;
  });
}

function atualizarResumo() {
  const dados = lerFormulario();
  const pct = percentualPerfil(dados);
  el("pct").textContent = pct + "%";
  el("barra").style.width = pct + "%";
  const nivel = calcularNivel(dados);
  el("nivel-atual").innerHTML = nivel ? seloNivel(nivel) : '<span class="muted">preencha os dados essenciais</span>';
  const faltam = [];
  if (!dados.nome || !dados.descricao || !dados.setor || !dados.cidade || !dados.uf) faltam.push("Dados essenciais (etapa 2) para receber o selo Startup Mapeada");
  ["estagio", "modelo", "publico", "site", "email"].forEach(c => { if (!dados[c]) faltam.push(`Preencha "${el(c).previousElementSibling.textContent}" para atingir o selo Startup Qualificada`); });
  el("dicas").innerHTML = faltam.slice(0, 4).map(f => `<li>${esc(f)}</li>`).join("") || "<li>Perfil completo! Mantenha atualizado a cada 90 dias para conservar o selo Startup Homologada.</li>";
  el("contador-desc").textContent = `${el("descricao").value.length}/280`;
}

function mostrarEtapa(n) {
  etapaAtual = n;
  form.querySelectorAll("fieldset").forEach(f => f.classList.toggle("oculto", Number(f.dataset.etapa) !== n));
  el("etapas").innerHTML = NOMES_ETAPAS.map(([titulo, sub], i) =>
    `<div class="etapa ${i + 1 === n ? "atual" : i + 1 < n ? "feita" : ""}"><strong>${i + 1}. ${titulo}</strong><span class="muted">${sub}</span></div>`).join("");
  el("voltar").style.visibility = n === 1 ? "hidden" : "visible";
  el("avancar").textContent = n === 5 ? "Enviar cadastro" : "Continuar →";
  el("erro-etapa").classList.add("oculto");
  if (n === 5) montarRevisao();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Confere os campos obrigatórios (*) da etapa atual
function etapaValida() {
  const fieldset = form.querySelector(`fieldset[data-etapa="${etapaAtual}"]`);
  const invalido = [...fieldset.querySelectorAll("[required]")].find(c => c.type === "checkbox" ? !c.checked : !c.checkValidity());
  if (invalido) {
    el("erro-etapa").textContent = "Confira os campos obrigatórios (*) desta etapa.";
    el("erro-etapa").classList.remove("oculto");
    invalido.focus();
    return false;
  }
  return true;
}

function montarRevisao() {
  const d = lerFormulario();
  const linha = (rotulo, valor) => `<div><dt>${rotulo}</dt><dd>${esc(valor || "-")}</dd></div>`;
  el("revisao").innerHTML = `<dl class="dados-lista">
    ${linha("Startup", d.nome)}${linha("Setor", nomeDe("setores", d.setor))}
    ${linha("Cidade", d.cidade && `${d.cidade} · ${d.uf}`)}${linha("Estágio", d.estagio && nomeDe("estagios", d.estagio))}
    ${linha("Modelo", d.modelo && nomeDe("modelos", d.modelo))}${linha("Público", d.publico && nomeDe("publicos", d.publico))}
    ${linha("Marco Legal", d.marcoLegal ? "Cumpre os critérios" : "Não declarado")}${linha("Nível previsto", nomeDe("niveis", calcularNivel(d)))}
  </dl><p style="margin-top:16px"><strong>Descrição:</strong> ${esc(d.descricao)}</p>`;
}

el("avancar").addEventListener("click", () => {
  if (!etapaValida()) return;
  API.salvarRascunho({ ...lerFormulario(), etapa: etapaAtual });
  if (etapaAtual < 5) { mostrarEtapa(etapaAtual + 1); return; }
  // Envio final: os dados do responsável não vão para o perfil público
  const d = lerFormulario();
  const perfil = {
    nome: d.nome, descricao: d.descricao, setor: d.setor, cidade: d.cidade, uf: d.uf, anoFundacao: d.anoFundacao,
    site: d.site, email: d.email, estagio: d.estagio, modelo: d.modelo, publico: d.publico, tamanhoTime: d.tamanhoTime,
    investimento: d.investimento, tecnologias: d.tecnologias, marcoLegal: d.marcoLegal, cnpj: d.cnpj,
    responsavel: { nome: d.respNome, email: d.respEmail, cargo: d.respCargo, celular: d.respCelular, linkedin: d.respLinkedin, aceiteParceiros: d.aceiteParceiros }
  };
  API.enviarCadastro(perfil);
  API.apagarRascunho();
  document.querySelector(".cadastro-grade").classList.add("oculto");
  el("etapas").classList.add("oculto");
  el("enviado").classList.remove("oculto");
});

el("voltar").addEventListener("click", () => mostrarEtapa(Math.max(1, etapaAtual - 1)));
el("salvar-rascunho").addEventListener("click", () => {
  API.salvarRascunho({ ...lerFormulario(), etapa: etapaAtual });
  el("salvar-rascunho").textContent = "Rascunho salvo ✓";
  setTimeout(() => { el("salvar-rascunho").textContent = "Salvar rascunho"; }, 2000);
});
form.addEventListener("input", atualizarResumo);
form.addEventListener("change", atualizarResumo);

// Retoma o rascunho, se houver
const rascunho = API.lerRascunho();
if (rascunho) {
  preencherFormulario(rascunho);
  form.insertAdjacentHTML("afterbegin", '<p class="aviso aviso-ok">Rascunho recuperado. Continue de onde parou.</p>');
}
mostrarEtapa(rascunho && rascunho.etapa ? rascunho.etapa : 1);
atualizarResumo();
