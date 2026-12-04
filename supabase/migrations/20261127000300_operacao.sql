-- =====================================================================
-- CMEC Jovem Hub — 0003 Operação institucional
-- Eventos, trilhas, oportunidades, parcerias, comunicação, documentos,
-- reuniões/decisões e notificações.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Eventos
-- ---------------------------------------------------------------------
create type public.evento_formato as enum ('presencial', 'virtual', 'hibrido');
create type public.evento_status as enum ('planejado', 'confirmado', 'realizado', 'cancelado');

create table public.eventos (
  id                     uuid primary key default gen_random_uuid(),
  nome                   text not null check (length(trim(nome)) > 1),
  descricao              text,
  categoria              text not null default 'encontro'
                         check (categoria in ('reuniao', 'encontro', 'capacitacao', 'visita', 'palestra', 'networking', 'institucional', 'outro')),
  inicio                 timestamptz not null,
  fim                    timestamptz,
  local                  text,
  formato                public.evento_formato not null default 'presencial',
  responsavel_id         uuid references public.membros_equipe(id) on delete set null,
  projeto_id             uuid references public.projetos(id) on delete set null,
  publico_alvo           text,
  capacidade             int check (capacidade is null or capacidade > 0),
  link_inscricao         text check (link_inscricao is null or link_inscricao ~* '^https?://'),
  status                 public.evento_status not null default 'planejado',
  materiais_necessarios  text,
  resultados_esperados   text,
  custo_registrado       numeric(12, 2) check (custo_registrado is null or custo_registrado >= 0),
  -- Pós-evento (registro manual; números de presença vêm de evento_participantes)
  participantes_externos int check (participantes_externos is null or participantes_externos >= 0),
  perfil_publico         text,
  conteudo_apresentado   text,
  resultados_alcancados  text,
  encaminhamentos        text,
  materiais_produzidos   text,
  feedback_agregado      text,
  proximas_acoes         text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  created_by             uuid default auth.uid(),
  updated_by             uuid,
  check (fim is null or fim >= inicio)
);
create index eventos_inicio_idx on public.eventos (inicio);
create index eventos_projeto_idx on public.eventos (projeto_id);
select app.anexar_gatilhos_padrao('public.eventos');

alter table public.tarefas
  add constraint tarefas_evento_fk foreign key (evento_id) references public.eventos(id) on delete set null;

create or replace function app.eventos_regras()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'realizado' and new.inicio > now() then
    raise exception 'Um evento só pode ser marcado como realizado após seu início.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger trg_eventos_regras before insert or update on public.eventos
  for each row execute function app.eventos_regras();

create table public.evento_participantes (
  evento_id     uuid not null references public.eventos(id) on delete cascade,
  associada_id  uuid not null references public.associadas(id) on delete restrict,
  inscrita      boolean not null default true,
  presente      boolean not null default false,
  registrado_em timestamptz not null default now(),
  primary key (evento_id, associada_id)
);
create index evento_participantes_associada_idx on public.evento_participantes (associada_id);

-- Presença só pode ser registrada depois que o evento começou.
create or replace function app.evento_participantes_regras()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.presente and exists (select 1 from public.eventos e where e.id = new.evento_id and e.inicio > now()) then
    raise exception 'A presença só pode ser registrada após o início do evento.' using errcode = 'P0001';
  end if;
  if new.presente and exists (select 1 from public.eventos e where e.id = new.evento_id and e.status = 'cancelado') then
    raise exception 'Não é possível registrar presença em evento cancelado.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger trg_evento_participantes_regras before insert or update on public.evento_participantes
  for each row execute function app.evento_participantes_regras();

-- Convidadas, palestrantes e pessoas externas (não associadas).
create table public.evento_convidados (
  id           uuid primary key default gen_random_uuid(),
  evento_id    uuid not null references public.eventos(id) on delete cascade,
  nome         text not null,
  papel        text not null default 'palestrante' check (papel in ('palestrante', 'convidada', 'mediadora', 'organizacao', 'outro')),
  organizacao  text,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Trilhas e capacitações
-- ---------------------------------------------------------------------
create type public.trilha_status as enum ('planejamento', 'inscricoes_abertas', 'em_andamento', 'concluida', 'cancelada');
create type public.inscricao_status as enum ('inscrita', 'em_andamento', 'concluida', 'desistente');

create table public.trilhas (
  id                   uuid primary key default gen_random_uuid(),
  nome                 text not null unique,
  objetivo             text,
  descricao            text,
  publico_alvo         text,
  competencias         text,
  responsavel_id       uuid references public.membros_equipe(id) on delete set null,
  projeto_id           uuid references public.projetos(id) on delete set null,
  criterios_conclusao  text,
  status               public.trilha_status not null default 'planejamento',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid default auth.uid(),
  updated_by           uuid
);
select app.anexar_gatilhos_padrao('public.trilhas');

create table public.trilha_modulos (
  id          uuid primary key default gen_random_uuid(),
  trilha_id   uuid not null references public.trilhas(id) on delete cascade,
  titulo      text not null,
  descricao   text,
  materiais   text,
  ordem       int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index trilha_modulos_trilha_idx on public.trilha_modulos (trilha_id, ordem);
select app.anexar_gatilhos_padrao('public.trilha_modulos');

create table public.trilha_inscricoes (
  id            uuid primary key default gen_random_uuid(),
  trilha_id     uuid not null references public.trilhas(id) on delete cascade,
  associada_id  uuid not null references public.associadas(id) on delete restrict,
  status        public.inscricao_status not null default 'inscrita',
  inscrita_em   timestamptz not null default now(),
  concluida_em  timestamptz,
  unique (trilha_id, associada_id),
  check ((status = 'concluida') = (concluida_em is not null))
);
create index trilha_inscricoes_associada_idx on public.trilha_inscricoes (associada_id);
select app.anexar_gatilhos_padrao('public.trilha_inscricoes', false);

create table public.trilha_modulo_registros (
  inscricao_id  uuid not null references public.trilha_inscricoes(id) on delete cascade,
  modulo_id     uuid not null references public.trilha_modulos(id) on delete cascade,
  presente      boolean not null default false,
  concluido_em  timestamptz,
  primary key (inscricao_id, modulo_id)
);

-- Conclusão exige critérios: todos os módulos da trilha concluídos.
create or replace function app.trilha_inscricoes_regras()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_total int; v_concluidos int;
begin
  if new.status = 'concluida' and (tg_op = 'INSERT' or old.status <> 'concluida') then
    select count(*) into v_total from public.trilha_modulos m where m.trilha_id = new.trilha_id;
    select count(*) into v_concluidos from public.trilha_modulo_registros r
      join public.trilha_modulos m on m.id = r.modulo_id
     where r.inscricao_id = new.id and r.concluido_em is not null and m.trilha_id = new.trilha_id;
    if v_total = 0 then
      raise exception 'A trilha não possui módulos cadastrados; defina os critérios antes de registrar conclusões.' using errcode = 'P0001';
    end if;
    if v_concluidos < v_total then
      raise exception 'Conclusão não permitida: % de % módulos concluídos.', v_concluidos, v_total using errcode = 'P0001';
    end if;
    new.concluida_em := coalesce(new.concluida_em, now());
  elsif new.status <> 'concluida' then
    new.concluida_em := null;
  end if;
  return new;
end $$;
create trigger trg_trilha_inscricoes_regras before insert or update on public.trilha_inscricoes
  for each row execute function app.trilha_inscricoes_regras();

-- ---------------------------------------------------------------------
-- Oportunidades
-- ---------------------------------------------------------------------
create type public.oportunidade_status as enum ('rascunho', 'aberta', 'encerrada', 'cancelada');

create table public.oportunidades (
  id                     uuid primary key default gen_random_uuid(),
  titulo                 text not null check (length(trim(titulo)) > 1),
  descricao              text,
  categoria              text not null default 'outro'
                         check (categoria in ('evento', 'curso', 'capacitacao', 'mentoria', 'networking', 'visita', 'programa',
                                              'empreendedorismo', 'processo_seletivo', 'bolsa', 'institucional', 'outro')),
  publico_elegivel       text,
  organizacao            text,
  publicada_em           date default app.hoje(),
  prazo                  date,
  link                   text check (link is null or link ~* '^https?://'),
  criterios_elegibilidade text,
  status                 public.oportunidade_status not null default 'rascunho',
  observacoes            text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  created_by             uuid default auth.uid(),
  updated_by             uuid
);
create index oportunidades_status_prazo_idx on public.oportunidades (status, prazo);
select app.anexar_gatilhos_padrao('public.oportunidades');

create table public.oportunidade_encaminhamentos (
  oportunidade_id  uuid not null references public.oportunidades(id) on delete cascade,
  associada_id     uuid not null references public.associadas(id) on delete restrict,
  encaminhada_em   timestamptz not null default now(),
  manifestou_interesse boolean,
  encaminhada_por  uuid default auth.uid(),
  primary key (oportunidade_id, associada_id)
);

-- ---------------------------------------------------------------------
-- Parcerias
-- ---------------------------------------------------------------------
create type public.parceria_etapa as enum ('identificado', 'primeiro_contato', 'em_conversa', 'proposta', 'negociacao',
                                           'confirmada', 'manutencao', 'encerrado');

create table public.parceiros (
  id                     uuid primary key default gen_random_uuid(),
  nome                   text not null check (length(trim(nome)) > 1),
  categoria              text not null default 'outros',
  contato_nome           text,
  contato_cargo          text,
  site                   text check (site is null or site ~* '^https?://'),
  cidade                 text,
  tipo_relacionamento    text,
  responsavel_id         uuid references public.membros_equipe(id) on delete set null,
  etapa                  public.parceria_etapa not null default 'identificado',
  evidencia_confirmacao  text,  -- obrigatória para parceria confirmada/em manutenção
  proxima_acao           text,
  proxima_acao_em        date,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  created_by             uuid default auth.uid(),
  updated_by             uuid,
  check (etapa not in ('confirmada', 'manutencao') or length(trim(coalesce(evidencia_confirmacao, ''))) > 0)
);
create index parceiros_etapa_idx on public.parceiros (etapa);
select app.anexar_gatilhos_padrao('public.parceiros');

create table public.parceiros_contatos (
  parceiro_id  uuid primary key references public.parceiros(id) on delete cascade,
  email        text,
  telefone     text,
  updated_at   timestamptz not null default now(),
  updated_by   uuid
);
select app.anexar_gatilhos_padrao('public.parceiros_contatos');

create table public.parceiro_interacoes (
  id           uuid primary key default gen_random_uuid(),
  parceiro_id  uuid not null references public.parceiros(id) on delete cascade,
  data         date not null default app.hoje(),
  tipo         text not null default 'contato' check (tipo in ('contato', 'reuniao', 'email', 'proposta', 'evento', 'outro')),
  resumo       text not null,
  autor_id     uuid default auth.uid(),
  created_at   timestamptz not null default now()
);
create index parceiro_interacoes_parceiro_idx on public.parceiro_interacoes (parceiro_id, data desc);

create table public.projeto_parceiros (
  projeto_id   uuid not null references public.projetos(id) on delete cascade,
  parceiro_id  uuid not null references public.parceiros(id) on delete cascade,
  primary key (projeto_id, parceiro_id)
);

create table public.evento_parceiros (
  evento_id    uuid not null references public.eventos(id) on delete cascade,
  parceiro_id  uuid not null references public.parceiros(id) on delete cascade,
  primary key (evento_id, parceiro_id)
);

-- ---------------------------------------------------------------------
-- Comunicação (calendário editorial)
-- ---------------------------------------------------------------------
create type public.conteudo_status as enum ('ideia', 'planejamento', 'em_producao', 'em_revisao', 'aprovado', 'agendado', 'publicado', 'cancelado');

create table public.conteudos (
  id               uuid primary key default gen_random_uuid(),
  titulo           text not null check (length(trim(titulo)) > 1),
  objetivo         text,
  canal            text not null default 'instagram'
                   check (canal in ('instagram', 'tiktok', 'linkedin', 'facebook', 'whatsapp', 'email', 'outro')),
  formato          text,
  projeto_id       uuid references public.projetos(id) on delete set null,
  evento_id        uuid references public.eventos(id) on delete set null,
  publico_alvo     text,
  responsavel_id   uuid references public.membros_equipe(id) on delete set null,
  data_planejada   date,
  status           public.conteudo_status not null default 'ideia',
  texto            text,
  link_material    text check (link_material is null or link_material ~* '^https?://'),
  link_publicacao  text check (link_publicacao is null or link_publicacao ~* '^https?://'),
  resultados       text,  -- registro manual (sem integração automática)
  observacoes      text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid default auth.uid(),
  updated_by       uuid
);
create index conteudos_data_idx on public.conteudos (data_planejada);
select app.anexar_gatilhos_padrao('public.conteudos');

-- ---------------------------------------------------------------------
-- Documentos
-- ---------------------------------------------------------------------
create type public.classificacao_acesso as enum ('interno', 'restrito', 'confidencial');

create table public.documentos (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null check (length(trim(nome)) > 1),
  descricao      text,
  categoria      text not null default 'outros'
                 check (categoria in ('regimentos', 'institucionais', 'planejamento', 'projetos', 'atas', 'relatorios',
                                      'comunicacao', 'apresentacoes', 'formularios', 'modelos', 'outros')),
  url_externa    text check (url_externa is null or url_externa ~* '^https?://'),
  storage_path   text unique,
  projeto_id     uuid references public.projetos(id) on delete set null,
  evento_id      uuid references public.eventos(id) on delete set null,
  classificacao  public.classificacao_acesso not null default 'interno',
  enviado_por    uuid default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  updated_by     uuid,
  check (url_externa is not null or storage_path is not null)
);
create index documentos_categoria_idx on public.documentos (categoria);
select app.anexar_gatilhos_padrao('public.documentos');

create or replace function app.pode_ver_classificacao(c public.classificacao_acesso)
returns boolean language sql stable security definer set search_path = '' as $$
  select case c
    when 'interno' then app.pode_ler()
    when 'restrito' then app.pode_editar()
    when 'confidencial' then app.e_gestao()
  end
$$;
grant execute on function app.pode_ver_classificacao(public.classificacao_acesso) to authenticated;

-- ---------------------------------------------------------------------
-- Reuniões, decisões e encaminhamentos
-- ---------------------------------------------------------------------
create table public.reunioes (
  id          uuid primary key default gen_random_uuid(),
  titulo      text not null,
  data        timestamptz not null,
  pauta       text,
  resumo      text,
  projeto_id  uuid references public.projetos(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid default auth.uid(),
  updated_by  uuid
);
create index reunioes_data_idx on public.reunioes (data desc);
select app.anexar_gatilhos_padrao('public.reunioes');

create table public.reuniao_participantes (
  reuniao_id  uuid not null references public.reunioes(id) on delete cascade,
  membro_id   uuid not null references public.membros_equipe(id) on delete restrict,
  primary key (reuniao_id, membro_id)
);

create table public.decisoes (
  id          uuid primary key default gen_random_uuid(),
  reuniao_id  uuid not null references public.reunioes(id) on delete cascade,
  descricao   text not null,
  created_at  timestamptz not null default now()
);
select app.anexar_gatilhos_padrao('public.decisoes', false);

create table public.encaminhamentos (
  id              uuid primary key default gen_random_uuid(),
  reuniao_id      uuid not null references public.reunioes(id) on delete cascade,
  descricao       text not null,
  responsavel_id  uuid references public.membros_equipe(id) on delete set null,
  prazo           date,
  tarefa_id       uuid unique references public.tarefas(id) on delete set null,
  created_at      timestamptz not null default now()
);

-- Gera a tarefa vinculada a um encaminhamento (respeita RLS de quem chama).
create or replace function public.gerar_tarefa_de_encaminhamento(p_encaminhamento uuid)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_enc public.encaminhamentos%rowtype;
  v_reuniao public.reunioes%rowtype;
  v_tarefa uuid;
begin
  select * into v_enc from public.encaminhamentos where id = p_encaminhamento for update;
  if not found then raise exception 'Encaminhamento não encontrado.'; end if;
  if v_enc.tarefa_id is not null then return v_enc.tarefa_id; end if;
  select * into v_reuniao from public.reunioes where id = v_enc.reuniao_id;
  insert into public.tarefas (titulo, descricao, projeto_id, responsavel_id, prazo)
  values (left(v_enc.descricao, 200),
          'Encaminhamento da reunião "' || v_reuniao.titulo || '" de ' || to_char(v_reuniao.data at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') || '.',
          v_reuniao.projeto_id, v_enc.responsavel_id, v_enc.prazo)
  returning id into v_tarefa;
  update public.encaminhamentos set tarefa_id = v_tarefa where id = p_encaminhamento;
  return v_tarefa;
end $$;

-- ---------------------------------------------------------------------
-- Notificações internas
-- ---------------------------------------------------------------------
create table public.notificacoes (
  id          uuid primary key default gen_random_uuid(),
  perfil_id   uuid not null references public.perfis(id) on delete cascade,
  tipo        text not null,
  titulo      text not null,
  link        text,
  chave       text not null,  -- evita notificações repetidas
  lida_em     timestamptz,
  created_at  timestamptz not null default now(),
  unique (perfil_id, chave)
);
create index notificacoes_perfil_idx on public.notificacoes (perfil_id, lida_em, created_at desc);

create or replace function app.notificar(p_membro uuid, p_tipo text, p_titulo text, p_link text, p_chave text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_perfil uuid;
begin
  select perfil_id into v_perfil from public.membros_equipe where id = p_membro;
  if v_perfil is null or v_perfil = auth.uid() then return; end if;
  insert into public.notificacoes (perfil_id, tipo, titulo, link, chave)
  values (v_perfil, p_tipo, p_titulo, p_link, p_chave)
  on conflict (perfil_id, chave) do nothing;
end $$;

create or replace function app.tarefas_notificar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.responsavel_id is not null and (tg_op = 'INSERT' or new.responsavel_id is distinct from old.responsavel_id) then
    perform app.notificar(new.responsavel_id, 'tarefa_atribuida', 'Tarefa atribuída a você: ' || new.titulo,
                          '/tarefas?tarefa=' || new.id, 'tarefa_atribuida:' || new.id || ':' || new.responsavel_id);
  end if;
  return new;
end $$;
create trigger trg_tarefas_notificar after insert or update on public.tarefas
  for each row execute function app.tarefas_notificar();

create or replace function app.encaminhamentos_notificar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.responsavel_id is not null and (tg_op = 'INSERT' or new.responsavel_id is distinct from old.responsavel_id) then
    perform app.notificar(new.responsavel_id, 'encaminhamento', 'Novo encaminhamento de reunião: ' || left(new.descricao, 120),
                          '/reunioes/' || new.reuniao_id, 'encaminhamento:' || new.id || ':' || new.responsavel_id);
  end if;
  return new;
end $$;
create trigger trg_encaminhamentos_notificar after insert or update on public.encaminhamentos
  for each row execute function app.encaminhamentos_notificar();

-- Lembretes de prazo (idempotente: pode ser chamado a cada acesso ou por agendamento).
create or replace function public.gerar_lembretes_prazos()
returns int language plpgsql security definer set search_path = '' as $$
declare v_count int := 0; v_membro uuid := app.membro_atual(); v_n int;
begin
  if v_membro is null then return 0; end if;
  insert into public.notificacoes (perfil_id, tipo, titulo, link, chave)
  select auth.uid(),
         case when t.prazo < app.hoje() then 'tarefa_atrasada' else 'prazo_proximo' end,
         case when t.prazo < app.hoje() then 'Tarefa atrasada: ' else 'Prazo próximo: ' end || t.titulo,
         '/tarefas?tarefa=' || t.id,
         (case when t.prazo < app.hoje() then 'atrasada:' else 'prazo:' end) || t.id || ':' || t.prazo
    from public.tarefas t
   where t.responsavel_id = v_membro
     and t.status not in ('concluida', 'cancelada')
     and t.prazo is not null
     and t.prazo <= app.hoje() + 2
  on conflict (perfil_id, chave) do nothing;
  get diagnostics v_n = row_count; v_count := v_count + v_n;
  return v_count;
end $$;
