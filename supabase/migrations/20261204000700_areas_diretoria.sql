-- =====================================================================
-- CMEC Jovem Hub — 0007 Áreas da diretoria e novos módulos
--   * Presidência edita tudo; cada vice-presidência edita só a própria área.
--   * Novos módulos: banco de prospecção, cidades, redes sociais,
--     grupo do WhatsApp, agenda semanal, contas oficiais, indicadores manuais.
-- Execute este arquivo sozinho (adiciona valores a tipos enum).
-- =====================================================================

create type public.area_diretoria as enum ('presidencia', 'marketing', 'relacoes_externas', 'relacoes_internas');

alter type public.projeto_status add value if not exists 'em_prospeccao';
alter type public.projeto_status add value if not exists 'em_desenvolvimento';
alter type public.evento_status add value if not exists 'em_prospeccao';
alter table public.eventos alter column inicio drop not null;  -- eventos em prospecção podem não ter data

alter table public.perfis add column area public.area_diretoria;
alter table public.projetos add column area public.area_diretoria not null default 'presidencia';
alter table public.associadas add column trilha text check (trilha in ('essencia', 'lideranca'));
alter table public.membros_equipe add column area public.area_diretoria;
alter table public.membros_equipe add column descricao text;  -- apresentação de cada integrante

-- v_projetos passa a expor a área (a view expande p.* na criação).
drop view public.v_projetos;
create view public.v_projetos with (security_invoker = true) as
select p.*,
       m.nome as responsavel_nome,
       coalesce(t.total, 0) as tarefas_aplicaveis,
       coalesce(t.concluidas, 0) as tarefas_concluidas,
       coalesce(t.atrasadas, 0) as tarefas_atrasadas,
       coalesce(e.pendentes, 0) as entregas_obrigatorias_pendentes,
       coalesce(e.total, 0) as entregas_total,
       e.proxima_entrega,
       case
         when coalesce(t.total, 0) = 0 then null
         when t.concluidas = t.total and coalesce(e.pendentes, 0) > 0 then 99
         else floor(100.0 * t.concluidas / t.total)::int
       end as progresso_calculado
  from public.projetos p
  left join public.membros_equipe m on m.id = p.responsavel_id
  left join lateral (
    select count(*) filter (where status <> 'cancelada') as total,
           count(*) filter (where status = 'concluida') as concluidas,
           count(*) filter (where app.tarefa_atrasada(status, prazo)) as atrasadas
      from public.tarefas where projeto_id = p.id) t on true
  left join lateral (
    select count(*) as total,
           count(*) filter (where obrigatoria and concluida_em is null) as pendentes,
           min(prazo) filter (where concluida_em is null) as proxima_entrega
      from public.entregas where projeto_id = p.id) e on true;
grant select on public.v_projetos to authenticated;

-- Quem pode entrar e com qual papel/área (preenchido pela presidência; sem senhas).
create table public.acessos_previstos (
  email       text primary key check (email = lower(email)),
  nome        text not null,
  papel       public.papel_acesso not null,
  area        public.area_diretoria,
  created_at  timestamptz not null default now()
);
comment on table public.acessos_previstos is 'Contas autorizadas: ao se cadastrar por convite, a pessoa recebe automaticamente este papel e área.';

create or replace function app.criar_perfil_para_usuario()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v public.acessos_previstos%rowtype;
begin
  select * into v from public.acessos_previstos where email = lower(new.email);
  insert into public.perfis (id, nome, email, papel, area)
  values (new.id, coalesce(v.nome, new.raw_user_meta_data->>'nome', ''), new.email,
          coalesce(v.papel, 'sem_acesso'), v.area)
  on conflict (id) do nothing;
  update public.membros_equipe set perfil_id = new.id
   where lower(email) = lower(new.email) and perfil_id is null;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Funções de permissão
-- ---------------------------------------------------------------------
create or replace function app.area()
returns public.area_diretoria language sql stable security definer set search_path = '' as $$
  select p.area from public.perfis p where p.id = auth.uid() and p.ativo
$$;

-- "Gestão" passa a ser somente a presidência (acesso total).
create or replace function app.e_gestao()
returns boolean language sql stable security definer set search_path = '' as $$
  select app.papel() = 'presidencia'
$$;

-- Presidência, ou vice-presidência/equipe da área indicada.
create or replace function app.pode_area(a public.area_diretoria)
returns boolean language sql stable security definer set search_path = '' as $$
  select app.papel() = 'presidencia'
      or (app.papel() in ('vice_presidencia', 'coordenacao', 'equipe') and app.area() = a)
$$;

create or replace function app.pode_area_projeto(p_projeto uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select app.pode_area(p.area) from public.projetos p where p.id = p_projeto), false)
$$;

-- Dados pessoais: presidência, Relações Internas, ou (adultas) quem opera.
create or replace function app.pode_ver_pessoais(p_associada uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select app.pode_editar() and (
    app.pode_area('relacoes_internas')
    or not app.associada_menor(p_associada)
    or exists (select 1 from public.associadas a where a.id = p_associada and a.responsavel_id = app.membro_atual())
  )
$$;

create or replace function app.pode_alterar_tarefa(p_tarefa uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select app.e_gestao() or (app.pode_editar() and exists (
    select 1 from public.tarefas t
     where t.id = p_tarefa and (
       t.responsavel_id = app.membro_atual()
       or t.created_by = auth.uid()
       or exists (select 1 from public.tarefa_colaboradores c where c.tarefa_id = t.id and c.membro_id = app.membro_atual())
       or (t.projeto_id is not null and app.pode_area_projeto(t.projeto_id))
     )))
$$;

-- Status da associada: presidência, Relações Internas ou responsável.
create or replace function app.associadas_regras()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.status_id is distinct from old.status_id and auth.uid() is not null then
    if not (app.pode_area('relacoes_internas') or coalesce(old.responsavel_id = app.membro_atual(), false)) then
      raise exception 'Somente a presidência, Relações Internas ou a responsável pelo acompanhamento podem alterar o status.' using errcode = '42501';
    end if;
  end if;
  if tg_op = 'INSERT' then
    if new.etapa_id is not null then new.etapa_desde := coalesce(new.etapa_desde, now()); end if;
  elsif new.etapa_id is distinct from old.etapa_id then
    new.etapa_desde := now();
  end if;
  return new;
end $$;

-- Parceria confirmada: presidência ou Relações Externas.
create or replace function app.parceiros_regras()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.etapa in ('confirmada', 'manutencao')
     and (tg_op = 'INSERT' or old.etapa not in ('confirmada', 'manutencao'))
     and auth.uid() is not null and not app.pode_area('relacoes_externas') then
    raise exception 'Somente a presidência ou Relações Externas podem registrar uma parceria como confirmada.' using errcode = '42501';
  end if;
  return new;
end $$;

-- Ninguém além da presidência altera papel/área/situação de acesso.
create or replace function app.proteger_perfil()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.papel is distinct from old.papel or new.ativo is distinct from old.ativo or new.area is distinct from old.area)
     and auth.uid() is not null and app.papel() <> 'presidencia' then
    raise exception 'Somente a presidência altera papéis, áreas e acessos.' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end $$;

create or replace function app.pode_administrar_acessos()
returns boolean language sql stable security definer set search_path = '' as $$
  select app.papel() = 'presidencia'
$$;

-- ---------------------------------------------------------------------
-- Novos módulos
-- ---------------------------------------------------------------------
create table public.prospeccao (
  id              uuid primary key default gen_random_uuid(),
  nome_completo   text not null,
  apelido         text,
  faculdade       text,
  idade           int check (idade is null or idade between 10 and 99),
  indicacao       text,
  email           text,
  telefone        text,
  quem_enviou     text,
  observacoes     text,
  origem          text not null default 'Prospecção',
  associada_id    uuid references public.associadas(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid default auth.uid(),
  updated_by      uuid
);
create index prospeccao_nome_idx on public.prospeccao (lower(nome_completo));
select app.anexar_gatilhos_padrao('public.prospeccao');

create table public.cidades_atuacao (
  id              uuid primary key default gen_random_uuid(),
  cidade          text not null unique,
  status          text not null default 'em_prospeccao' check (status in ('em_prospeccao', 'contato', 'nucleo_ativo')),
  associadas      int not null default 0 check (associadas >= 0),
  responsavel_id  uuid references public.membros_equipe(id) on delete set null,
  observacoes     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  updated_by      uuid
);
select app.anexar_gatilhos_padrao('public.cidades_atuacao');

create table public.redes_registros (
  id            uuid primary key default gen_random_uuid(),
  rede          text not null check (rede in ('instagram', 'tiktok', 'linkedin')),
  mes           date not null check (extract(day from mes) = 1),
  seguidores    int check (seguidores >= 0),
  publicacoes   int check (publicacoes >= 0),
  alcance       int check (alcance >= 0),
  engajamento   numeric(6, 2) check (engajamento >= 0),
  observacoes   text,
  created_at    timestamptz not null default now(),
  created_by    uuid default auth.uid(),
  unique (rede, mes)
);
select app.anexar_gatilhos_padrao('public.redes_registros', false);

create table public.whatsapp_mensagens (
  id          uuid primary key default gen_random_uuid(),
  tipo        text not null,
  texto       text not null check (length(trim(texto)) > 0),
  enviar_em   text,
  status      text not null default 'na_fila' check (status in ('na_fila', 'enviada')),
  enviada_em  timestamptz,
  created_at  timestamptz not null default now(),
  created_by  uuid default auth.uid()
);
select app.anexar_gatilhos_padrao('public.whatsapp_mensagens', false);

create table public.agenda_semanal (
  id          uuid primary key default gen_random_uuid(),
  membro_id   uuid not null references public.membros_equipe(id) on delete cascade,
  dia_semana  smallint not null check (dia_semana between 1 and 7),
  atividade   text not null check (length(trim(atividade)) > 0),
  ordem       int not null default 0,
  created_at  timestamptz not null default now()
);
create index agenda_semanal_membro_idx on public.agenda_semanal (membro_id, dia_semana, ordem);
select app.anexar_gatilhos_padrao('public.agenda_semanal', false);

create table public.contas_oficiais (
  id               uuid primary key default gen_random_uuid(),
  conta            text not null,
  login            text not null,
  responsavel_id   uuid references public.membros_equipe(id) on delete set null,
  onde_senha       text,  -- nunca a senha: apenas onde ela está guardada
  dois_fatores     text not null default 'a confirmar',
  created_at       timestamptz not null default now()
);

create table public.indicadores_manuais (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null,
  valor       text not null,
  periodo     text,
  created_at  timestamptz not null default now(),
  created_by  uuid default auth.uid()
);

alter table public.prospeccao enable row level security;
alter table public.cidades_atuacao enable row level security;
alter table public.redes_registros enable row level security;
alter table public.whatsapp_mensagens enable row level security;
alter table public.agenda_semanal enable row level security;
alter table public.contas_oficiais enable row level security;
alter table public.indicadores_manuais enable row level security;
alter table public.acessos_previstos enable row level security;
grant select, insert, update, delete on public.prospeccao, public.cidades_atuacao, public.redes_registros, public.whatsapp_mensagens,
  public.agenda_semanal, public.contas_oficiais, public.indicadores_manuais, public.acessos_previstos to authenticated;

-- ---------------------------------------------------------------------
-- Políticas de escrita por área (substituem as de escrita anteriores)
-- ---------------------------------------------------------------------
do $$
declare p record;
begin
  for p in select tablename, policyname from pg_policies
            where schemaname = 'public' and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
              and tablename not in ('perfis', 'notificacoes') loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

create or replace function app.politicas_escrita(t text, cond text, cond_delete text default null)
returns void language plpgsql as $$
begin
  execute format('create policy %I on public.%I for insert to authenticated with check (%s)', t || '_insert', t, cond);
  execute format('create policy %I on public.%I for update to authenticated using (%s) with check (%s)', t || '_update', t, cond, cond);
  execute format('create policy %I on public.%I for delete to authenticated using (%s)', t || '_delete', t, coalesce(cond_delete, cond));
end $$;

-- Somente presidência
select app.politicas_escrita(t, 'app.e_gestao()') from unnest(array[
  'configuracoes', 'status_associada', 'etapas_jornada', 'membros_equipe', 'mandatos', 'documentos',
  'acessos_previstos', 'contas_oficiais']) t;

-- Relações Internas
select app.politicas_escrita(t, $c$app.pode_area('relacoes_internas')$c$, 'app.e_gestao()') from unnest(array[
  'associadas', 'prospeccao']) t;
select app.politicas_escrita('associadas_dados_pessoais', $c$app.pode_area('relacoes_internas') and app.pode_ver_pessoais(associada_id)$c$, 'app.e_gestao()');
select app.politicas_escrita(t, $c$app.pode_area('relacoes_internas')$c$) from unnest(array[
  'acompanhamentos', 'trilhas', 'trilha_modulos', 'trilha_inscricoes', 'trilha_modulo_registros',
  'reunioes', 'reuniao_participantes', 'decisoes', 'encaminhamentos', 'whatsapp_mensagens', 'projeto_participantes']) t;

-- Relações Externas
select app.politicas_escrita(t, $c$app.pode_area('relacoes_externas')$c$) from unnest(array[
  'eventos', 'evento_convidados', 'evento_parceiros', 'parceiros', 'parceiros_contatos', 'parceiro_interacoes',
  'oportunidades', 'oportunidade_encaminhamentos', 'cidades_atuacao']) t;
-- Presença em eventos: Relações Externas (organização) ou Internas (acompanhamento das associadas)
select app.politicas_escrita('evento_participantes', $c$app.pode_area('relacoes_externas') or app.pode_area('relacoes_internas')$c$);

-- Marketing
select app.politicas_escrita(t, $c$app.pode_area('marketing')$c$) from unnest(array['conteudos', 'redes_registros']) t;

-- Projetos: pela área do projeto
select app.politicas_escrita('projetos', 'app.pode_area(area)', 'app.e_gestao()');
select app.politicas_escrita(t, 'app.pode_area_projeto(projeto_id)') from unnest(array[
  'projeto_membros', 'projeto_etapas', 'entregas', 'projeto_registros', 'projeto_parceiros']) t;

-- Tarefas: as próprias (ou do projeto da área); qualquer integrante cria tarefas
create policy tarefas_insert on public.tarefas for insert to authenticated with check (app.pode_editar() and created_by = auth.uid());
create policy tarefas_update on public.tarefas for update to authenticated using (app.pode_alterar_tarefa(id)) with check (app.pode_editar());
create policy tarefas_delete on public.tarefas for delete to authenticated using (app.e_gestao() or created_by = auth.uid());
select app.politicas_escrita(t, 'app.pode_alterar_tarefa(tarefa_id)') from unnest(array['tarefa_colaboradores', 'tarefa_dependencias']) t;
create policy tarefa_comentarios_insert on public.tarefa_comentarios for insert to authenticated with check (app.pode_editar() and autor_id = auth.uid());
create policy tarefa_comentarios_delete on public.tarefa_comentarios for delete to authenticated using (app.e_gestao() or autor_id = auth.uid());

-- Agenda semanal: cada integrante a sua
select app.politicas_escrita('agenda_semanal', 'app.e_gestao() or (app.pode_editar() and membro_id = app.membro_atual())');

-- Indicadores manuais: qualquer integrante registra; apaga a presidência ou quem criou
select app.politicas_escrita('indicadores_manuais', 'app.pode_editar()', 'app.e_gestao() or created_by = auth.uid()');

-- Leitura dos novos módulos
create policy prospeccao_select on public.prospeccao for select to authenticated using (app.pode_area('relacoes_internas'));
create policy cidades_atuacao_select on public.cidades_atuacao for select to authenticated using (app.pode_ler());
create policy redes_registros_select on public.redes_registros for select to authenticated using (app.pode_ler());
create policy whatsapp_mensagens_select on public.whatsapp_mensagens for select to authenticated using (app.pode_editar());
create policy agenda_semanal_select on public.agenda_semanal for select to authenticated using (app.pode_ler());
create policy contas_oficiais_select on public.contas_oficiais for select to authenticated using (app.pode_editar());
create policy indicadores_manuais_select on public.indicadores_manuais for select to authenticated using (app.pode_ler());
create policy acessos_previstos_select on public.acessos_previstos for select to authenticated using (app.e_gestao());

-- Storage: documentos só pela presidência
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'objects') then
    execute 'drop policy if exists documentos_objetos_insert on storage.objects';
    execute $p$create policy documentos_objetos_insert on storage.objects for insert to authenticated
      with check (bucket_id = 'documentos' and app.e_gestao())$p$;
  end if;
end $$;

grant execute on all functions in schema app to authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on function public.indicadores_painel(date, date), public.series_mensais(int), public.distribuicoes_associadas(),
  public.indicadores_jornada(date, date, int), public.indicadores_operacionais(date, date), public.atividade_recente(int),
  public.busca_global(text), public.anonimizar_associada(uuid), public.gerar_lembretes_prazos(),
  public.gerar_tarefa_de_encaminhamento(uuid), public.pode_ver_dados_pessoais(uuid) to authenticated;
