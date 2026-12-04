# Fontes Oficiais e Licenciadas, CIMATEC Connect

Este documento registra a rastreabilidade jurídica e técnica das bases incorporadas ao **CIMATEC Connect** via `scripts/etl_bases_cimatec.mjs` (e `scripts/importar_csv_externo.js` para exportações manuais de CB Insights, PitchBook, Tracxn e Crunchbase).

## 1. Startups Mapeadas (9645 registros em 91 países · 2010 brasileiras)

| Fonte | Origem / Licença | Volume na base consolidada |
| :--- | :--- | :--- |
| **Base Oficial BR (InovAtiva, MapEdTech MIT, RFB, Curadoria CIMATEC & Ecossistema Quântico)** | `inovativa.online` (LAI), `mapedtech` (MIT), `minhareceita.org` (Dec. 8.777/2016) | **1068 startups** |
| **Captable (Ofertas Equity CVM) + Receita Federal (MinhaReceita)** | `captable.com.br` + `minhareceita.org` (Dados Públicos CVM / RFB) | **72 startups** |
| **Cubo Itaú (Portfólio de Startups)** | `api.site.cubo.itau/startups` (Dados Públicos Institucionais) | **491 startups** |
| **100 Open Startups (Ranking Brasil 2026)** | `openstartups.net/site/ranking/2026` (Dados Públicos Institucionais) | **332 startups** |
| **GitHub `yigitmeteozcan/startups` (Brasil e Global)** | `github.com/yigitmeteozcan/startups` (**Licença MIT**) | **3107 registros** |
| **GitHub `runsmlee/ai-startup-dataset` (Brasil e Global)** | `github.com/runsmlee/ai-startup-dataset` (**Licença CC BY 4.0**) | **4575 registros** |
| **Exportações Institucionais Externas (CSV)** | `dados/externos_importados.json` | **0 registros** |

## 2. Fontes de Capital e Instituições (1684 registros)

- **CVM Cadastro de Fundos RCVM 175 (`dados.cvm.gov.br`):** **257 FIPs** em funcionamento normal (Dados Abertos Gov.br).
- **VCList Open Data (`vclist.org/data/investors.json`):** **1423 fundos/investidores** (Brasil, LatAm e globais).
- **Instituições Âncora Brasileiras e Aceleradoras Globais:** SENAI CIMATEC, Finep, BNDES, FAPESB, FAPESP, Embrapii, Y Combinator, Techstars, MassChallenge e Start-Up Chile.

## 3. Editais, Chamadas Internacionais e Hackathons (54 oportunidades verificadas)

- **FAPESB WordPress API (`fapesb.ba.gov.br/wp-json/wp/v2/posts`):** editais reais com verificação HTTP ao vivo.
- **Nacionais e Internacionais:** Finep, BNDES, EMBRAPII, Sebrae Catalisa, InovAtiva, Programa Centelha, Y Combinator, Techstars, Start-Up Chile, MassChallenge e Horizon Europe (UE).
- **Hackathons:** Devpost Open API, NASA Space Apps Challenge e Major League Hacking (MLH).
