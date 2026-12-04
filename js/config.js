// =============================================================
// CONFIGURAÇÕES GERAIS DO SITE
// Troque o nome do projeto aqui e ele muda em todas as páginas.
// =============================================================
const CONFIG = {
  nomeSite: "CIMATEC Connect",
  subtituloInstitucional: "NEI · SENAI CIMATEC",
  slogan: "Plataforma de inteligência e conexão do ecossistema de startups",
  descricaoRodape: "Projeto piloto da plataforma de mapeamento, inteligência competitiva e conexão entre startups, investidores, indústria e instituições de fomento.",
  emailContato: "cimatec-ecoindustrial@fieb.org.br",
  emailDpo: "dpo@fieb.org.br",

  // Backend / Autenticação (Neon Auth + API ou Supabase legado)
  apiBaseUrl: "",
  neonAuthProjectId: "",
  supabaseUrl: "",
  supabaseAnonKey: "",

  // Regras dos níveis de acesso (convidado, basico, premium, desenvolvedor)
  planoPadrao: "convidado",
  versaoTermos: "2026.1",
  diasParaVerificado: 90,
  diasParaOuro: 90,
  itensPorPagina: 12          // padrão: até 12 startups por página na vitrine (seletor permite 12, 36 ou 96)
};
