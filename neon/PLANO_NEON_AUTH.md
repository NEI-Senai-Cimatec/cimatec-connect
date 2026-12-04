# Planejamento de Banco de Dados — CIMATEC Connect (Neon PostgreSQL + Neon Auth)

Este documento descreve a arquitetura escolhida (**Neon PostgreSQL + Neon Auth**) e os passos para você criar o banco de dados do **CIMATEC Connect**, mantendo conformidade com a **LGPD (Lei nº 13.709/2018)**, as normas de segurança do **SENAI CIMATEC** e o controle rígido dos **4 níveis de acesso**.

---

## 1. Arquitetura Escolhida: Neon PostgreSQL + Neon Auth

1. **Banco de Dados (`Neon PostgreSQL 16+` — até 10 projetos gratuitos):**
   - Armazena `usuarios`, `sessoes_usuarios`, `lgpd_consentimentos`, `startups`, `organizacoes`, `oportunidades`, `lgpd_solicitacoes` e `audit_logs`.
   - **Como funciona a proteção do Trigger `proteger_alteracao_nivel()`:**
     - **O Desenvolvedor PODE e DEVE alterar o nível de acesso de outros usuários** normalmente (de `basico` para `premium` ou `desenvolvedor`, ou suspender contas) pelo Painel Dev.
     - O que o trigger bloqueia é que um usuário comum (`basico` ou `premium`) promova a si mesmo por manipulação de requisição ou script — se quem tentar mudar `nivel_acesso` **não** for `desenvolvedor` (ou `sistema`), o banco recusa na hora; quando é um **Desenvolvedor**, o banco **permite** a mudança e ainda grava quem fez e quando na tabela `audit_logs`.
2. **Camada de Autenticação — Neon Auth (Integrado ao Console do Neon):**
   - O **Neon Auth** gerencia cadastro, login, hash seguro de senha, verificação de e-mail, recuperação de senha e emissão de tokens **JWT**, sincronizando os usuários autenticados para dentro do Postgres (`neon_auth.users_sync`) e vinculando com nossa tabela `usuarios` via `auth_provider_sub`.
   - Você não precisa programar nem armazenar senhas manualmente na aplicação.
3. **Camada de Autorização (RBAC na API / Backend):**
   - `convidado` (sem token): recebe apenas vitrine resumida, KPIs do Dashboard e lista resumida no Explorar.
   - `basico`: libera `Organizações` e `Oportunidades`.
   - `premium`: libera ficha técnica completa das startups, contatos institucionais, gráficos/tabela completos do Dashboard e exportação CSV.
   - `desenvolvedor`: acesso total + aprovação/recusa de novas startups + alteração do nível de acesso dos usuários.

---

## 2. Passo a Passo para Você Executar no Neon

1. Acesse **https://console.neon.tech** e crie o projeto `cimatec-connect` (região recomendada: `aws-sa-east-1` São Paulo ou `us-east-1`).
2. No menu lateral do projeto, abra o **SQL Editor**.
3. Copie e execute integralmente o script [schema_neon.sql](file:///C:/Users/felipe.dourado/Downloads/radar-startups/site/neon/schema_neon.sql).
4. Verifique em **Tables** se todas as tabelas foram criadas (`usuarios`, `sessoes_usuarios`, `lgpd_consentimentos`, `startups`, `organizacoes`, `oportunidades`, `lgpd_solicitacoes`, `audit_logs`).
5. No menu lateral do Neon Console, clique em **Auth (Neon Auth)** → **Enable Neon Auth** para ativar o provedor de autenticação gerenciado e copiar suas chaves (`Project ID`, `JWKS URL` e `Publishable Key`).
6. Crie sua conta normalmente pelo site/login para gerar seu registro inicial (`basico`) e promova o primeiro **Desenvolvedor** executando no **SQL Editor**:
   ```sql
   SELECT set_config('app.ator_nivel', 'sistema', true);
   UPDATE usuarios
   SET nivel_acesso = 'desenvolvedor'
   WHERE lower(email) = 'seu.email@fieb.org.br';
   ```
   *(A partir desse primeiro Desenvolvedor, todas as próximas promoções/alterações de nível de outros usuários já podem ser feitas direto pela interface do **Painel Dev** no site).*

---

## 3. Checklist de Segurança & LGPD Aplicado no Esquema

- **Minimização de dados pessoais:** IPs de consentimento e sessão são armazenados apenas como `ip_hash` (SHA-256 com salt), nunca em texto claro.
- **Prova jurídica de aceite:** `lgpd_consentimentos` registra versão (`2026.1`), tipo de documento (`termos_uso`, `politica_privacidade`), data/hora e revogações.
- **Menor privilégio garantido:** todo usuário recém-cadastrado nasce obrigatoriamente como `basico` (`DEFAULT 'basico'`).
- **Direito ao esquecimento / eliminação (Art. 18 LGPD):** função `anonimizar_usuario_lgpd(usuario_id)` limpa nome, e-mail e vínculos de auth, revoga sessões e preserva integridade referencial e auditoria.
- **Conexão criptografada obrigatória:** Neon exige `SSL/TLS` (`sslmode=require`) em todas as conexões.
