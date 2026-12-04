import "server-only";
import { cache } from "react";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Opcao } from "@/lib/rotulos";

/** Listas de referência usadas em formulários e filtros (respeitam RLS). */
export const opcoesMembros = cache(async (incluirEncerradas = false): Promise<Opcao[]> => {
  const s = await criarClienteServidor();
  let q = s.from("membros_equipe").select("id, nome, cargo, situacao").order("nome");
  if (!incluirEncerradas) q = q.neq("situacao", "encerrada");
  const { data } = await q;
  return (data ?? []).map((m) => ({ valor: m.id, rotulo: `${m.nome} — ${m.cargo}` }));
});

export const opcoesProjetos = cache(async (): Promise<Opcao[]> => {
  const s = await criarClienteServidor();
  const { data } = await s.from("projetos").select("id, nome").is("arquivado_em", null).order("nome");
  return (data ?? []).map((p) => ({ valor: p.id, rotulo: p.nome }));
});

export const opcoesEventos = cache(async (): Promise<Opcao[]> => {
  const s = await criarClienteServidor();
  const { data } = await s.from("eventos").select("id, nome, inicio").order("inicio", { ascending: false }).limit(200);
  return (data ?? []).map((e) => ({ valor: e.id, rotulo: `${e.nome} (${new Date(e.inicio).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })})` }));
});

export const statusAssociada = cache(async () => {
  const s = await criarClienteServidor();
  const { data } = await s.from("status_associada").select("id, codigo, nome, ordem, conta_como_ativa, ativo").order("ordem");
  return data ?? [];
});

export const etapasJornada = cache(async () => {
  const s = await criarClienteServidor();
  const { data } = await s.from("etapas_jornada").select("id, nome, descricao, ordem, ativo").order("ordem");
  return data ?? [];
});

export const opcoesAssociadas = cache(async (): Promise<Opcao[]> => {
  const s = await criarClienteServidor();
  const { data } = await s.from("associadas").select("id, nome_completo, nome_preferencia, cidade")
    .is("arquivada_em", null).order("nome_completo").limit(1000);
  return (data ?? []).map((a) => ({ valor: a.id, rotulo: `${a.nome_preferencia || a.nome_completo}${a.cidade ? ` · ${a.cidade}` : ""}` }));
});

export const configuracao = cache(async <T,>(chave: string, padrao: T): Promise<T> => {
  const s = await criarClienteServidor();
  const { data } = await s.from("configuracoes").select("valor").eq("chave", chave).maybeSingle();
  return (data?.valor as T) ?? padrao;
});
