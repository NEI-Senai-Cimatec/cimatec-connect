# Radar de Startups, NEI · SENAI CIMATEC

Base aberta de inteligência competitiva, mapeamento e conexão do ecossistema de startups, desenvolvida sob a identidade editorial do **Núcleo de Economia Industrial (NEI), SENAI CIMATEC**.

## Como abrir

Dê dois cliques em `index.html`. Funciona direto no navegador, sem instalar nada.
As bibliotecas do mapa (Leaflet) e dos gráficos (Chart.js) já vêm na pasta `vendor/`.

Para testar a moderação: entre em `login.html` com um e-mail que comece com `admin` (ex.: `admin@teste.com`).

## Páginas

| Arquivo | O que faz |
| --- | --- |
| `index.html` | Início: faixa de indicadores, movimentações recentes, startups com Destaque Verificado, tabela de planos de qualificação e frentes de atuação |
| `explorar.html` | Diretório georreferenciado: 15 filtros laterais à esquerda (incluindo CNPJ, porte, faturamento, PI/patente, Marco Legal), mapa interativo com zoom via scroll, paginação configurável (10, 20 ou 50 por página) e buscas salvas |
| `startup.html?s=nome` | Ficha técnica da startup: dados societários (CNPJ, Razão Social), maturidade, oportunidades compatíveis, startups do mesmo setor e pedido de conexão |
| `dashboard.html` | Observatório de Inteligência Competitiva: 6 KPIs estratégicos, Matriz de Densidade Interativa (Heatmap), Pipeline de Maturidade × Captação, Comparador Lado a Lado, Diagnóstico Setorial de Fomento, Ranking de Polos e exportação CSV |
| `oportunidades.html` | Mural de oportunidades: itens clicáveis com modal de detalhes completos, requisitos, benefícios e link direto para o site oficial de inscrição |
| `organizacoes.html` | Rede de apoiadores: itens clicáveis com modal detalhando atuação institucional, programas oferecidos, tese, oportunidades vinculadas e site oficial |
| `cadastro.html` | Credenciamento em 5 etapas com salvamento de rascunho, percentual de completude e prévia do plano |
| `login.html` | Acesso do responsável / administrador |
| `moderacao.html` | Aprovação ou recusa de perfis enviados (admin) |
| `sobre.html` | Informações institucionais, termos de uso e política de privacidade |

## Regras dos planos de qualificação cadastral

- **Plano 01, Cadastro Base:** identificação empresarial, CNPJ, resumo da solução, setor principal e localização preenchidos.
- **Plano 02, Perfil Qualificado:** Cadastro Base + estágio de maturidade, modelo de negócio, público-alvo, porte, faturamento, site e e-mail de contato.
- **Plano 03, Destaque Verificado:** Perfil Qualificado + atualização confirmada nos últimos 90 dias (configurável em `js/config.js`).
