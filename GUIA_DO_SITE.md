# Guia Completo de Funcionamento, CIMATEC Connect

O **CIMATEC Connect** é uma plataforma de inteligência competitiva, mapeamento e conexão desenvolvida pelo **Núcleo de Economia Industrial (NEI)** e pela **Superintendência de Planejamento e Novos Negócios** do **SENAI CIMATEC**. Seu objetivo é aproximar startups de base tecnológica (brasileiras e internacionais), indústrias, fundos de investimento e instituições de fomento com dados rastreáveis e oportunidades verificadas.

---

## 1. De onde vêm os dados e quais são os números atuais

A base consolidada (`js/dados-teste.js`) reúne fontes públicas oficiais, bases abertas licenciadas, APIs de portais de fomento e cadastros enviados na plataforma:

- **Startups Mapeadas (9.659 empresas em 91 países, sendo 2.024 brasileiras e 7.635 internacionais):** consolidadas pelo script `scripts/etl_bases_cimatec.mjs` a partir de InovAtiva Brasil (LAI nº 12.527/2011), MapEdTech (Licença MIT), Captable + Receita Federal / MinhaReceita (Decreto nº 8.777/2016), portfólio público do Cubo Itaú, ranking 100 Open Startups, Mapa GovTech Brasil 2024 (BrazilLAB & Oracle), curadoria CIMATEC (incluindo polos do sertão nordestino, os setores **Aeroespacial e defesa** e **Computação quântica**, além das tags verificadas de presença no **SENAI CIMATEC** e participação no **Shark Tank Brasil**), `yigitmeteozcan/startups` (Licença MIT) e `runsmlee/ai-startup-dataset` (Licença CC BY 4.0). A deduplicação ocorre em 3 níveis (CNPJ, domínio raiz e nome + localização); setor produtivo, modelo de negócio (`SaaS` vs. demais modelos) e estágio de maturidade são validados com base nas tags originais, descrições, perfis públicos e sites oficiais, marcando como **Não encontrado** (`nao-informado`) sempre que não houver comprovação em fonte confiável, além de nomes completos em português para os **91 países** e os **27 estados brasileiros (26 UFs + DF)**.
- **Fontes de Capital e Instituições (1.714 organizações):** reúne **253 FIPs** ativos na CVM (`RCVM 175`, Dados Abertos Gov.br), **1.423 fundos e investidores** nacionais e globais do **VCList Open Data** (`vclist.org/data/investors.json`), instituições âncora brasileiras e baianas (SENAI CIMATEC, Hub Salvador, Associação Comercial da Bahia / ACB, UFRB CINOVA/SEIVA, Parque Tecnológico da Bahia, UFBA, CEPEDI, Desenbahia, Sebrae Bahia, IFBA, UEFS, UESC, ANPROTEC, ABDI, Finep, BNDES, EMBRAPII, FAPESP, FAPESB), iniciativas e hubs GovTech do Mapa GovTech Brasil 2024 (`dados/Mapa_GovTech_Brasil_2024.pdf`, BrazilLAB, Fundo GovTech, Dome Ventures, GNova, (011).lab, Sandbox Regulatório de Salvador, LABahia, LabJus, LIODS TRT5, Hub Goiás, etc.) e aceleradoras internacionais (**Y Combinator**, **Techstars**, **Start-Up Chile / CORFO** e **MassChallenge**).
- **Editais, Chamadas Internacionais e Hackathons (54 oportunidades verificadas):** combina editais da **FAPESB**, programas nacionais contínuos ou abertos (**Finep**, **BNDES**, **Sebrae Catalisa**, **Programa Centelha Nacional**, **InovAtiva Brasil**, **EMBRAPII**, **FAPESP PIPE**), chamadas internacionais (**Y Combinator**, **Techstars**, **MassChallenge**, **Start-Up Chile**, **EIC / Horizon Europe**, **NSF**, **SBIR / STTR / Grants.gov** via URL direta no `Simpler.Grants.gov`, **Startup SG** de Singapura e **K-Startup** da Coreia do Sul) e **22 hackathons** (**NASA Space Apps Challenge**, **Major League Hacking** e chamadas abertas do **Devpost** filtradas para exibir apenas eventos com **premiação financeira confirmada >= US$ 250** e datas reais de encerramento). Todas as URLs são validadas por checagem HTTP ao vivo, exibindo separadamente o **site que divulga** e o **link direto da oportunidade**.
- **Exportações externas (CSV):** planilhas institucionais (CB Insights, PitchBook, Tracxn, Crunchbase) podem ser normalizadas e incorporadas pelo script `scripts/importar_csv_externo.js`.

---

## 2. Como funcionam os níveis de acesso

1. **Convidado (sem login):** acessa a página inicial, a página institucional *Sobre* (com o Guia e Glossário de Termos), os indicadores gerais (KPIs) do *Dashboard* e a vitrine resumida no *Explorar*. Fichas técnicas completas, contatos, gráficos avançados, *Organizações* e *Oportunidades* permanecem restritos.
2. **Básico (usuário cadastrado):** mantém toda a navegação inicial e libera o acesso completo às páginas **Organizações** e **Oportunidades**.
3. **Premium (assinante):** desbloqueia todo o diretório, fichas técnicas completas e oportunidades compatíveis no *Explorar*, contatos institucionais, todos os gráficos das 3 abas do *Dashboard*, tabela detalhada e exportação em **PNG**, **SVG** e **CSV**.
4. **Desenvolvedor (gestão técnica):** acesso total à plataforma e ao **Painel Dev** (`moderacao.html`) para aprovar ou recusar novas startups enviadas e gerenciar perfis de usuários.

---

## 3. Explicação página por página

### Início (`index.html`)
- **Topo (Hero):** apresenta a proposta da plataforma, atalhos para explorar o diretório ou cadastrar uma startup e **4 indicadores em tempo real**: total de startups (`9.659`), **países presentes (`91`)**, **estados brasileiros (`27`)** e **setores econômicos (`22`)**.
- **Faixa de movimentações:** ticker horizontal com destaques recentes; clicar em qualquer nome abre o perfil da startup diretamente na própria página.
- **Startups em destaque:** exibe exclusivamente startups ligadas ao **SENAI CIMATEC** e/ou participantes do **Shark Tank Brasil**.
- **Fontes de capital por estágio e próximos prazos:** exibe **3 KPIs** de inteligência de capital (`1.714` fontes de capital e instituições, `253` FIPs CVM e `54` chamadas abertas). O painel **Fontes de capital por estágio** conta com ícones informativos (`i`) explicando cada termo (*Pré-seed*, *Seed*, *Multiestágio*, *Série A*, *Série B* e *Growth*) e mostra a distribuição das instituições e fundos por fase atendida. Ao lado, o bloco **Próximos prazos e fluxos abertos** lista as chamadas próximas do vencimento com link direto.
- **Planos de acesso:** tabela comparando o Plano Básico e o Plano Premium.

### Dashboard (`dashboard.html`)
- **Filtros laterais (em ordem alfabética, com seleção ou digitação):** permitem recortar por **Abrangência (Nacional / Internacional)**, **País** (nome completo em português), **Região** (`Norte`, `Nordeste`, `Centro-Oeste`, `Sudeste`, `Sul`), **Estado (UF por extenso)**, **Setor produtivo** (`22` setores), **Estágio de maturidade**, **Modelo de negócio**, **Público-alvo** e **Presença/Programa**.
- **KPIs no topo:** sempre visíveis em qualquer plano (**Startups no recorte**, **Abrangência territorial** com municípios e estados no Brasil mais países mapeados, e **Acesso a capital externo**).
- **Três abas de gráficos (Premium / Desenvolvedor):**
  - **Startups:** inclui **Mapa georreferenciado das startups** integrado aos filtros, setores produtivos, **distribuição por Estado no Brasil (UF por extenso)**, **distribuição geográfica por País (em português por extenso)**, estágio de maturidade (com rótulos completos sem corte), fontes de financiamento, porte por tamanho de equipe, modelo de negócio (B2B, B2C, B2B2C e B2G com rótulos multilinhas legíveis e sem corte), série histórica **Empresas por ano de fundação** (rótulos verticais sem sobreposição sobre a curva) e tabela **Detalhamento das startups** com **10 empresas por página** e paginação completa (**Início**, **Voltar 1**, escolha direta da página, **Avançar 1** e **Final**).
  - **Fontes de capital:** fontes por estágio (ordenadas do maior para o menor), fontes por categoria institucional e setores com maior presença de capital.
  - **Editais:** chamadas por situação (**Aberta** vs. **Fluxo contínuo**), por fonte oficial e por tema.
- **Exportação individual:** cada gráfico traz botões **PNG**, **SVG** e **CSV** com todos os valores visíveis na imagem exportada.

### Explorar (`explorar.html`)
- **Painel de filtros + Mapa interativo global:** combina busca textual e filtros pesquisáveis em ordem alfabética (**Abrangência Nacional/Internacional**, **País**, **Região**, **Estado por extenso**, **Tipo de município**, **Setor**, **Estágio**, **Modelo**, **Faturamento**, **Captação**, **Ano**, **Marco Legal** e **PI**) com mapa georreferenciado cobrindo Brasil e exterior, além de atalho direto para o **Glossário**.
- **Modal de detalhes:** exibe a ficha técnica completa da startup (CNPJ, setor, estágio, país/UF, faturamento, status de captação, total captado, programa de aceleração, investidores, selos B Corp / Unicórnio / Exit), canais institucionais e o bloco **Oportunidades compatíveis**, que cruza setor, abrangência e estágio da empresa com os editais ativos.

### Oportunidades (`oportunidades.html`)
- **Filtros pesquisáveis em ordem alfabética (iguais ao Explorar):** busca textual, **Abrangência (Nacional / Internacional)**, **Tipo** (Edital/Subvenção, Aceleração, Desafio, Benefício, **Hackathon**), **Setor elegível**, **Estado (UF por extenso)** e **Situação** (Aberta ou Fluxo contínuo).
- **Ordenação da listagem:** seletor **Ordenar por** com as opções **Ordem alfabética (A a Z)**, **Ordem alfabética (Z a A)**, **Prazo da oportunidade (mais próximo)** e **Prazo da oportunidade (mais distante)**.
- **Cards e Modal de detalhes:** mostram claramente quando uma chamada tem **data limite fechada** (com contagem regressiva real) ou **Fluxo contínuo**, sem exibir eventos com premiação `$ 0`, e informam na ficha o **Site que divulga** junto ao **Link direto da oportunidade** (incluindo links diretos `/opportunity/<uuid>` para chamadas dos EUA no Simpler.Grants.gov).

### Organizações (`organizacoes.html`)
- Lista fundos de investimento (FIPs da CVM e VCs do VCList), aceleradoras, incubadoras, hubs, parques tecnológicos, universidades/ICTs e agências de fomento, todos em **ordem alfabética** e com **paginação configurável (12, 36 ou 96 por página)**.
- Possui o mesmo sistema de **filtros selecionáveis e pesquisáveis** das demais abas e cards objetivos sem texto institucional repetido, exibindo categoria, país/cidade/UF, estágio principal de foco e detalhes completos ao clicar no card. Ao enviar o formulário de credenciamento pelo botão **Solicitar cadastro**, a organização entra na fila de curadoria para aprovação no Painel Dev (`moderacao.html`).

### Cadastrar Startup (`cadastro.html`) e Painel Dev (`moderacao.html`)
- **Cadastrar startup:** formulário guiado em 5 etapas com **barra de progresso**, seleção funcional de estágio por botões e salvamento para envio à fila de curadoria.
- **Painel Dev:** área exclusiva do perfil Desenvolvedor para revisar cadastros pendentes de startups e organizações e gerenciar permissões de usuários (integrada ao servidor `server.mjs` e Neon Postgres quando ativo).

### Entrar (`login.html`) e Sobre (`sobre.html`)
- **Entrar:** login e criação de conta com nome, sobrenome, senha (mínimo de 8 caracteres), confirmação e aceite dos termos LGPD, com texto introdutório objetivo.
- **Sobre:** apresenta o propósito do CIMATEC Connect, as fontes e licenças dos dados, os Termos de Uso, a Política de Privacidade (LGPD / DPO) e o **Guia e Glossário de Termos do Ecossistema**, organizado em **ordem alfabética**, agrupado em **seções retráteis por página** (`Cadastrar startup`, `Dashboard`, `Explorar`, `Início`, `Oportunidades` e `Organizações`, que iniciam fechadas e expandem ao clicar ou pesquisar), explicando siglas e termos técnicos como *CVM*, *SaaS*, *Freemium*, *Série A/B*, *Growth*, *Pré-seed*, *Seed*, *Equity-free*, *FIP*, *Hackathon*, *B2B*, *Deep Tech*, entre outros.
