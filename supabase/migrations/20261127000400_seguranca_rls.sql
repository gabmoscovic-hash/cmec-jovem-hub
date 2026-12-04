-- =====================================================================
-- CMEC Jovem Hub — 0004 Segurança: Row Level Security
-- Regras gerais:
--   * leitura de dados operacionais: papéis ativos (app.pode_ler)
--   * dados individuais de associadas: somente quem opera (app.pode_editar)
--   * dados pessoais/acompanhamento de menores: gestão ou responsável
--   * exclusão definitiva: presidência / vice-presidência
-- =====================================================================

-- Regra adicional: só a gestão confirma parcerias.
create or replace function app.parceiros_regras()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.etapa in ('confirmada', 'manutencao')
     and (tg_op = 'INSERT' or old.etapa not in ('confirmada', 'manutencao'))
     and auth.uid() is not null and not app.e_gestao() then
    raise exception 'Somente a presidência ou a vice-presidência podem registrar uma parceria como confirmada.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_parceiros_regras before insert or update on public.parceiros
  for each row execute function app.parceiros_regras();

-- Ativa RLS em todas as tabelas públicas.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

-- Política padrão para tabelas operacionais.
create or replace function app.politicas_padrao(t text, leitura text, escrita text, exclusao text)
returns void language plpgsql as $$
begin
  execute format('create policy %I on public.%I for select to authenticated using (%s)', t || '_select', t, leitura);
  execute format('create policy %I on public.%I for insert to authenticated with check (%s)', t || '_insert', t, escrita);
  execute format('create policy %I on public.%I for update to authenticated using (%s) with check (%s)', t || '_update', t, escrita, escrita);
  execute format('create policy %I on public.%I for delete to authenticated using (%s)', t || '_delete', t, exclusao);
end $$;

-- Perfis --------------------------------------------------------------
create policy perfis_select on public.perfis for select to authenticated
  using (id = auth.uid() or app.pode_administrar_acessos());
create policy perfis_update on public.perfis for update to authenticated
  using (id = auth.uid() or app.pode_administrar_acessos())
  with check (id = auth.uid() or app.pode_administrar_acessos());

-- Configuração ----------------------------------------------------------
select app.politicas_padrao('configuracoes', 'app.pode_ler()', 'app.pode_administrar_acessos() or app.e_gestao()', 'app.pode_administrar_acessos()');
select app.politicas_padrao('status_associada', 'app.pode_ler()', 'app.e_gestao()', 'app.e_gestao()');
select app.politicas_padrao('etapas_jornada', 'app.pode_ler()', 'app.e_gestao()', 'app.e_gestao()');

create policy auditoria_select on public.auditoria for select to authenticated
  using (app.e_gestao() or app.papel() = 'admin_sistema');

-- Equipe ----------------------------------------------------------------
select app.politicas_padrao('membros_equipe', 'app.pode_ler()', 'app.e_gestao()', 'app.e_gestao()');
select app.politicas_padrao('mandatos', 'app.pode_ler()', 'app.e_gestao()', 'app.e_gestao()');

-- Associadas ------------------------------------------------------------
select app.politicas_padrao('associadas', 'app.pode_editar()', 'app.pode_editar()', 'app.e_gestao()');
select app.politicas_padrao('associadas_dados_pessoais',
  'app.pode_ver_pessoais(associada_id)', 'app.pode_ver_pessoais(associada_id)', 'app.e_gestao()');

create policy jornada_historico_select on public.jornada_historico for select to authenticated
  using (app.pode_editar());

create policy acompanhamentos_select on public.acompanhamentos for select to authenticated
  using (app.pode_ver_pessoais(associada_id));
create policy acompanhamentos_insert on public.acompanhamentos for insert to authenticated
  with check (app.pode_ver_pessoais(associada_id) and registrado_por = auth.uid());
create policy acompanhamentos_update on public.acompanhamentos for update to authenticated
  using (app.e_gestao() or registrado_por = auth.uid())
  with check (app.pode_ver_pessoais(associada_id));
create policy acompanhamentos_delete on public.acompanhamentos for delete to authenticated
  using (app.e_gestao() or registrado_por = auth.uid());

-- Projetos --------------------------------------------------------------
create policy projetos_select on public.projetos for select to authenticated using (app.pode_ler());
create policy projetos_insert on public.projetos for insert to authenticated
  with check (app.e_gestao() or app.papel() = 'coordenacao');
create policy projetos_update on public.projetos for update to authenticated
  using (app.e_gestao() or (app.pode_editar() and app.e_membro_projeto(id)))
  with check (app.e_gestao() or (app.pode_editar() and app.e_membro_projeto(id)));
create policy projetos_delete on public.projetos for delete to authenticated using (app.e_gestao());

select app.politicas_padrao('projeto_membros', 'app.pode_ler()', 'app.e_gestao() or (app.pode_editar() and app.e_membro_projeto(projeto_id))', 'app.e_gestao() or (app.pode_editar() and app.e_membro_projeto(projeto_id))');
select app.politicas_padrao('projeto_etapas', 'app.pode_ler()', 'app.e_gestao() or (app.pode_editar() and app.e_membro_projeto(projeto_id))', 'app.e_gestao() or (app.pode_editar() and app.e_membro_projeto(projeto_id))');
select app.politicas_padrao('entregas', 'app.pode_ler()', 'app.e_gestao() or (app.pode_editar() and app.e_membro_projeto(projeto_id))', 'app.e_gestao() or (app.pode_editar() and app.e_membro_projeto(projeto_id))');
select app.politicas_padrao('projeto_registros', 'app.pode_ler()', 'app.pode_editar()', 'app.e_gestao() or autor_id = auth.uid()');
select app.politicas_padrao('projeto_parceiros', 'app.pode_ler()', 'app.e_gestao() or (app.pode_editar() and app.e_membro_projeto(projeto_id))', 'app.e_gestao() or (app.pode_editar() and app.e_membro_projeto(projeto_id))');
select app.politicas_padrao('projeto_participantes', 'app.pode_editar()', 'app.pode_editar()', 'app.pode_editar()');

-- Tarefas ---------------------------------------------------------------
create or replace function app.pode_alterar_tarefa(p_tarefa uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select app.e_gestao() or (app.pode_editar() and exists (
    select 1 from public.tarefas t
     where t.id = p_tarefa and (
       t.responsavel_id is null
       or t.responsavel_id = app.membro_atual()
       or t.created_by = auth.uid()
       or exists (select 1 from public.tarefa_colaboradores c where c.tarefa_id = t.id and c.membro_id = app.membro_atual())
       or (t.projeto_id is not null and app.e_membro_projeto(t.projeto_id))
     )))
$$;
grant execute on function app.pode_alterar_tarefa(uuid) to authenticated;

create policy tarefas_select on public.tarefas for select to authenticated using (app.pode_ler());
create policy tarefas_insert on public.tarefas for insert to authenticated with check (app.pode_editar());
create policy tarefas_update on public.tarefas for update to authenticated
  using (app.pode_alterar_tarefa(id)) with check (app.pode_editar());
create policy tarefas_delete on public.tarefas for delete to authenticated
  using (app.e_gestao() or created_by = auth.uid());

select app.politicas_padrao('tarefa_colaboradores', 'app.pode_ler()', 'app.pode_alterar_tarefa(tarefa_id)', 'app.pode_alterar_tarefa(tarefa_id)');
select app.politicas_padrao('tarefa_dependencias', 'app.pode_ler()', 'app.pode_alterar_tarefa(tarefa_id)', 'app.pode_alterar_tarefa(tarefa_id)');
create policy tarefa_comentarios_select on public.tarefa_comentarios for select to authenticated using (app.pode_ler());
create policy tarefa_comentarios_insert on public.tarefa_comentarios for insert to authenticated
  with check (app.pode_editar() and autor_id = auth.uid());
create policy tarefa_comentarios_delete on public.tarefa_comentarios for delete to authenticated
  using (app.e_gestao() or autor_id = auth.uid());

-- Eventos ---------------------------------------------------------------
select app.politicas_padrao('eventos', 'app.pode_ler()', 'app.pode_editar()', 'app.e_gestao()');
select app.politicas_padrao('evento_participantes', 'app.pode_editar()', 'app.pode_editar()', 'app.pode_editar()');
select app.politicas_padrao('evento_convidados', 'app.pode_ler()', 'app.pode_editar()', 'app.pode_editar()');
select app.politicas_padrao('evento_parceiros', 'app.pode_ler()', 'app.pode_editar()', 'app.pode_editar()');

-- Trilhas ---------------------------------------------------------------
select app.politicas_padrao('trilhas', 'app.pode_ler()', 'app.pode_editar()', 'app.e_gestao()');
select app.politicas_padrao('trilha_modulos', 'app.pode_ler()', 'app.pode_editar()', 'app.pode_editar()');
select app.politicas_padrao('trilha_inscricoes', 'app.pode_editar()', 'app.pode_editar()', 'app.e_gestao()');
select app.politicas_padrao('trilha_modulo_registros', 'app.pode_editar()', 'app.pode_editar()', 'app.pode_editar()');

-- Oportunidades ---------------------------------------------------------
select app.politicas_padrao('oportunidades', 'app.pode_ler()', 'app.pode_editar()', 'app.e_gestao()');
select app.politicas_padrao('oportunidade_encaminhamentos', 'app.pode_editar()', 'app.pode_editar()', 'app.pode_editar()');

-- Parcerias -------------------------------------------------------------
select app.politicas_padrao('parceiros', 'app.pode_ler()', 'app.pode_editar()', 'app.e_gestao()');
select app.politicas_padrao('parceiros_contatos', 'app.pode_editar()', 'app.pode_editar()', 'app.e_gestao()');
select app.politicas_padrao('parceiro_interacoes', 'app.pode_ler()', 'app.pode_editar()', 'app.e_gestao() or autor_id = auth.uid()');

-- Comunicação -----------------------------------------------------------
select app.politicas_padrao('conteudos', 'app.pode_ler()', 'app.pode_editar()', 'app.e_gestao()');

-- Documentos ------------------------------------------------------------
create policy documentos_select on public.documentos for select to authenticated
  using (app.pode_ver_classificacao(classificacao));
create policy documentos_insert on public.documentos for insert to authenticated
  with check (app.pode_editar() and app.pode_ver_classificacao(classificacao));
create policy documentos_update on public.documentos for update to authenticated
  using (app.e_gestao() or enviado_por = auth.uid())
  with check (app.pode_editar() and app.pode_ver_classificacao(classificacao));
create policy documentos_delete on public.documentos for delete to authenticated
  using (app.e_gestao() or enviado_por = auth.uid());

-- Reuniões --------------------------------------------------------------
select app.politicas_padrao('reunioes', 'app.pode_ler()', 'app.pode_editar()', 'app.e_gestao()');
select app.politicas_padrao('reuniao_participantes', 'app.pode_ler()', 'app.pode_editar()', 'app.pode_editar()');
select app.politicas_padrao('decisoes', 'app.pode_ler()', 'app.pode_editar()', 'app.e_gestao()');
select app.politicas_padrao('encaminhamentos', 'app.pode_ler()', 'app.pode_editar()', 'app.e_gestao()');

-- Notificações ----------------------------------------------------------
create policy notificacoes_select on public.notificacoes for select to authenticated using (perfil_id = auth.uid());
create policy notificacoes_update on public.notificacoes for update to authenticated
  using (perfil_id = auth.uid()) with check (perfil_id = auth.uid());
create policy notificacoes_delete on public.notificacoes for delete to authenticated using (perfil_id = auth.uid());

-- Privilégios de tabela (RLS decide as linhas). Visitantes anônimos não têm acesso.
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.auditoria, public.jornada_historico from authenticated;
revoke insert on public.perfis, public.notificacoes from authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke execute on all functions in schema public from anon;

-- ---------------------------------------------------------------------
-- Storage (bucket privado de documentos) — só existe no Supabase
-- ---------------------------------------------------------------------
create or replace function app.pode_ver_objeto_documento(p_nome text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.documentos d
                  where d.storage_path = p_nome and app.pode_ver_classificacao(d.classificacao))
$$;
grant execute on function app.pode_ver_objeto_documento(text) to authenticated;

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public) values ('documentos', 'documentos', false)
      on conflict (id) do update set public = false;
    execute $p$create policy documentos_objetos_select on storage.objects for select to authenticated
      using (bucket_id = 'documentos' and app.pode_ver_objeto_documento(name))$p$;
    execute $p$create policy documentos_objetos_insert on storage.objects for insert to authenticated
      with check (bucket_id = 'documentos' and app.pode_editar())$p$;
    execute $p$create policy documentos_objetos_delete on storage.objects for delete to authenticated
      using (bucket_id = 'documentos' and (app.e_gestao() or owner = auth.uid()))$p$;
  end if;
end $$;
