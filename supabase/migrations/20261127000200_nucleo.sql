-- =====================================================================
-- CMEC Jovem Hub — 0002 Núcleo administrativo
-- Equipe, associadas, jornada, projetos e tarefas.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Equipe e governança
-- ---------------------------------------------------------------------
create type public.situacao_membro as enum ('ativa', 'licenciada', 'encerrada');

create table public.membros_equipe (
  id                 uuid primary key default gen_random_uuid(),
  perfil_id          uuid unique references public.perfis(id) on delete set null,
  nome               text not null check (length(trim(nome)) > 0),
  email              text,
  cargo              text not null,
  area_atuacao       text,
  responsabilidades  text,
  data_inicio        date,
  data_fim           date,
  situacao           public.situacao_membro not null default 'ativa',
  sucessora_id       uuid references public.membros_equipe(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid default auth.uid(),
  updated_by         uuid,
  check (data_fim is null or data_inicio is null or data_fim >= data_inicio)
);
select app.anexar_gatilhos_padrao('public.membros_equipe');

create table public.mandatos (
  id          uuid primary key default gen_random_uuid(),
  membro_id   uuid not null references public.membros_equipe(id) on delete restrict,
  cargo       text not null,
  inicio      date,
  fim         date,
  observacao  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (fim is null or inicio is null or fim >= inicio)
);
select app.anexar_gatilhos_padrao('public.mandatos');

-- Integrante vinculada à usuária autenticada.
create or replace function app.membro_atual()
returns uuid language sql stable security definer set search_path = '' as $$
  select m.id from public.membros_equipe m where m.perfil_id = auth.uid() limit 1
$$;
grant execute on function app.membro_atual() to authenticated;

-- ---------------------------------------------------------------------
-- Associadas
-- ---------------------------------------------------------------------
create table public.status_associada (
  id                uuid primary key default gen_random_uuid(),
  codigo            text not null unique,
  nome              text not null,
  ordem             int not null,
  conta_como_ativa  boolean not null default false,
  ativo             boolean not null default true
);

create table public.etapas_jornada (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null unique,
  descricao  text,
  ordem      int not null unique,
  ativo      boolean not null default true
);

create table public.associadas (
  id                         uuid primary key default gen_random_uuid(),
  nome_completo              text not null check (length(trim(nome_completo)) > 1),
  nome_preferencia           text,
  cidade                     text,
  estado                     text default 'SP',
  instituicao_ensino         text,
  curso                      text,
  etapa_formacao             text,
  area_interesse             text,
  interesses_desenvolvimento text,
  experiencia_empreendedorismo text,
  experiencia_lideranca      text,
  data_entrada               date,
  origem_contato             text,
  publico_menor              boolean not null default false, -- participa de iniciativa para menores (15–18)
  responsavel_id             uuid references public.membros_equipe(id) on delete set null,
  status_id                  uuid not null references public.status_associada(id),
  etapa_id                   uuid references public.etapas_jornada(id),
  etapa_desde                timestamptz,
  proxima_acao               text,
  proxima_acao_em            date,
  ultimo_acompanhamento_em   timestamptz,
  arquivada_em               timestamptz,
  anonimizada_em             timestamptz,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  created_by                 uuid default auth.uid(),
  updated_by                 uuid
);
create index associadas_status_idx on public.associadas (status_id) where arquivada_em is null;
create index associadas_etapa_idx on public.associadas (etapa_id) where arquivada_em is null;
create index associadas_responsavel_idx on public.associadas (responsavel_id);
create index associadas_cidade_idx on public.associadas (lower(cidade));
create index associadas_entrada_idx on public.associadas (data_entrada);
create index associadas_nome_idx on public.associadas (lower(nome_completo));
select app.anexar_gatilhos_padrao('public.associadas');

-- Dados pessoais separados, com acesso mais restrito (LGPD / proteção de menores).
create table public.associadas_dados_pessoais (
  associada_id                  uuid primary key references public.associadas(id) on delete cascade,
  email                         text,
  telefone                      text,
  data_nascimento               date check (data_nascimento is null or data_nascimento > date '1900-01-01'),
  observacoes_administrativas   text,
  consentimento_comunicacao     boolean not null default false,
  consentimento_uso_imagem      boolean not null default false,
  autorizacao_responsavel_legal boolean not null default false,
  consentimentos_registrados_em timestamptz,
  updated_at                    timestamptz not null default now(),
  updated_by                    uuid
);
create index associadas_dp_email_idx on public.associadas_dados_pessoais (lower(email));
select app.anexar_gatilhos_padrao('public.associadas_dados_pessoais');

-- Faixa etária calculada (nunca armazenada).
create or replace function app.faixa_etaria(nascimento date)
returns text language sql stable set search_path = '' as $$
  select case
    when nascimento is null then 'Não informada'
    when date_part('year', age(app.hoje(), nascimento)) < 15 then 'Abaixo de 15'
    when date_part('year', age(app.hoje(), nascimento)) <= 18 then '15 a 18'
    when date_part('year', age(app.hoje(), nascimento)) <= 24 then '19 a 24'
    else '25 ou mais'
  end
$$;

-- Indica se a associada é menor de idade (por data de nascimento ou marcação de público).
create or replace function app.associada_menor(p_associada uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(a.publico_menor, false)
      or coalesce(date_part('year', age(app.hoje(), dp.data_nascimento)) < 18, false)
    from public.associadas a
    left join public.associadas_dados_pessoais dp on dp.associada_id = a.id
   where a.id = p_associada
$$;

-- Quem pode ver dados pessoais / acompanhamento de uma associada específica.
create or replace function app.pode_ver_pessoais(p_associada uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select app.pode_editar() and (
    app.e_gestao()
    or not app.associada_menor(p_associada)
    or exists (select 1 from public.associadas a
                where a.id = p_associada and a.responsavel_id = app.membro_atual())
  )
$$;
grant execute on all functions in schema app to authenticated;

-- Histórico da jornada (preenchido automaticamente).
create table public.jornada_historico (
  id                 bigint generated always as identity primary key,
  associada_id       uuid not null references public.associadas(id) on delete cascade,
  etapa_anterior_id  uuid references public.etapas_jornada(id),
  etapa_nova_id      uuid references public.etapas_jornada(id),
  observacao         text,
  movido_por         uuid default auth.uid(),
  movido_em          timestamptz not null default now()
);
create index jornada_historico_associada_idx on public.jornada_historico (associada_id, movido_em desc);
create index jornada_historico_movido_idx on public.jornada_historico (movido_em);

create or replace function app.associadas_regras()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Alteração de status: gestão ou responsável pelo acompanhamento.
  if tg_op = 'UPDATE' and new.status_id is distinct from old.status_id and auth.uid() is not null then
    if not (app.e_gestao() or coalesce(old.responsavel_id = app.membro_atual(), false)) then
      raise exception 'Somente a presidência, a vice-presidência ou a responsável pelo acompanhamento podem alterar o status.'
        using errcode = '42501';
    end if;
  end if;

  if tg_op = 'INSERT' then
    if new.etapa_id is not null then new.etapa_desde := coalesce(new.etapa_desde, now()); end if;
  elsif new.etapa_id is distinct from old.etapa_id then
    new.etapa_desde := now();
  end if;
  return new;
end $$;
create trigger trg_associadas_regras before insert or update on public.associadas
  for each row execute function app.associadas_regras();

create or replace function app.associadas_historico_jornada()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (tg_op = 'INSERT' and new.etapa_id is not null)
     or (tg_op = 'UPDATE' and new.etapa_id is distinct from old.etapa_id) then
    insert into public.jornada_historico (associada_id, etapa_anterior_id, etapa_nova_id, movido_por)
    values (new.id, case when tg_op = 'UPDATE' then old.etapa_id end, new.etapa_id, auth.uid());
  end if;
  return new;
end $$;
create trigger trg_associadas_historico after insert or update on public.associadas
  for each row execute function app.associadas_historico_jornada();

-- Registros de acompanhamento.
create table public.acompanhamentos (
  id              uuid primary key default gen_random_uuid(),
  associada_id    uuid not null references public.associadas(id) on delete cascade,
  data            timestamptz not null default now(),
  tipo            text not null default 'contato'
                  check (tipo in ('contato', 'reuniao', 'mensagem', 'integracao', 'orientacao', 'outro')),
  resumo          text not null check (length(trim(resumo)) > 0),
  proxima_acao    text,
  proxima_acao_em date,
  registrado_por  uuid default auth.uid(),
  created_at      timestamptz not null default now()
);
create index acompanhamentos_associada_idx on public.acompanhamentos (associada_id, data desc);
select app.anexar_gatilhos_padrao('public.acompanhamentos', false);

create or replace function app.acompanhamento_atualiza_associada()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.associadas
     set ultimo_acompanhamento_em = greatest(coalesce(ultimo_acompanhamento_em, new.data), new.data),
         proxima_acao = coalesce(new.proxima_acao, proxima_acao),
         proxima_acao_em = coalesce(new.proxima_acao_em, proxima_acao_em)
   where id = new.associada_id;
  return new;
end $$;
create trigger trg_acompanhamentos_associada after insert on public.acompanhamentos
  for each row execute function app.acompanhamento_atualiza_associada();

-- ---------------------------------------------------------------------
-- Projetos
-- ---------------------------------------------------------------------
create type public.projeto_status as enum ('planejamento', 'em_preparacao', 'ativo', 'pausado', 'concluido', 'cancelado');
create type public.prioridade as enum ('baixa', 'media', 'alta', 'urgente');

create table public.projetos (
  id                       uuid primary key default gen_random_uuid(),
  nome                     text not null unique check (length(trim(nome)) > 1),
  descricao                text,
  objetivo                 text,
  publico_alvo             text,
  responsavel_id           uuid references public.membros_equipe(id) on delete set null,
  data_inicio              date,
  data_prevista_conclusao  date,
  data_conclusao           date,
  status                   public.projeto_status not null default 'planejamento',
  prioridade               public.prioridade not null default 'media',
  orcamento_previsto       numeric(12, 2) check (orcamento_previsto is null or orcamento_previsto >= 0),
  indicadores              text,
  resultados               text,
  observacoes              text,
  situacao_manual          text check (situacao_manual in ('no_prazo', 'atencao', 'em_risco')),
  situacao_justificativa   text,
  registro_inicial         boolean not null default false, -- criado a partir do planejamento inicial
  arquivado_em             timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  created_by               uuid default auth.uid(),
  updated_by               uuid,
  check (data_prevista_conclusao is null or data_inicio is null or data_prevista_conclusao >= data_inicio),
  check (situacao_manual is null or situacao_justificativa is not null)
);
create index projetos_status_idx on public.projetos (status);
select app.anexar_gatilhos_padrao('public.projetos');

create table public.projeto_membros (
  projeto_id  uuid not null references public.projetos(id) on delete cascade,
  membro_id   uuid not null references public.membros_equipe(id) on delete cascade,
  funcao      text,
  primary key (projeto_id, membro_id)
);

-- Participação de associadas em projetos/programas.
create table public.projeto_participantes (
  projeto_id    uuid not null references public.projetos(id) on delete restrict,
  associada_id  uuid not null references public.associadas(id) on delete restrict,
  funcao        text not null default 'participante' check (funcao in ('participante', 'voluntaria', 'coordenadora', 'lideranca')),
  desde         date not null default app.hoje(),
  ate           date,
  created_at    timestamptz not null default now(),
  primary key (projeto_id, associada_id)
);
create index projeto_participantes_associada_idx on public.projeto_participantes (associada_id);

create or replace function app.e_membro_projeto(p_projeto uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projetos p where p.id = p_projeto and p.responsavel_id = app.membro_atual())
      or exists (select 1 from public.projeto_membros pm where pm.projeto_id = p_projeto and pm.membro_id = app.membro_atual())
$$;
grant execute on function app.e_membro_projeto(uuid) to authenticated;

create table public.projeto_etapas (
  id           uuid primary key default gen_random_uuid(),
  projeto_id   uuid not null references public.projetos(id) on delete cascade,
  nome         text not null,
  ordem        int not null default 0,
  prazo        date,
  concluida_em timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index projeto_etapas_projeto_idx on public.projeto_etapas (projeto_id, ordem);
select app.anexar_gatilhos_padrao('public.projeto_etapas');

create table public.entregas (
  id           uuid primary key default gen_random_uuid(),
  projeto_id   uuid not null references public.projetos(id) on delete cascade,
  titulo       text not null,
  obrigatoria  boolean not null default true,
  prazo        date,
  concluida_em timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index entregas_projeto_idx on public.entregas (projeto_id);
select app.anexar_gatilhos_padrao('public.entregas');

-- Riscos, impedimentos e decisões registradas no projeto.
create table public.projeto_registros (
  id          uuid primary key default gen_random_uuid(),
  projeto_id  uuid not null references public.projetos(id) on delete cascade,
  tipo        text not null check (tipo in ('risco', 'impedimento', 'decisao', 'resultado', 'nota')),
  descricao   text not null,
  resolvido_em timestamptz,
  autor_id    uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
create index projeto_registros_projeto_idx on public.projeto_registros (projeto_id, created_at desc);
select app.anexar_gatilhos_padrao('public.projeto_registros', false);

-- Projeto não pode ser concluído com entregas obrigatórias pendentes.
create or replace function app.projetos_regras()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'concluido' and (tg_op = 'INSERT' or old.status <> 'concluido') then
    if exists (select 1 from public.entregas e
                where e.projeto_id = new.id and e.obrigatoria and e.concluida_em is null) then
      raise exception 'O projeto possui entregas obrigatórias pendentes e não pode ser concluído.'
        using errcode = 'P0001';
    end if;
    new.data_conclusao := coalesce(new.data_conclusao, app.hoje());
  elsif new.status <> 'concluido' then
    new.data_conclusao := null;
  end if;
  return new;
end $$;
create trigger trg_projetos_regras before insert or update on public.projetos
  for each row execute function app.projetos_regras();

-- ---------------------------------------------------------------------
-- Tarefas
-- ---------------------------------------------------------------------
create type public.tarefa_status as enum ('a_fazer', 'em_andamento', 'aguardando_terceiros', 'bloqueada', 'concluida', 'cancelada');

create table public.tarefas (
  id              uuid primary key default gen_random_uuid(),
  titulo          text not null check (length(trim(titulo)) > 1),
  descricao       text,
  projeto_id      uuid references public.projetos(id) on delete set null,
  etapa_id        uuid references public.projeto_etapas(id) on delete set null,
  evento_id       uuid,  -- FK adicionada após criação de eventos
  associada_id    uuid references public.associadas(id) on delete set null,
  responsavel_id  uuid references public.membros_equipe(id) on delete set null,
  prioridade      public.prioridade not null default 'media',
  status          public.tarefa_status not null default 'a_fazer',
  prazo           date,
  concluida_em    timestamptz,
  impedimento     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid default auth.uid(),
  updated_by      uuid
);
create index tarefas_status_prazo_idx on public.tarefas (status, prazo);
create index tarefas_responsavel_idx on public.tarefas (responsavel_id);
create index tarefas_projeto_idx on public.tarefas (projeto_id);
select app.anexar_gatilhos_padrao('public.tarefas');

create table public.tarefa_colaboradores (
  tarefa_id  uuid not null references public.tarefas(id) on delete cascade,
  membro_id  uuid not null references public.membros_equipe(id) on delete cascade,
  primary key (tarefa_id, membro_id)
);

create table public.tarefa_dependencias (
  tarefa_id      uuid not null references public.tarefas(id) on delete cascade,
  depende_de_id  uuid not null references public.tarefas(id) on delete cascade,
  primary key (tarefa_id, depende_de_id),
  check (tarefa_id <> depende_de_id)
);

create table public.tarefa_comentarios (
  id         uuid primary key default gen_random_uuid(),
  tarefa_id  uuid not null references public.tarefas(id) on delete cascade,
  texto      text not null check (length(trim(texto)) > 0),
  autor_id   uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index tarefa_comentarios_tarefa_idx on public.tarefa_comentarios (tarefa_id, created_at);

-- Atraso: só quando não concluída/cancelada e com prazo vencido.
create or replace function app.tarefa_atrasada(p_status public.tarefa_status, p_prazo date)
returns boolean language sql stable set search_path = '' as $$
  select p_prazo is not null and p_prazo < app.hoje() and p_status not in ('concluida', 'cancelada')
$$;

create or replace function app.tarefas_regras()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'concluida' then
    if exists (select 1 from public.tarefa_dependencias d
                 join public.tarefas t on t.id = d.depende_de_id
                where d.tarefa_id = new.id and t.status not in ('concluida', 'cancelada')) then
      raise exception 'Esta tarefa depende de outras ainda não concluídas.' using errcode = 'P0001';
    end if;
    new.concluida_em := coalesce(new.concluida_em, now());
  else
    new.concluida_em := null;
  end if;
  if new.status = 'bloqueada' and coalesce(trim(new.impedimento), '') = '' then
    raise exception 'Informe o impedimento ao bloquear uma tarefa.' using errcode = 'P0001';
  end if;
  if new.etapa_id is not null and not exists (
       select 1 from public.projeto_etapas e where e.id = new.etapa_id and e.projeto_id is not distinct from new.projeto_id) then
    raise exception 'A etapa escolhida não pertence ao projeto da tarefa.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger trg_tarefas_regras before insert or update on public.tarefas
  for each row execute function app.tarefas_regras();

-- Impede ciclos de dependência.
create or replace function app.tarefa_dependencias_sem_ciclo()
returns trigger language plpgsql set search_path = '' as $$
begin
  if exists (
    with recursive cadeia(id) as (
      select new.depende_de_id
      union
      select d.depende_de_id from public.tarefa_dependencias d join cadeia c on d.tarefa_id = c.id
    ) select 1 from cadeia where id = new.tarefa_id
  ) then
    raise exception 'Dependência criaria um ciclo entre tarefas.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger trg_tarefa_dependencias_ciclo before insert or update on public.tarefa_dependencias
  for each row execute function app.tarefa_dependencias_sem_ciclo();
