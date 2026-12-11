# Fontes Oficiais e Licenciadas, CIMATEC Connect

Este documento registra a rastreabilidade jurídica e técnica das bases incorporadas ao **CIMATEC Connect** via `scripts/etl_bases_cimatec.mjs` (e `scripts/importar_csv_externo.js` para exportações manuais de CB Insights, PitchBook, Tracxn e Crunchbase).

## 1. Startups Mapeadas (9740 registros em 93 países)

| Fonte | Origem / Licença | Volume incorporado / enriquecido |
| :--- | :--- | :--- |
| **Base Oficial BR (InovAtiva, MapEdTech MIT, RFB, Curadoria CIMATEC)** | `inovativa.online` (LAI), `mapedtech` (MIT), `minhareceita.org` (Dec. 8.777/2016) | **9664 startups** |
| **GitHub `yigitmeteozcan/startups` (Brasil e Global)** | `github.com/yigitmeteozcan/startups` (**Licença MIT**) | **3126 registros** |
| **GitHub `runsmlee/ai-startup-dataset` (Brasil e Global)** | `github.com/runsmlee/ai-startup-dataset` (**Licença CC BY 4.0**) | **4649 registros** |
| **Exportações Institucionais Externas (CSV)** | `dados/externos_importados.json` | **0 registros** |

## 2. Fontes de Capital e Instituições (1718 registros)

- **CVM Cadastro de Fundos RCVM 175 (`dados.cvm.gov.br`):** **0 FIPs** em funcionamento normal (Dados Abertos Gov.br).
- **VCList Open Data (`vclist.org/data/investors.json`):** **1413 fundos/investidores** (Brasil, LatAm e globais).
- **Instituições Âncora Brasileiras e Aceleradoras Globais:** SENAI CIMATEC, Finep, BNDES, FAPESB, FAPESP, Embrapii, Y Combinator, Techstars, MassChallenge e Start-Up Chile.

## 3. Editais, Chamadas Internacionais e Hackathons (56 oportunidades verificadas)

- **FAPESB WordPress API (`fapesb.ba.gov.br/wp-json/wp/v2/posts`):** editais reais com verificação HTTP ao vivo.
- **Nacionais e Internacionais:** Finep, BNDES, EMBRAPII, Sebrae Catalisa, InovAtiva, Programa Centelha, Y Combinator, Techstars, Start-Up Chile, MassChallenge e Horizon Europe (UE).
- **Hackathons:** Devpost Open API, NASA Space Apps Challenge e Major League Hacking (MLH).
