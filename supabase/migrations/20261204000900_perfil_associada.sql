-- =====================================================================
-- CMEC Jovem Hub — 0009 Perfil da associada
-- Campos preenchidos manualmente: tem empresa?, qual, mercado de interesse
-- (reaproveita area_interesse) e um texto livre "Sobre ela".
-- =====================================================================
alter table public.associadas add column possui_empresa boolean;          -- null = a preencher
alter table public.associadas add column empresa text check (empresa is null or length(empresa) <= 300);
alter table public.associadas add column sobre text check (sobre is null or length(sobre) <= 4000);
comment on column public.associadas.area_interesse is 'Mercado / área de interesse';

-- A anonimização também apaga os novos campos descritivos.
create or replace function public.anonimizar_associada(p_associada uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not app.e_gestao() then
    raise exception 'Somente a presidência pode anonimizar registros.' using errcode = '42501';
  end if;
  delete from public.associadas_dados_pessoais where associada_id = p_associada;
  delete from public.acompanhamentos where associada_id = p_associada;
  update public.prospeccao set associada_id = null where associada_id = p_associada;
  update public.associadas
     set nome_completo = 'Registro anonimizado', nome_preferencia = null, curso = null, etapa_formacao = null,
         interesses_desenvolvimento = null, experiencia_empreendedorismo = null, experiencia_lideranca = null,
         origem_contato = null, proxima_acao = null, instituicao_ensino = null,
         possui_empresa = null, empresa = null, sobre = null, area_interesse = null,
         anonimizada_em = now(), arquivada_em = coalesce(arquivada_em, now())
   where id = p_associada;
end $$;
grant execute on function public.anonimizar_associada(uuid) to authenticated;
