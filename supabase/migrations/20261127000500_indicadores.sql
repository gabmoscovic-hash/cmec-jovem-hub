-- =====================================================================
-- CMEC Jovem Hub — 0005 Visões, indicadores, busca e atividade
-- Todas as métricas são calculadas a partir dos registros; nada é
-- armazenado como valor permanente.
-- =====================================================================

-- Tarefas com indicação de atraso.
create view public.v_tarefas with (security_invoker = true) as
select t.*,
       app.tarefa_atrasada(t.status, t.prazo) as atrasada,
       p.nome as projeto_nome,
       m.nome as responsavel_nome
  from public.tarefas t
  left join public.projetos p on p.id = t.projeto_id
  left join public.membros_equipe m on m.id = t.responsavel_id;

-- Progresso calculado do projeto: tarefas concluídas / tarefas aplicáveis
-- (canceladas não contam). Limitado a 99% enquanto houver entrega obrigatória pendente.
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

-- Oportunidades com situação atual (prazo encerrado ≠ oportunidade vigente).
create view public.v_oportunidades with (security_invoker = true) as
select o.*,
       case
         when o.status = 'aberta' and o.prazo is not null and o.prazo < app.hoje() then 'prazo_encerrado'
         else o.status::text
       end as situacao_atual,
       (select count(*) from public.oportunidade_encaminhamentos e where e.oportunidade_id = o.id) as encaminhamentos
  from public.oportunidades o;

-- Eventos com contagens: inscrições, presenças e participantes únicas.
create view public.v_eventos with (security_invoker = true) as
select e.*,
       m.nome as responsavel_nome,
       p.nome as projeto_nome,
       (select count(*) from public.evento_participantes ep where ep.evento_id = e.id and ep.inscrita) as inscritas,
       (select count(*) from public.evento_participantes ep where ep.evento_id = e.id and ep.presente) as presentes
  from public.eventos e
  left join public.membros_equipe m on m.id = e.responsavel_id
  left join public.projetos p on p.id = e.projeto_id;

grant select on public.v_tarefas, public.v_projetos, public.v_oportunidades, public.v_eventos to authenticated;

-- ---------------------------------------------------------------------
-- Indicadores do painel (agregados — acessíveis a qualquer papel de leitura)
-- Definições:
--   associadas_ativas     = não arquivadas cujo status "conta como ativa"
--   associadas_cadastradas= não arquivadas (todas as situações)
--   novas_no_periodo      = data de entrada (ou de cadastro, se ausente) no período
--   em_integracao         = status com código 'em_integracao'
--   participacoes         = presenças registradas em eventos iniciados no período
--   participantes_unicas  = associadas distintas com presença no período
-- ---------------------------------------------------------------------
create or replace function public.indicadores_painel(p_inicio date, p_fim date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if not app.pode_ler() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select jsonb_build_object(
    'associadas_ativas', (select count(*) from public.associadas a join public.status_associada s on s.id = a.status_id
                           where a.arquivada_em is null and s.conta_como_ativa),
    'associadas_cadastradas', (select count(*) from public.associadas a where a.arquivada_em is null),
    'novas_no_periodo', (select count(*) from public.associadas a
                          where coalesce(a.data_entrada, (a.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim),
    'em_integracao', (select count(*) from public.associadas a join public.status_associada s on s.id = a.status_id
                       where a.arquivada_em is null and s.codigo = 'em_integracao'),
    'projetos_ativos', (select count(*) from public.projetos where status = 'ativo' and arquivado_em is null),
    'tarefas_pendentes', (select count(*) from public.tarefas where status not in ('concluida', 'cancelada')),
    'tarefas_atrasadas', (select count(*) from public.tarefas where app.tarefa_atrasada(status, prazo)),
    'tarefas_sem_responsavel', (select count(*) from public.tarefas where responsavel_id is null and status not in ('concluida', 'cancelada')),
    'proximos_eventos', (select count(*) from public.eventos where inicio >= now() and inicio < now() + interval '30 days' and status <> 'cancelado'),
    'participacoes', (select count(*) from public.evento_participantes ep join public.eventos e on e.id = ep.evento_id
                       where ep.presente and (e.inicio at time zone 'America/Sao_Paulo')::date between p_inicio and p_fim),
    'participantes_unicas', (select count(distinct ep.associada_id) from public.evento_participantes ep join public.eventos e on e.id = ep.evento_id
                       where ep.presente and (e.inicio at time zone 'America/Sao_Paulo')::date between p_inicio and p_fim)
  ) into r;
  return r;
end $$;

-- Séries mensais para gráficos de evolução.
create or replace function public.series_mensais(p_meses int default 12)
returns table (mes date, novas_associadas bigint, participacoes bigint, participantes_unicas bigint, tarefas_concluidas bigint, eventos_realizados bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.pode_ler() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return query
  with meses as (
    select generate_series(date_trunc('month', app.hoje()) - make_interval(months => greatest(p_meses, 1) - 1),
                           date_trunc('month', app.hoje()), interval '1 month')::date as mes
  )
  select m.mes,
    (select count(*) from public.associadas a
      where date_trunc('month', coalesce(a.data_entrada, (a.created_at at time zone 'America/Sao_Paulo')::date))::date = m.mes),
    (select count(*) from public.evento_participantes ep join public.eventos e on e.id = ep.evento_id
      where ep.presente and date_trunc('month', e.inicio at time zone 'America/Sao_Paulo')::date = m.mes),
    (select count(distinct ep.associada_id) from public.evento_participantes ep join public.eventos e on e.id = ep.evento_id
      where ep.presente and date_trunc('month', e.inicio at time zone 'America/Sao_Paulo')::date = m.mes),
    (select count(*) from public.tarefas t
      where t.status = 'concluida' and date_trunc('month', t.concluida_em at time zone 'America/Sao_Paulo')::date = m.mes),
    (select count(*) from public.eventos e
      where e.status = 'realizado' and date_trunc('month', e.inicio at time zone 'America/Sao_Paulo')::date = m.mes)
  from meses m order by m.mes;
end $$;

-- Distribuições agregadas do público (sem identificação individual).
create or replace function public.distribuicoes_associadas()
returns table (dimensao text, categoria text, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.pode_ler() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return query
  select 'status', s.nome, count(a.id) from public.status_associada s
    left join public.associadas a on a.status_id = s.id and a.arquivada_em is null
   group by s.nome, s.ordem
  union all
  select 'cidade', coalesce(nullif(trim(a.cidade), ''), 'Não informada'), count(*) from public.associadas a
   where a.arquivada_em is null group by 2
  union all
  select 'faixa_etaria', app.faixa_etaria(dp.data_nascimento), count(*) from public.associadas a
    left join public.associadas_dados_pessoais dp on dp.associada_id = a.id
   where a.arquivada_em is null group by 2
  union all
  select 'instituicao', coalesce(nullif(trim(a.instituicao_ensino), ''), 'Não informada'), count(*) from public.associadas a
   where a.arquivada_em is null group by 2;
end $$;

-- Indicadores da jornada.
create or replace function public.indicadores_jornada(p_inicio date, p_fim date, p_dias_sem_acompanhamento int default 30)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if not app.pode_ler() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select jsonb_build_object(
    'por_etapa', (select coalesce(jsonb_agg(x order by x.ordem), '[]') from (
        select e.id, e.nome, e.ordem,
               count(a.id) as total,
               round(avg(extract(epoch from (now() - a.etapa_desde)) / 86400)::numeric, 1) as dias_medios_na_etapa,
               count(a.id) filter (where a.ultimo_acompanhamento_em is null
                                     or a.ultimo_acompanhamento_em < now() - make_interval(days => p_dias_sem_acompanhamento)) as sem_acompanhamento_recente,
               count(a.id) filter (where a.proxima_acao_em is not null and a.proxima_acao_em < app.hoje()) as acoes_vencidas
          from public.etapas_jornada e
          left join public.associadas a on a.etapa_id = e.id and a.arquivada_em is null
         where e.ativo group by e.id, e.nome, e.ordem) x),
    'sem_etapa', (select count(*) from public.associadas where etapa_id is null and arquivada_em is null),
    'ingressaram', (select count(*) from public.associadas a
                     where coalesce(a.data_entrada, (a.created_at at time zone 'America/Sao_Paulo')::date) between p_inicio and p_fim),
    'avancaram', (select count(distinct h.associada_id) from public.jornada_historico h
                   join public.etapas_jornada en on en.id = h.etapa_nova_id
                   join public.etapas_jornada ea on ea.id = h.etapa_anterior_id
                  where en.ordem > ea.ordem and (h.movido_em at time zone 'America/Sao_Paulo')::date between p_inicio and p_fim),
    'movimentacoes', (select count(*) from public.jornada_historico h
                  where h.etapa_anterior_id is not null and (h.movido_em at time zone 'America/Sao_Paulo')::date between p_inicio and p_fim),
    'em_capacitacoes', (select count(distinct associada_id) from public.trilha_inscricoes),
    'concluiram_capacitacoes', (select count(distinct associada_id) from public.trilha_inscricoes where status = 'concluida'),
    'com_responsabilidades', (select count(distinct associada_id) from public.projeto_participantes
                               where funcao in ('coordenadora', 'lideranca') and (ate is null or ate >= app.hoje()))
  ) into r;
  return r;
end $$;

-- Indicadores operacionais e de participação por projeto.
create or replace function public.indicadores_operacionais(p_inicio date, p_fim date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if not app.pode_ler() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  select jsonb_build_object(
    'projetos_por_status', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from public.projetos where arquivado_em is null group by status) x),
    'projetos_concluidos_periodo', (select count(*) from public.projetos where status = 'concluido' and data_conclusao between p_inicio and p_fim),
    'entregas_concluidas_periodo', (select count(*) from public.entregas where (concluida_em at time zone 'America/Sao_Paulo')::date between p_inicio and p_fim),
    'tarefas_por_status', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(*) n from public.tarefas group by status) x),
    'tarefas_atrasadas', (select count(*) from public.tarefas where app.tarefa_atrasada(status, prazo)),
    'eventos_realizados_periodo', (select count(*) from public.eventos where status = 'realizado' and (inicio at time zone 'America/Sao_Paulo')::date between p_inicio and p_fim),
    'eventos_proximos', (select count(*) from public.eventos where inicio >= now() and status <> 'cancelado'),
    'parcerias_por_etapa', (select coalesce(jsonb_object_agg(etapa, n), '{}') from (select etapa, count(*) n from public.parceiros group by etapa) x),
    'parcerias_em_negociacao', (select count(*) from public.parceiros where etapa in ('em_conversa', 'proposta', 'negociacao')),
    'parcerias_confirmadas', (select count(*) from public.parceiros where etapa in ('confirmada', 'manutencao')),
    'oportunidades_vigentes', (select count(*) from public.oportunidades where status = 'aberta' and (prazo is null or prazo >= app.hoje())),
    'oportunidades_cadastradas_periodo', (select count(*) from public.oportunidades where publicada_em between p_inicio and p_fim),
    'conteudos_publicados_periodo', (select count(*) from public.conteudos where status = 'publicado' and data_planejada between p_inicio and p_fim),
    'inscricoes_trilhas', (select count(*) from public.trilha_inscricoes),
    'conclusoes_trilhas', (select count(*) from public.trilha_inscricoes where status = 'concluida'),
    'participacao_por_projeto', (select coalesce(jsonb_agg(x order by x.nome), '[]') from (
        select p.nome,
               (select count(*) from public.projeto_participantes pp where pp.projeto_id = p.id) as participantes_vinculadas,
               (select count(distinct ep.associada_id) from public.evento_participantes ep join public.eventos e on e.id = ep.evento_id
                 where e.projeto_id = p.id and ep.presente
                   and (e.inicio at time zone 'America/Sao_Paulo')::date between p_inicio and p_fim) as presentes_unicas_periodo
          from public.projetos p where p.arquivado_em is null) x)
  ) into r;
  return r;
end $$;

-- Atividade recente (sem valores de tabelas com dados pessoais).
create or replace function public.atividade_recente(p_limite int default 15)
returns table (id bigint, tabela text, registro_id text, acao text, campos_alterados text[], autor text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.pode_ler() then raise exception 'Sem permissão.' using errcode = '42501'; end if;
  return query
  select a.id, a.tabela, a.registro_id, a.acao, a.campos_alterados,
         coalesce(m.nome, nullif(p.nome, ''), 'Sistema'), a.created_at
    from public.auditoria a
    left join public.perfis p on p.id = a.autor_id
    left join public.membros_equipe m on m.perfil_id = a.autor_id
   where a.tabela not in ('perfis', 'associadas_dados_pessoais', 'parceiros_contatos', 'acompanhamentos', 'configuracoes')
     and (app.pode_editar() or a.tabela not in ('associadas', 'trilha_inscricoes'))
   order by a.created_at desc
   limit least(greatest(p_limite, 1), 50);
end $$;

-- Busca global (security invoker: respeita RLS de cada tabela).
create or replace function public.busca_global(p_termo text)
returns table (tipo text, id uuid, titulo text, subtitulo text, link text)
language sql stable security invoker set search_path = '' as $$
  with q as (select '%' || replace(replace(trim(p_termo), '%', ''), '_', '') || '%' as t)
  select * from (
    select 'Associada', a.id, coalesce(a.nome_preferencia, a.nome_completo), a.cidade, '/associadas/' || a.id
      from public.associadas a, q where a.anonimizada_em is null and (a.nome_completo ilike q.t or a.nome_preferencia ilike q.t)
    union all
    select 'Associada', a.id, coalesce(a.nome_preferencia, a.nome_completo), dp.email, '/associadas/' || a.id
      from public.associadas_dados_pessoais dp join public.associadas a on a.id = dp.associada_id, q
     where dp.email ilike q.t and a.anonimizada_em is null
    union all
    select 'Projeto', p.id, p.nome, p.status::text, '/projetos/' || p.id from public.projetos p, q where p.nome ilike q.t or p.descricao ilike q.t
    union all
    select 'Tarefa', t.id, t.titulo, t.status::text, '/tarefas?tarefa=' || t.id from public.tarefas t, q where t.titulo ilike q.t
    union all
    select 'Evento', e.id, e.nome, to_char(e.inicio at time zone 'America/Sao_Paulo', 'DD/MM/YYYY'), '/eventos/' || e.id from public.eventos e, q where e.nome ilike q.t
    union all
    select 'Parceria', p.id, p.nome, p.categoria, '/parcerias/' || p.id from public.parceiros p, q where p.nome ilike q.t
    union all
    select 'Oportunidade', o.id, o.titulo, o.organizacao, '/oportunidades?id=' || o.id from public.oportunidades o, q where o.titulo ilike q.t
    union all
    select 'Documento', d.id, d.nome, d.categoria, '/documentos?id=' || d.id from public.documentos d, q where d.nome ilike q.t
    union all
    select 'Trilha', tr.id, tr.nome, tr.status::text, '/trilhas/' || tr.id from public.trilhas tr, q where tr.nome ilike q.t
    union all
    select 'Reunião', r.id, r.titulo, to_char(r.data at time zone 'America/Sao_Paulo', 'DD/MM/YYYY'), '/reunioes/' || r.id from public.reunioes r, q where r.titulo ilike q.t
  ) x
  where length(trim(p_termo)) >= 2
  limit 40
$$;

-- Anonimização (atende solicitações de titulares preservando agregados).
create or replace function public.anonimizar_associada(p_associada uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.e_gestao() then
    raise exception 'Somente a presidência ou a vice-presidência podem anonimizar registros.' using errcode = '42501';
  end if;
  delete from public.associadas_dados_pessoais where associada_id = p_associada;
  delete from public.acompanhamentos where associada_id = p_associada;
  update public.associadas
     set nome_completo = 'Registro anonimizado', nome_preferencia = null, curso = null, etapa_formacao = null,
         interesses_desenvolvimento = null, experiencia_empreendedorismo = null, experiencia_lideranca = null,
         origem_contato = null, proxima_acao = null, instituicao_ensino = null,
         anonimizada_em = now(), arquivada_em = coalesce(arquivada_em, now())
   where id = p_associada;
end $$;

grant execute on function public.indicadores_painel(date, date), public.series_mensais(int), public.distribuicoes_associadas(),
  public.indicadores_jornada(date, date, int), public.indicadores_operacionais(date, date), public.atividade_recente(int),
  public.busca_global(text), public.anonimizar_associada(uuid), public.gerar_lembretes_prazos(),
  public.gerar_tarefa_de_encaminhamento(uuid) to authenticated;

-- Permite à interface saber se a usuária pode ver/editar os dados pessoais de uma associada.
create or replace function public.pode_ver_dados_pessoais(p_associada uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(app.pode_ver_pessoais(p_associada), false)
$$;
