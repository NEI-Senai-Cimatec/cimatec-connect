-- =============================================================================
-- CIMATEC CONNECT — ARQUITETURA DE BANCO DE DADOS (SUPABASE / POSTGRESQL)
-- Escopo: Autenticação, Níveis de Acesso (Convidado / Básico / Premium / Dev),
--       Moderação de Startups, Auditoria e Conformidade LGPD (Lei 13.709/2018)
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. PERFIS DE USUÁRIOS (1:1 com auth.users do Supabase Auth)
-- Observação: "convidado" representa o visitante anônimo (role anon, sem linha).
-- Usuários autenticados possuem nível: 'basico', 'premium' ou 'desenvolvedor'.
-- -----------------------------------------------------------------------------
create table if not exists public.perfis_usuarios (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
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
  ultimo_acesso_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_perfis_nivel on public.perfis_usuarios(nivel_acesso);
create index if not exists idx_perfis_status on public.perfis_usuarios(status_conta);

-- -----------------------------------------------------------------------------
-- 2. HISTÓRICO IMUTÁVEL DE CONSENTIMENTO LGPD (Termos de Uso e Privacidade)
-- Prova jurídica versionada de aceite e eventual revogação (Art. 7º e 8º LGPD).
-- -----------------------------------------------------------------------------
create table if not exists public.lgpd_consentimentos (
  id bigserial primary key,
  usuario_id uuid not null references public.perfis_usuarios(id) on delete cascade,
  tipo_documento text not null
    check (tipo_documento in ('termos_uso', 'politica_privacidade', 'marketing')),
  versao text not null,
  aceito boolean not null,
  ip_hash text, -- Hash SHA-256 com salt (minimização de dado pessoal)
  user_agent text,
  registrado_em timestamptz not null default now()
);

create index if not exists idx_lgpd_cons_usuario on public.lgpd_consentimentos(usuario_id, registrado_em desc);

-- -----------------------------------------------------------------------------
-- 3. STARTUPS (Diretório principal + fluxo de moderação do Desenvolvedor)
-- -----------------------------------------------------------------------------
create table if not exists public.startups (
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
  cadastrado_por uuid references public.perfis_usuarios(id) on delete set null,
  moderado_por uuid references public.perfis_usuarios(id) on delete set null,
  moderado_em timestamptz,
  motivo_moderacao text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index if not exists idx_startups_status on public.startups(status_moderacao);
create index if not exists idx_startups_uf_setor on public.startups(uf, setor);
create index if not exists idx_startups_cnpj on public.startups(cnpj) where cnpj is not null;

-- -----------------------------------------------------------------------------
-- 4. ORGANIZAÇÕES E OPORTUNIDADES (Visíveis para Básico, Premium e Desenvolvedor)
-- -----------------------------------------------------------------------------
create table if not exists public.organizacoes (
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
  cadastrado_por uuid references public.perfis_usuarios(id) on delete set null,
  criado_em timestamptz not null default now()
);

create table if not exists public.oportunidades (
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
  cadastrado_por uuid references public.perfis_usuarios(id) on delete set null,
  criado_em timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 5. SOLICITAÇÕES LGPD DO TITULAR (Art. 18 — Acesso, Correção, Eliminação)
-- -----------------------------------------------------------------------------
create table if not exists public.lgpd_solicitacoes (
  id bigserial primary key,
  usuario_id uuid not null references public.perfis_usuarios(id) on delete cascade,
  tipo text not null check (tipo in ('acesso', 'correcao', 'portabilidade', 'eliminacao', 'revogacao')),
  detalhes text,
  status text not null default 'aberta' check (status in ('aberta', 'em_analise', 'concluida', 'indeferida')),
  prazo_legal timestamptz not null default (now() + interval '15 days'),
  atendido_por uuid references public.perfis_usuarios(id) on delete set null,
  atendido_em timestamptz,
  criado_em timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 6. TRILHA DE AUDITORIA IMUTÁVEL (Ações críticas de Desenvolvedor e Segurança)
-- -----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id bigserial primary key,
  ator_id uuid references public.perfis_usuarios(id) on delete set null,
  acao text not null, -- ex: 'ALTERAR_NIVEL_USUARIO', 'APROVAR_STARTUP', 'ANONIMIZAR_LGPD'
  entidade text not null,
  entidade_id text not null,
  antes jsonb,
  depois jsonb,
  criado_em timestamptz not null default now()
);

create index if not exists idx_audit_criado on public.audit_logs(criado_em desc);

-- =============================================================================
-- FUNÇÕES AUXILIARES DE SEGURANÇA E TRIGGERS
-- =============================================================================

create or replace function public.nivel_usuario_atual()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select nivel_acesso from public.perfis_usuarios
      where id = auth.uid() and status_conta = 'ativo'),
    'convidado'
  );
$$;

create or replace function public.eh_desenvolvedor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.nivel_usuario_atual() = 'desenvolvedor';
$$;

create or replace function public.tocar_atualizado_em()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

drop trigger if exists trg_perfis_updated on public.perfis_usuarios;
create trigger trg_perfis_updated
  before update on public.perfis_usuarios
  for each row execute function public.tocar_atualizado_em();

drop trigger if exists trg_startups_updated on public.startups;
create trigger trg_startups_updated
  before update on public.startups
  for each row execute function public.tocar_atualizado_em();

-- Impede escalonamento de privilégio: apenas 'desenvolvedor' pode alterar nivel_acesso ou status_conta
create or replace function public.bloquear_auto_promocao()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.nivel_acesso is distinct from old.nivel_acesso
      or new.status_conta is distinct from old.status_conta) then
    if not public.eh_desenvolvedor() then
      raise exception 'Apenas usuários com perfil Desenvolvedor podem alterar nível de acesso ou status da conta.';
    end if;

    insert into public.audit_logs(ator_id, acao, entidade, entidade_id, antes, depois)
    values (
      auth.uid(),
      'ALTERAR_ACESSO_USUARIO',
      'perfis_usuarios',
      new.id::text,
      jsonb_build_object('nivel_acesso', old.nivel_acesso, 'status_conta', old.status_conta),
      jsonb_build_object('nivel_acesso', new.nivel_acesso, 'status_conta', new.status_conta)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_bloquear_auto_promocao on public.perfis_usuarios;
create trigger trg_bloquear_auto_promocao
  before update on public.perfis_usuarios
  for each row execute function public.bloquear_auto_promocao();

-- Provisiona perfil automaticamente ao cadastrar no Supabase Auth (sempre começa como 'basico')
create or replace function public.ao_criar_usuario_auth()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nome text := coalesce(nullif(trim(new.raw_user_meta_data->>'nome_completo'), ''), split_part(new.email, '@', 1));
  v_versao text := coalesce(nullif(trim(new.raw_user_meta_data->>'termo_versao'), ''), '2026.1');
begin
  insert into public.perfis_usuarios (
    id, email, nome_completo, empresa_instituicao, nivel_acesso, termo_aceito_versao, termo_aceito_em
  ) values (
    new.id,
    lower(new.email),
    v_nome,
    nullif(trim(new.raw_user_meta_data->>'empresa_instituicao'), ''),
    'basico',
    v_versao,
    now()
  );

  insert into public.lgpd_consentimentos (usuario_id, tipo_documento, versao, aceito)
  values
    (new.id, 'termos_uso', v_versao, true),
    (new.id, 'politica_privacidade', v_versao, true);

  return new;
end;
$$;

drop trigger if exists trg_auth_user_created on auth.users;
create trigger trg_auth_user_created
  after insert on auth.users
  for each row execute function public.ao_criar_usuario_auth();

-- Rotina LGPD de anonimização do titular (eliminação de PII preservando auditoria)
create or replace function public.anonimizar_usuario_lgpd(p_usuario_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() <> p_usuario_id and not public.eh_desenvolvedor() then
    raise exception 'Sem permissão para anonimizar este titular.';
  end if;

  update public.perfis_usuarios
  set
    email = 'anonimizado_' || encode(digest(id::text, 'sha256'), 'hex') || '@removido.local',
    nome_completo = 'Titular Anonimizado (LGPD)',
    empresa_instituicao = null,
    cargo = null,
    marketing_opt_in = false,
    status_conta = 'anonimizado'
  where id = p_usuario_id;

  insert into public.audit_logs(ator_id, acao, entidade, entidade_id)
  values (auth.uid(), 'ANONIMIZAR_LGPD', 'perfis_usuarios', p_usuario_id::text);
end;
$$;

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) — CONTROLE ESTRITO NO BANCO DE DADOS
-- =============================================================================

alter table public.perfis_usuarios enable row level security;
alter table public.lgpd_consentimentos enable row level security;
alter table public.startups enable row level security;
alter table public.organizacoes enable row level security;
alter table public.oportunidades enable row level security;
alter table public.lgpd_solicitacoes enable row level security;
alter table public.audit_logs enable row level security;

-- PERFIS: usuário vê/edita apenas o próprio perfil; desenvolvedor gerencia todos
create policy "perfil_select_proprio_ou_dev" on public.perfis_usuarios
  for select using (auth.uid() = id or public.eh_desenvolvedor());

create policy "perfil_update_proprio_ou_dev" on public.perfis_usuarios
  for update using (auth.uid() = id or public.eh_desenvolvedor());

-- CONSENTIMENTOS LGPD: titular lê os próprios; desenvolvedor audita
create policy "consentimento_select_proprio_ou_dev" on public.lgpd_consentimentos
  for select using (auth.uid() = usuario_id or public.eh_desenvolvedor());

create policy "consentimento_insert_proprio" on public.lgpd_consentimentos
  for insert with check (auth.uid() = usuario_id);

-- STARTUPS:
-- Vitrine pública e KPIs: publicados visíveis; pendentes apenas para quem cadastrou ou desenvolvedor
create policy "startups_select_regras" on public.startups
  for select using (
    status_moderacao = 'publicado'
    or cadastrado_por = auth.uid()
    or public.eh_desenvolvedor()
  );

create policy "startups_insert_autenticado" on public.startups
  for insert with check (
    auth.uid() is not null
    and status_moderacao = 'pendente'
    and cadastrado_por = auth.uid()
  );

create policy "startups_update_dev" on public.startups
  for update using (public.eh_desenvolvedor());

create policy "startups_delete_dev" on public.startups
  for delete using (public.eh_desenvolvedor());

-- ORGANIZAÇÕES E OPORTUNIDADES:
-- Convidado não acessa; liberado para Básico, Premium e Desenvolvedor
create policy "organizacoes_select_autenticado" on public.organizacoes
  for select using (
    status_moderacao = 'publicado'
    and public.nivel_usuario_atual() in ('basico', 'premium', 'desenvolvedor')
  );

create policy "organizacoes_insert_autenticado" on public.organizacoes
  for insert with check (auth.uid() is not null);

create policy "organizacoes_manage_dev" on public.organizacoes
  for all using (public.eh_desenvolvedor());

create policy "oportunidades_select_autenticado" on public.oportunidades
  for select using (
    status_moderacao = 'publicado'
    and public.nivel_usuario_atual() in ('basico', 'premium', 'desenvolvedor')
  );

create policy "oportunidades_insert_autenticado" on public.oportunidades
  for insert with check (auth.uid() is not null);

create policy "oportunidades_manage_dev" on public.oportunidades
  for all using (public.eh_desenvolvedor());

-- SOLICITAÇÕES LGPD E AUDITORIA
create policy "lgpd_req_select_proprio_ou_dev" on public.lgpd_solicitacoes
  for select using (auth.uid() = usuario_id or public.eh_desenvolvedor());

create policy "lgpd_req_insert_proprio" on public.lgpd_solicitacoes
  for insert with check (auth.uid() = usuario_id);

create policy "lgpd_req_update_dev" on public.lgpd_solicitacoes
  for update using (public.eh_desenvolvedor());

create policy "audit_select_apenas_dev" on public.audit_logs
  for select using (public.eh_desenvolvedor());

-- =============================================================================
-- VIEW SEGURA DE STARTUPS POR NÍVEL DE ACESSO
-- Oculta ficha técnica detalhada e contato institucional para Convidado/Básico
-- diretamente no PostgreSQL, liberando integralmente para Premium e Desenvolvedor.
-- =============================================================================
create or replace view public.vw_startups_portal as
select
  s.id,
  s.slug,
  s.nome,
  s.cidade,
  s.uf,
  s.regiao,
  s.capital,
  s.lat,
  s.lng,
  s.setor,
  s.estagio,
  s.modelo,
  s.ano_fundacao,
  s.cimatec,
  s.shark_tank,
  s.site,
  case when public.nivel_usuario_atual() in ('premium', 'desenvolvedor') then s.cnpj else null end as cnpj,
  case when public.nivel_usuario_atual() in ('premium', 'desenvolvedor') then s.razao_social else null end as razao_social,
  case when public.nivel_usuario_atual() in ('premium', 'desenvolvedor') then s.publico else null end as publico,
  case when public.nivel_usuario_atual() in ('premium', 'desenvolvedor') then s.tamanho_time else null end as tamanho_time,
  case when public.nivel_usuario_atual() in ('premium', 'desenvolvedor') then s.faturamento else null end as faturamento,
  case when public.nivel_usuario_atual() in ('premium', 'desenvolvedor') then s.investimento else null end as investimento,
  case when public.nivel_usuario_atual() in ('premium', 'desenvolvedor') then s.tecnologias else '{}'::text[] end as tecnologias,
  case when public.nivel_usuario_atual() in ('premium', 'desenvolvedor') then s.marco_legal else null end as marco_legal,
  case when public.nivel_usuario_atual() in ('premium', 'desenvolvedor') then s.patente else null end as patente,
  case when public.nivel_usuario_atual() in ('premium', 'desenvolvedor') then s.email_institucional else null end as email_institucional,
  s.descricao,
  s.atualizado_em
from public.startups s
where s.status_moderacao = 'publicado';
