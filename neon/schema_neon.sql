-- =============================================================================
-- CIMATEC CONNECT — BANCO DE DADOS NEON (POSTGRESQL 16+) + AUTH + LGPD
-- Compatível com Neon Auth / Stack Auth / Better Auth / Node JWT API
-- =============================================================================

create extension if not exists "pgcrypto";
create extension if not exists "unaccent";

-- -----------------------------------------------------------------------------
-- 1. USUÁRIOS & AUTENTICAÇÃO
-- Obs.: "convidado" é visitante não autenticado (sem linha na tabela).
-- Perfis autenticados: 'basico' | 'premium' | 'desenvolvedor'.
-- -----------------------------------------------------------------------------
create table if not exists usuarios (
  id uuid primary key default gen_random_uuid(),
  auth_provider_sub text unique, -- ID externo (Neon Auth / Stack Auth / Clerk) se usado
  email text not null unique,
  senha_hash text,               -- Argon2id / bcrypt caso use auth própria na API
  nome_completo text not null,
  empresa_instituicao text,
  cargo text,
  nivel_acesso text not null default 'basico'
    check (nivel_acesso in ('basico', 'premium', 'desenvolvedor')),
  status_conta text not null default 'ativo'
    check (status_conta in ('ativo', 'suspenso', 'anonimizado')),
  termo_aceito_versao text not null default '2026.1',
  termo_aceito_em timestamptz not null default now(),
  marketing_opt_in boolean not null default false,
  email_verificado_em timestamptz,
  ultimo_login_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_usuarios_email_lower on usuarios (lower(email));
create index if not exists idx_usuarios_nivel on usuarios (nivel_acesso);

-- -----------------------------------------------------------------------------
-- 2. SESSÕES / REFRESH TOKENS (Revogação imediata + rotação de token)
-- -----------------------------------------------------------------------------
create table if not exists sessoes_usuarios (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuarios(id) on delete cascade,
  refresh_token_hash text not null unique,
  ip_hash text,
  user_agent text,
  expira_em timestamptz not null,
  revogada_em timestamptz,
  criado_em timestamptz not null default now()
);

create index if not exists idx_sessoes_usuario on sessoes_usuarios (usuario_id, expira_em);

-- -----------------------------------------------------------------------------
-- 3. PROVA JURÍDICA DE CONSENTIMENTO LGPD (Imutável)
-- -----------------------------------------------------------------------------
create table if not exists lgpd_consentimentos (
  id bigserial primary key,
  usuario_id uuid not null references usuarios(id) on delete cascade,
  tipo_documento text not null
    check (tipo_documento in ('termos_uso', 'politica_privacidade', 'marketing')),
  versao text not null,
  aceito boolean not null,
  ip_hash text,
  user_agent text,
  registrado_em timestamptz not null default now()
);

create index if not exists idx_lgpd_cons_usuario on lgpd_consentimentos (usuario_id, registrado_em desc);

-- -----------------------------------------------------------------------------
-- 4. STARTUPS (Base validada + fila de aprovação do Desenvolvedor)
-- -----------------------------------------------------------------------------
create table if not exists startups (
  id bigserial primary key,
  slug text not null unique,
  nome text not null,
  cnpj char(14),
  razao_social text,
  cidade text not null,
  uf char(2) not null,
  regiao text not null,
  capital boolean not null default false,
  lat numeric(9,6),
  lng numeric(9,6),
  setor text not null,
  estagio text,
  modelo text,
  publico text,
  ano_fundacao int check (ano_fundacao is null or (ano_fundacao >= 1980 and ano_fundacao <= 2100)),
  tamanho_time text,
  faturamento text,
  investimento text,
  tecnologias text[] not null default '{}',
  marco_legal boolean not null default false,
  patente boolean not null default false,
  cimatec boolean not null default false,
  shark_tank boolean not null default false,
  site text,
  email_institucional text,
  descricao text not null,
  fonte_legal text,
  validado_rfb boolean not null default false,
  status_moderacao text not null default 'pendente'
    check (status_moderacao in ('pendente', 'publicado', 'recusado', 'arquivado')),
  cadastrado_por uuid references usuarios(id) on delete set null,
  moderado_por uuid references usuarios(id) on delete set null,
  moderado_em timestamptz,
  motivo_moderacao text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_startups_status on startups (status_moderacao);
create index if not exists idx_startups_uf_setor on startups (uf, setor);
create index if not exists idx_startups_cnpj on startups (cnpj) where cnpj is not null;

-- -----------------------------------------------------------------------------
-- 5. ORGANIZAÇÕES E OPORTUNIDADES (Acesso a partir do Plano Básico)
-- -----------------------------------------------------------------------------
create table if not exists organizacoes (
  id bigserial primary key,
  nome text not null,
  tipo text not null,
  cidade text not null,
  uf char(2) not null,
  endereco text,
  ticket_ou_apoio text,
  setores_foco text[] not null default '{}',
  estagios_foco text[] not null default '{}',
  servicos text[] not null default '{}',
  descricao text not null,
  sobre text,
  site text,
  email text,
  status_moderacao text not null default 'publicado'
    check (status_moderacao in ('pendente', 'publicado', 'recusado')),
  cadastrado_por uuid references usuarios(id) on delete set null,
  criado_em timestamptz not null default now()
);

create table if not exists oportunidades (
  id bigserial primary key,
  titulo text not null,
  tipo text not null,
  organizacao text not null,
  prazo timestamptz not null,
  valor_ou_beneficio text,
  modalidade text,
  local_evento text,
  setores text[] not null default '{}',
  ufs text[] not null default '{}',
  estagios text[] not null default '{}',
  descricao text not null,
  detalhes text,
  requisitos text,
  link text not null,
  contato text,
  status_moderacao text not null default 'publicado'
    check (status_moderacao in ('pendente', 'publicado', 'recusado')),
  cadastrado_por uuid references usuarios(id) on delete set null,
  criado_em timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 6. SOLICITAÇÕES LGPD DO TITULAR (Art. 18 — Prazo legal de 15 dias)
-- -----------------------------------------------------------------------------
create table if not exists lgpd_solicitacoes (
  id bigserial primary key,
  usuario_id uuid not null references usuarios(id) on delete cascade,
  tipo text not null check (tipo in ('acesso', 'correcao', 'portabilidade', 'eliminacao', 'revogacao')),
  detalhes text,
  status text not null default 'aberta' check (status in ('aberta', 'em_analise', 'concluida', 'indeferida')),
  prazo_legal timestamptz not null default (now() + interval '15 days'),
  atendido_por uuid references usuarios(id) on delete set null,
  atendido_em timestamptz,
  criado_em timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 7. AUDITORIA IMUTÁVEL DE SEGURANÇA E MODERAÇÃO
-- -----------------------------------------------------------------------------
create table if not exists audit_logs (
  id bigserial primary key,
  ator_id uuid references usuarios(id) on delete set null,
  acao text not null,
  entidade text not null,
  entidade_id text not null,
  antes jsonb,
  depois jsonb,
  criado_em timestamptz not null default now()
);

create index if not exists idx_audit_criado on audit_logs (criado_em desc);

-- =============================================================================
-- TRIGGERS DE INTEGRIDADE, AUDITORIA E LGPD
-- =============================================================================

create or replace function tocar_atualizado_em()
returns trigger language plpgsql as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

drop trigger if exists trg_usuarios_updated on usuarios;
create trigger trg_usuarios_updated
  before update on usuarios
  for each row execute function tocar_atualizado_em();

drop trigger if exists trg_startups_updated on startups;
create trigger trg_startups_updated
  before update on startups
  for each row execute function tocar_atualizado_em();

-- Proteção contra escalonamento de privilégio no banco:
-- a API seta: SELECT set_config('app.ator_id', $1, true); SELECT set_config('app.ator_nivel', $2, true);
create or replace function proteger_alteracao_nivel()
returns trigger language plpgsql as $$
declare
  v_ator_nivel text := coalesce(current_setting('app.ator_nivel', true), 'sistema');
  v_ator_id uuid := nullif(current_setting('app.ator_id', true), '')::uuid;
begin
  if (new.nivel_acesso is distinct from old.nivel_acesso
      or new.status_conta is distinct from old.status_conta) then
    if v_ator_nivel not in ('desenvolvedor', 'sistema') then
      raise exception 'Apenas o perfil Desenvolvedor pode alterar nível de acesso ou status.';
    end if;

    insert into audit_logs (ator_id, acao, entidade, entidade_id, antes, depois)
    values (
      v_ator_id,
      'ALTERAR_ACESSO_USUARIO',
      'usuarios',
      new.id::text,
      jsonb_build_object('nivel_acesso', old.nivel_acesso, 'status_conta', old.status_conta),
      jsonb_build_object('nivel_acesso', new.nivel_acesso, 'status_conta', new.status_conta)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_proteger_nivel on usuarios;
create trigger trg_proteger_nivel
  before update on usuarios
  for each row execute function proteger_alteracao_nivel();

-- Rotina LGPD: anonimização do titular com preservação de auditoria e revogação de sessões
create or replace function anonimizar_usuario_lgpd(p_usuario_id uuid)
returns void language plpgsql as $$
declare
  v_ator_id uuid := nullif(current_setting('app.ator_id', true), '')::uuid;
begin
  update usuarios
  set
    email = 'anonimizado_' || encode(digest(id::text, 'sha256'), 'hex') || '@removido.local',
    senha_hash = null,
    auth_provider_sub = null,
    nome_completo = 'Titular Anonimizado (LGPD)',
    empresa_instituicao = null,
    cargo = null,
    marketing_opt_in = false,
    status_conta = 'anonimizado'
  where id = p_usuario_id;

  update sessoes_usuarios
  set revogada_em = now()
  where usuario_id = p_usuario_id and revogada_em is null;

  insert into audit_logs (ator_id, acao, entidade, entidade_id)
  values (v_ator_id, 'ANONIMIZAR_LGPD', 'usuarios', p_usuario_id::text);
end;
$$;
