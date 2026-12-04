// =============================================================
// LISTAS FIXAS (taxonomias)
// Cada item tem: slug (código interno), nome (o que aparece na tela)
// e ativo (false = some dos filtros sem apagar do banco).
// =============================================================
const TAXONOMIAS = {
  setores: [
    { slug: "agro", nome: "Agronegócio", ativo: true },
    { slug: "educacao", nome: "Educação", ativo: true },
    { slug: "financas", nome: "Finanças e serviços financeiros", ativo: true },
    { slug: "saude", nome: "Saúde e biotecnologia", ativo: true },
    { slug: "varejo", nome: "Varejo e e-commerce", ativo: true },
    { slug: "logistica", nome: "Logística e mobilidade", ativo: true },
    { slug: "energia", nome: "Energia e transição energética", ativo: true },
    { slug: "meio-ambiente", nome: "Meio ambiente e clima", ativo: true },
    { slug: "industria", nome: "Indústria 4.0 e manufatura", ativo: true },
    { slug: "construcao", nome: "Construção e imobiliário", ativo: true },
    { slug: "governo", nome: "Governo e cidades inteligentes", ativo: true },
    { slug: "juridico", nome: "Jurídico e regulação", ativo: true },
    { slug: "rh", nome: "Gestão de pessoas e trabalho", ativo: true },
    { slug: "marketing", nome: "Marketing e vendas", ativo: true },
    { slug: "alimentacao", nome: "Alimentos e bebidas", ativo: true },
    { slug: "turismo", nome: "Turismo e economia criativa", ativo: true },
    { slug: "seguranca", nome: "Cibersegurança", ativo: true },
    { slug: "quantica", nome: "Computação e tecnologias quânticas", ativo: true },
    { slug: "aeroespacial", nome: "Aeroespacial e defesa", ativo: true },
    { slug: "impacto", nome: "Impacto socioambiental", ativo: true },
    { slug: "midia", nome: "Mídia e comunicação", ativo: true },
    { slug: "software", nome: "Software corporativo e TI", ativo: true },
    { slug: "outro", nome: "Outro", ativo: true },
    { slug: "nao-informado", nome: "Não encontrado", ativo: true }
  ],
  estagios: [
    { slug: "ideacao", nome: "Ideação", descricao: "Tese e modelagem inicial, ainda sem produto comercial" },
    { slug: "validacao", nome: "Validação (MVP)", descricao: "Testando protótipo ou MVP com os primeiros clientes" },
    { slug: "operacao", nome: "Operação", descricao: "Produto ativo no mercado e modelo comercial recorrente" },
    { slug: "tracao", nome: "Tração", descricao: "Expansão consistente de receita, base de clientes e indicadores" },
    { slug: "escala", nome: "Escala (Scale-up)", descricao: "Crescimento acelerado de receita, mercado ou equipe" },
    { slug: "nao-informado", nome: "Não encontrado", descricao: "Estágio não localizado nas fontes oficiais" }
  ],
  modelos: [
    { slug: "saas", nome: "SaaS (assinatura de software)" },
    { slug: "marketplace", nome: "Marketplace / plataforma" },
    { slug: "freemium", nome: "Freemium" },
    { slug: "assinatura", nome: "Assinatura recorrente" },
    { slug: "transacao", nome: "Taxa por transação (Take rate)" },
    { slug: "venda-direta", nome: "Venda direta / projetos" },
    { slug: "licenciamento", nome: "Licenciamento tecnológico" },
    { slug: "api", nome: "API / cobrança por uso" },
    { slug: "hardware", nome: "Hardware + software (HaaS)" },
    { slug: "dados", nome: "Inteligência e monetização de dados" },
    { slug: "outro", nome: "Outro" },
    { slug: "nao-informado", nome: "Não encontrado" }
  ],
  publicos: [
    { slug: "b2b", nome: "Empresas / Indústria (B2B)" },
    { slug: "b2c", nome: "Consumidor final (B2C)" },
    { slug: "b2b2c", nome: "Empresas e consumidor (B2B2C)" },
    { slug: "b2g", nome: "Setor público / Governo (B2G)" }
  ],
  investimentos: [
    { slug: "nenhum", nome: "Bootstrapping (sem captação externa)" },
    { slug: "proprio", nome: "Capital próprio / FFF" },
    { slug: "anjo", nome: "Investimento-anjo" },
    { slug: "aceleracao", nome: "Programa de aceleração" },
    { slug: "fomento", nome: "Subvenção / fomento público (Finep, FAPs, Sebrae…)" },
    { slug: "crowdfunding", nome: "Equity crowdfunding" },
    { slug: "seed", nome: "Fundo Pre-Seed / Seed" },
    { slug: "vc", nome: "Venture Capital (Série A+)" }
  ],
  tecnologias: [
    { slug: "ia", nome: "Inteligência artificial & ML" },
    { slug: "dados", nome: "Big Data & Analytics" },
    { slug: "iot", nome: "IoT & Sensoriamento" },
    { slug: "mobile", nome: "Aplicações Mobile" },
    { slug: "nuvem", nome: "Computação em Nuvem / SaaS" },
    { slug: "blockchain", nome: "Blockchain & Web3" },
    { slug: "robotica", nome: "Robótica & Automação" },
    { slug: "xr", nome: "Realidade Estendida (AR/VR) & Gêmeos Digitais" },
    { slug: "biotech", nome: "Biotecnologia & Novos Materiais" }
  ],
  tamanhosTime: [
    { slug: "1-5", nome: "1 a 5 pessoas", mediaEmpregos: 3 },
    { slug: "6-10", nome: "6 a 10 pessoas", mediaEmpregos: 8 },
    { slug: "11-30", nome: "11 a 30 pessoas", mediaEmpregos: 20 },
    { slug: "31-100", nome: "31 a 100 pessoas", mediaEmpregos: 55 },
    { slug: "100+", nome: "Mais de 100 pessoas", mediaEmpregos: 130 }
  ],
  faixasFaturamento: [
    { slug: "pre-receita", nome: "Pré-receita" },
    { slug: "ate-360k", nome: "Até R$ 360 mil/ano (ME)" },
    { slug: "360k-4.8m", nome: "R$ 360 mil a R$ 4,8 milhões/ano (EPP)" },
    { slug: "1m-4.8m", nome: "R$ 1 milhão a R$ 4,8 milhões/ano (EPP)" },
    { slug: "4.8m-16m", nome: "R$ 4,8 milhões a R$ 16 milhões/ano" }
  ],
  tiposOrganizacao: [
    { slug: "aceleradora", nome: "Aceleradora" },
    { slug: "incubadora", nome: "Incubadora" },
    { slug: "hub", nome: "Hub / Centro de inovação" },
    { slug: "parque", nome: "Parque tecnológico" },
    { slug: "fundo", nome: "Fundo de Venture Capital / CVC" },
    { slug: "anjos", nome: "Rede de investidores-anjo" },
    { slug: "corporacao", nome: "Empresa / Indústria parceira" },
    { slug: "universidade", nome: "Universidade / ICT" },
    { slug: "governo", nome: "Agência de fomento / Órgão público" },
    { slug: "comunidade", nome: "Associação / Comunidade" },
    { slug: "outro", nome: "Outro" }
  ],
  tiposOportunidade: [
    { slug: "edital", nome: "Edital / Subvenção econômica" },
    { slug: "aceleracao", nome: "Programa de aceleração" },
    { slug: "hackathon", nome: "Hackathon / Maratona de inovação" },
    { slug: "desafio", nome: "Desafio de inovação aberta" },
    { slug: "mentoria", nome: "Mentoria especializada" },
    { slug: "curso", nome: "Curso / Capacitação" },
    { slug: "beneficio", nome: "Crédito tecnológico / Benefício" },
    { slug: "evento", nome: "Evento / Rodada de negócios" }
  ],
  // Planos de acesso à plataforma (Básico / Premium)
  niveis: [
    {
      slug: "basico",
      etapa: "Acesso Gratuito",
      nome: "Plano Básico",
      regra: "Visualização da vitrine de startups, mapa georreferenciado, indicadores gerais (KPIs) e filtros de busca.",
      beneficio: "Informações detalhadas (ficha técnica, oportunidades compatíveis, contato institucional, gráficos avançados e mural completo) permanecem restritas."
    },
    {
      slug: "premium",
      etapa: "Acesso Completo",
      nome: "Plano Premium",
      regra: "Acesso irrestrito a toda a base de inteligência competitiva, ficha técnica completa, contatos institucionais e cruzamento de editais.",
      beneficio: "Desbloqueio total dos gráficos e tabelas analíticas do Dashboard, exportação em CSV e detalhes de oportunidades e organizações."
    }
  ],
  diferenciais: [
    { slug: "cimatec", nome: "Presente no SENAI CIMATEC" },
    { slug: "sharktank", nome: "Participante Shark Tank Brasil" }
  ],
  estagiosCapital: ["Pré-seed", "Seed", "Série A", "Série B", "Growth", "Multiestágio"],
  situacoesEdital: [
    { slug: "aberta", nome: "Aberta" },
    { slug: "fluxo-continuo", nome: "Fluxo contínuo" },
    { slug: "encerrada", nome: "Encerrada" }
  ],
  regioes: ["Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul"],
  ufs: {
    AC: "Norte", AL: "Nordeste", AP: "Norte", AM: "Norte", BA: "Nordeste", CE: "Nordeste",
    DF: "Centro-Oeste", ES: "Sudeste", GO: "Centro-Oeste", MA: "Nordeste", MT: "Centro-Oeste",
    MS: "Centro-Oeste", MG: "Sudeste", PA: "Norte", PB: "Nordeste", PR: "Sul", PE: "Nordeste",
    PI: "Nordeste", RJ: "Sudeste", RN: "Nordeste", RS: "Sul", RO: "Norte", RR: "Norte",
    SC: "Sul", SP: "Sudeste", SE: "Nordeste", TO: "Norte"
  },
  estadosLista: [
    { slug: "AC", nome: "Acre" }, { slug: "AL", nome: "Alagoas" }, { slug: "AP", nome: "Amapá" },
    { slug: "AM", nome: "Amazonas" }, { slug: "BA", nome: "Bahia" }, { slug: "CE", nome: "Ceará" },
    { slug: "DF", nome: "Distrito Federal" }, { slug: "ES", nome: "Espírito Santo" }, { slug: "GO", nome: "Goiás" },
    { slug: "MA", nome: "Maranhão" }, { slug: "MT", nome: "Mato Grosso" }, { slug: "MS", nome: "Mato Grosso do Sul" },
    { slug: "MG", nome: "Minas Gerais" }, { slug: "PA", nome: "Pará" }, { slug: "PB", nome: "Paraíba" },
    { slug: "PR", nome: "Paraná" }, { slug: "PE", nome: "Pernambuco" }, { slug: "PI", nome: "Piauí" },
    { slug: "RJ", nome: "Rio de Janeiro" }, { slug: "RN", nome: "Rio Grande do Norte" }, { slug: "RS", nome: "Rio Grande do Sul" },
    { slug: "RO", nome: "Rondônia" }, { slug: "RR", nome: "Roraima" }, { slug: "SC", nome: "Santa Catarina" },
    { slug: "SP", nome: "São Paulo" }, { slug: "SE", nome: "Sergipe" }, { slug: "TO", nome: "Tocantins" }
  ]
};

// Compatibilidade com slugs antigos
const MAPA_NIVEL_LEGADO = {
  bronze: "basico",
  prata: "basico",
  ouro: "premium",
  essencial: "basico",
  qualificado: "basico",
  verificado: "premium",
  basico: "basico",
  premium: "premium"
};

function normalizarSlugNivel(slug) {
  return MAPA_NIVEL_LEGADO[(slug || "").toLowerCase()] || slug;
}

function nomeDe(lista, slug) {
  const s = lista === "niveis" ? normalizarSlugNivel(slug) : slug;
  const item = (TAXONOMIAS[lista] || []).find(i => i.slug === s);
  return item ? item.nome : (slug || "");
}

const GLOSSARIO_TERMOS = [
  { termo: "SaaS", categoria: "Modelo de negócio", onde: "Explorar e Dashboard", significado: "Software como Serviço: programa acessado pela internet mediante assinatura mensal ou anual, sem precisar instalar localmente." },
  { termo: "Freemium", categoria: "Modelo de negócio", onde: "Explorar e Cadastrar startup", significado: "Modelo em que o produto básico é gratuito e o usuário paga apenas para liberar recursos avançados." },
  { termo: "HaaS (Hardware as a Service)", categoria: "Modelo de negócio", onde: "Explorar e Cadastrar startup", significado: "Aluguel de equipamentos físicos combinados com software e manutenção recorrente." },
  { termo: "Take rate (Taxa por transação)", categoria: "Modelo de negócio", onde: "Explorar e Cadastrar startup", significado: "Comissão percentual cobrada por um marketplace ou plataforma a cada venda realizada entre terceiros." },
  { termo: "B2B / B2C / B2B2C / B2G", categoria: "Público-alvo", onde: "Explorar e Dashboard", significado: "B2B vende para outras empresas; B2C vende para o consumidor final; B2B2C atende empresas que chegam ao cliente final; B2G vende para governos e órgãos públicos." },
  { termo: "Ideação e MVP", categoria: "Estágio", onde: "Explorar, Dashboard e Oportunidades", significado: "Ideação é a fase inicial de tese e pesquisa. MVP (Produto Mínimo Viável) é a primeira versão funcional feita para testar com clientes reais." },
  { termo: "Tração e Escala (Scale-up)", categoria: "Estágio", onde: "Explorar, Dashboard e Oportunidades", significado: "Tração indica crescimento constante de vendas e clientes; Escala (Scale-up) é quando o modelo já está validado e cresce rapidamente." },
  { termo: "Bootstrapping / FFF", categoria: "Captação", onde: "Explorar e Dashboard", significado: "Bootstrapping é crescer usando apenas a receita própria da startup, sem investidor externo. FFF refere-se a recursos iniciais de amigos, família e fundadores." },
  { termo: "Pré-seed e Seed", categoria: "Captação", onde: "Início, Dashboard e Organizações", significado: "Primeiras rodadas de investimento profissional para validar o produto (Pré-seed) ou estruturar vendas e equipe inicial (Seed)." },
  { termo: "Série A, Série B e Growth", categoria: "Captação", onde: "Início, Dashboard e Organizações", significado: "Rodadas maiores para startups que já têm mercado provado e buscam expandir operação (Série A), consolidar liderança nacional/global (Série B) ou acelerar escala (Growth)." },
  { termo: "Multiestágio", categoria: "Captação", onde: "Início e Dashboard", significado: "Fundos ou instituições com mandato amplo que investem em mais de uma fase de maturidade." },
  { termo: "CVM (Comissão de Valores Mobiliários)", categoria: "Organizações", onde: "Início, Dashboard e Organizações", significado: "É o órgão do governo federal que funciona como o fiscal dos investimentos no Brasil. Ele registra e acompanha fundos oficiais (como os FIPs sob a Resolução CVM 175) para dar segurança e transparência a quem investe." },
  { termo: "FIP e CVC", categoria: "Organizações", onde: "Organizações e Dashboard", significado: "FIP (Fundo de Investimento em Participações) é um condomínio de dinheiro regulado pela CVM que reúne recursos de investidores para comprar participação (quotas/ações) em empresas inovadoras e startups. CVC é o braço de investimento criado por uma grande corporação." },
  { termo: "Subvenção econômica e Equity-free", categoria: "Oportunidades", onde: "Oportunidades", significado: "Subvenção é recurso público não reembolsável para pesquisa e inovação. Equity-free significa apoio ou premiação sem exigir participação societária na startup." },
  { termo: "Fluxo contínuo", categoria: "Oportunidades", onde: "Oportunidades e Início", significado: "Editais ou linhas de fomento que ficam abertos o ano inteiro para envio de propostas, sem depender de uma única janela curta." },
  { termo: "Deep Tech, ICT e Spin-off", categoria: "Ecossistema", onde: "Explorar, Oportunidades e Organizações", significado: "Deep Tech são startups baseadas em ciência e engenharia avançada. ICT é Instituição Científica, Tecnológica e de Inovação (universidades e institutos). Spin-off é uma empresa nascida a partir de pesquisa acadêmica ou de outra empresa." },
  { termo: "Exit / M&A e Unicórnio", categoria: "Mercado", onde: "Explorar", significado: "Exit / M&A indica que a startup foi vendida, fundida ou abriu capital em bolsa. Unicórnio é a startup privada avaliada em mais de US$ 1 bilhão." },
  { termo: "B Corp", categoria: "Mercado", onde: "Explorar", significado: "Certificação internacional concedida a empresas que cumprem altos padrões de impacto social e ambiental." },
  { termo: "Marco Legal (LC 182/2021)", categoria: "Legislação", onde: "Explorar e Cadastrar startup", significado: "Lei Complementar nº 182/2021, que define critérios jurídicos, incentivos de investimento e ambiente regulatório experimental (sandbox) para startups no Brasil." },
  { termo: "Hackathon", categoria: "Oportunidades", onde: "Oportunidades", significado: "Maratona intensiva de inovação e programação em que equipes criam protótipos para resolver desafios reais em poucos dias, com mentorias e prêmios." }
];
