-- =====================================================================
-- CMEC Jovem Hub — 0001 Fundação
-- Perfis de acesso, funções de permissão, auditoria e utilitários.
-- =====================================================================

create extension if not exists pgcrypto;

create schema if not exists app;
grant usage on schema app to authenticated, anon, service_role;

-- ---------------------------------------------------------------------
-- Papéis de acesso (configuráveis via perfis.papel)
-- ---------------------------------------------------------------------
create type public.papel_acesso as enum (
  'sem_acesso',        -- conta criada mas ainda não autorizada
  'admin_sistema',     -- configurações técnicas e acessos; sem acesso a dados pessoais
  'presidencia',
  'vice_presidencia',
  'coordenacao',       -- coordenação de projetos
  'equipe',            -- equipe operacional
  'consulta'           -- leitura de relatórios e informações autorizadas
);

create table public.perfis (
  id          uuid primary key references auth.users(id) on delete cascade,
  nome        text not null default '',
  email       text,
  papel       public.papel_acesso not null default 'sem_acesso',
  ativo       boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.perfis is 'Usuários do sistema. Toda conta nova nasce sem acesso; uma administradora precisa atribuir um papel.';

-- Cria perfil automaticamente quando uma conta é criada no Supabase Auth.
create or replace function app.criar_perfil_para_usuario()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis (id, nome, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', ''), new.email)
  on conflict (id) do nothing;
  return new;
end $$;

create trigger trg_auth_users_criar_perfil
  after insert on auth.users
  for each row execute function app.criar_perfil_para_usuario();

-- ---------------------------------------------------------------------
-- Funções de permissão (usadas nas políticas RLS e no servidor)
-- ---------------------------------------------------------------------
create or replace function app.papel()
returns public.papel_acesso language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select p.papel from public.perfis p where p.id = auth.uid() and p.ativo),
    'sem_acesso'::public.papel_acesso)
$$;

create or replace function app.e_gestao()
returns boolean language sql stable security definer set search_path = '' as $$
  select app.papel() in ('presidencia', 'vice_presidencia')
$$;

create or replace function app.pode_ler()
returns boolean language sql stable security definer set search_path = '' as $$
  select app.papel() in ('admin_sistema', 'presidencia', 'vice_presidencia', 'coordenacao', 'equipe', 'consulta')
$$;

create or replace function app.pode_editar()
returns boolean language sql stable security definer set search_path = '' as $$
  select app.papel() in ('presidencia', 'vice_presidencia', 'coordenacao', 'equipe')
$$;

create or replace function app.pode_administrar_acessos()
returns boolean language sql stable security definer set search_path = '' as $$
  select app.papel() in ('admin_sistema', 'presidencia')
$$;

-- Data de hoje no fuso institucional (America/Sao_Paulo).
create or replace function app.hoje()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Sao_Paulo')::date
$$;

grant execute on all functions in schema app to authenticated;

-- Impede que alguém altere o próprio papel ou o de outra pessoa sem autorização.
create or replace function app.proteger_perfil()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.papel is distinct from old.papel or new.ativo is distinct from old.ativo) then
    if auth.uid() is not null and not app.pode_administrar_acessos() then
      raise exception 'Sem permissão para alterar papel ou situação de acesso.' using errcode = '42501';
    end if;
    -- Apenas a presidência pode conceder ou retirar o papel de presidência.
    if auth.uid() is not null
       and (new.papel = 'presidencia' or old.papel = 'presidencia')
       and new.papel is distinct from old.papel
       and app.papel() <> 'presidencia' then
      raise exception 'Somente a presidência pode atribuir ou remover o papel de presidência.' using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger trg_perfis_proteger before update on public.perfis
  for each row execute function app.proteger_perfil();

-- ---------------------------------------------------------------------
-- Utilitários de trilha de alteração
-- ---------------------------------------------------------------------
create or replace function app.tocar_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if to_jsonb(new) ? 'updated_by' then
    new := jsonb_populate_record(new, jsonb_build_object('updated_by', auth.uid()));
  end if;
  return new;
end $$;

-- Configurações institucionais (chave/valor)
create table public.configuracoes (
  chave       text primary key,
  valor       jsonb not null,
  descricao   text,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users(id) default auth.uid()
);

-- ---------------------------------------------------------------------
-- Auditoria
-- ---------------------------------------------------------------------
create table public.auditoria (
  id               bigint generated always as identity primary key,
  tabela           text not null,
  registro_id      text,
  acao             text not null check (acao in ('INSERT', 'UPDATE', 'DELETE')),
  autor_id         uuid,
  campos_alterados text[] not null default '{}',
  alteracoes       jsonb,          -- antes/depois; nulo para tabelas com dados pessoais
  created_at       timestamptz not null default now()
);
create index auditoria_tabela_registro_idx on public.auditoria (tabela, registro_id);
create index auditoria_created_at_idx on public.auditoria (created_at desc);

-- Tabelas cujos valores nunca são copiados para a auditoria (só os nomes dos campos).
create or replace function app.tabela_com_dados_pessoais(t text)
returns boolean language sql immutable as $$
  select t in ('associadas_dados_pessoais', 'parceiros_contatos', 'perfis', 'acompanhamentos')
$$;

create or replace function app.registrar_auditoria()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_campos text[];
  v_alt jsonb;
  v_id text;
begin
  v_id := coalesce(v_new->>'id', v_old->>'id', v_new->>'associada_id', v_old->>'associada_id', v_new->>'parceiro_id', v_old->>'parceiro_id');
  if tg_op = 'UPDATE' then
    select coalesce(array_agg(k order by k), '{}') into v_campos
      from jsonb_object_keys(v_new) k
     where k not in ('updated_at', 'updated_by')
       and (v_new->k) is distinct from (v_old->k);
    if cardinality(v_campos) = 0 then return new; end if;
    if not app.tabela_com_dados_pessoais(tg_table_name) then
      select jsonb_object_agg(k, jsonb_build_object('de', v_old->k, 'para', v_new->k))
        into v_alt from unnest(v_campos) k;
    end if;
  elsif tg_op = 'INSERT' then
    v_campos := '{}';
  else
    v_campos := '{}';
  end if;

  insert into public.auditoria (tabela, registro_id, acao, autor_id, campos_alterados, alteracoes)
  values (tg_table_name, v_id, tg_op, auth.uid(), v_campos, v_alt);
  return coalesce(new, old);
end $$;

-- Helper para anexar os gatilhos padrão a uma tabela.
create or replace function app.anexar_gatilhos_padrao(t regclass, com_updated_at boolean default true)
returns void language plpgsql as $$
begin
  if com_updated_at then
    execute format('create trigger trg_%s_updated_at before update on %s for each row execute function app.tocar_updated_at()',
                   replace(t::text, 'public.', ''), t);
  end if;
  execute format('create trigger trg_%s_auditoria after insert or update or delete on %s for each row execute function app.registrar_auditoria()',
                 replace(t::text, 'public.', ''), t);
end $$;

select app.anexar_gatilhos_padrao('public.perfis', false);
