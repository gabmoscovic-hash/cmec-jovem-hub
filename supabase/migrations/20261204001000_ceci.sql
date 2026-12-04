-- =====================================================================
-- CMEC Jovem Hub — 0010 Ceci, a corujinha (assistente com IA)
--   * Novo papel "associada": entra no Hub só para conversar com a Ceci.
--     Não está em app.pode_ler(), então não vê nenhum outro dado.
--   * Limite diário de mensagens por pessoa (controle de custo).
--   * As conversas NÃO são guardadas no banco.
-- =====================================================================
alter type public.papel_acesso add value if not exists 'associada';

create table public.ceci_uso (
  perfil_id  uuid not null references public.perfis(id) on delete cascade,
  dia        date not null default (now() at time zone 'America/Sao_Paulo')::date,
  mensagens  int not null default 0 check (mensagens >= 0),
  primary key (perfil_id, dia)
);
alter table public.ceci_uso enable row level security;
create policy ceci_uso_select on public.ceci_uso for select to authenticated using (perfil_id = auth.uid() or app.e_gestao());
grant select on public.ceci_uso to authenticated;

-- Registra uma mensagem e devolve quantas já foram usadas hoje; recusa acima do limite.
create or replace function public.ceci_registrar_uso(p_limite int)
returns int language plpgsql security definer set search_path = '' as $$
declare v int; v_papel text;
begin
  select p.papel::text into v_papel from public.perfis p where p.id = auth.uid() and p.ativo;
  if v_papel is null or v_papel = 'sem_acesso' then
    raise exception 'Sem acesso à Ceci.' using errcode = '42501';
  end if;
  insert into public.ceci_uso as u (perfil_id, mensagens) values (auth.uid(), 1)
  on conflict (perfil_id, dia) do update set mensagens = u.mensagens + 1
  returning mensagens into v;
  if v > greatest(p_limite, 1) then
    raise exception 'Limite diário de conversas com a Ceci atingido. Volte amanhã! 🦉' using errcode = 'P0001';
  end if;
  return v;
end $$;
revoke execute on function public.ceci_registrar_uso(int) from public, anon;
grant execute on function public.ceci_registrar_uso(int) to authenticated;
