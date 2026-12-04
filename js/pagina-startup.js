// Perfil público de uma startup: startup.html?s=slug-da-startup
montarLayout("explorar");

const slug = new URLSearchParams(location.search).get("s");
const s = API.buscarStartup(slug);
const area = document.getElementById("perfil");

if (!s || s.status !== "publicado") {
  document.title = "Startup não encontrada";
  area.innerHTML = '<div class="vazio"><h2>Startup não encontrada</h2><p>O perfil não existe ou ainda está em análise.</p></div>';
} else {
  document.title = `${s.nome} · ${CONFIG.nomeSite}`;
  const dado = (rotulo, valor) => valor ? `<div><dt>${rotulo}</dt><dd>${esc(valor)}</dd></div>` : "";
  const oportunidades = API.oportunidadesPara(s).slice(0, 3);
  const parecidas = API.listarStartups({ setor: s.setor }).filter(x => x.slug !== s.slug).slice(0, 3);
  const pct = percentualPerfil(s);

  area.innerHTML = `
    <div class="perfil-topo">
      ${avatar(s.nome, "grande")}
      <div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <h1 style="margin:0">${esc(s.nome)}</h1>
          ${badgesDiferenciais(s)}
          ${seloNivel(s.nivel)}
        </div>
        <p class="muted" style="margin:4px 0;font-size:0.86rem">
          ${s.razaoSocial ? `${esc(s.razaoSocial)} · ` : ""}
          ${s.cnpj ? `CNPJ ${esc(s.cnpj)} · ` : ""}
          ${esc(s.cidade)}/${esc(s.uf)} · atualizado ${tempoAtras(s.atualizadoEm)}
        </p>
      </div>
      <div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">
        ${s.site ? `<a class="botao botao-linha" href="${esc(s.site)}" target="_blank" rel="noopener">Site oficial ↗</a>` : ""}
        <button class="botao" id="abrir-conexao">Solicitar conexão</button>
      </div>
    </div>

    <div class="perfil-grade">
      <div>
        <div class="card">
          <h2>Ficha técnica e modelo de operação</h2>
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
            ${dado("Marco Legal (LC 182/2021)", s.marcoLegal ? "Enquadrada nos critérios legais" : "Não declarado")}
            ${dado("Propriedade Intelectual", s.patente ? "Possui patente / registro no INPI" : "Não informada")}
          </dl>
          ${s.tecnologias && s.tecnologias.length ? `<h3 style="margin-top:20px">Tecnologias habilitadoras</h3>
            <div class="tags">${s.tecnologias.map(t => `<span class="tag">${esc(nomeDe("tecnologias", t))}</span>`).join("")}</div>` : ""}
        </div>

        ${parecidas.length ? `<h2 style="margin-top:32px">Startups do mesmo setor produtivo</h2>
          <div class="grade-cards-quadrados">${parecidas.map((p, idx) => cardStartup(p, idx)).join("")}</div>` : ""}
      </div>

      <aside>
        <div class="card">
          <h3>Qualificação cadastral (${pct}%)</h3>
          <div class="barra"><div style="width:${pct}%"></div></div>
          <p class="muted" style="font-size:.85rem;margin-bottom:0">É responsável por esta empresa? <a href="cadastro.html">Atualize os dados</a> para manter o plano Destaque Verificado.</p>
        </div>

        <div class="card" style="margin-top:16px">
          <h3>Oportunidades compatíveis</h3>
          ${oportunidades.length
            ? oportunidades.map(o => `<p style="margin:10px 0"><a href="oportunidades.html#op-${o.id}"><strong>${esc(o.titulo)}</strong></a><br><small class="muted">Prazo: ${formatarData(o.prazo)}</small></p>`).join("")
            : '<p class="muted">Nenhuma oportunidade aberta para este recorte no momento.</p>'}
        </div>

        ${s.email ? `<div class="card" style="margin-top:16px"><h3>Contato institucional</h3><a href="mailto:${esc(s.email)}" style="font-size:0.9rem">${esc(s.email)}</a></div>` : ""}

        <p style="margin-top:16px;font-size:0.85rem"><a class="muted" href="mailto:${esc(CONFIG.emailContato)}?subject=${encodeURIComponent("Revisão cadastral: " + s.nome)}">Solicitar retificação ou reportar inconsistência</a></p>
      </aside>
    </div>`;

  // Pedido de conexão
  ativarAnimacaoScroll(area);
  const janela = document.getElementById("janela-conexao");
  document.getElementById("abrir-conexao").addEventListener("click", () => janela.classList.remove("oculto"));
  document.getElementById("c-cancelar").addEventListener("click", () => janela.classList.add("oculto"));
  document.getElementById("form-conexao").addEventListener("submit", e => {
    e.preventDefault();
    API.pedirConexao(s.slug, document.getElementById("c-nome").value, document.getElementById("c-msg").value);
    janela.querySelector(".janela").innerHTML = '<h3>Solicitação registrada ✓</h3><p class="muted">A startup receberá sua mensagem institucional de contato.</p><button class="botao" onclick="location.reload()">Fechar</button>';
  });
}
