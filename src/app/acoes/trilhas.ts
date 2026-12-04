"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";
import { falha, mensagemErro, sessaoParaAcao, sucesso, validar } from "@/lib/acoes";
import type { EstadoForm } from "@/lib/estado-form";
import { podeEditarInternas } from "@/lib/permissoes";
import { chaves, v } from "@/lib/validacao";
import { INSCRICAO_STATUS, TRILHA_STATUS } from "@/lib/rotulos";

const esquemaTrilha = z.object({
  id: v.id(),
  nome: v.obrigatorio("o nome", 200),
  objetivo: v.texto(),
  descricao: v.texto(),
  publico_alvo: v.texto(500),
  competencias: v.texto(),
  responsavel_id: v.id(),
  projeto_id: v.id(),
  criterios_conclusao: v.texto(),
  status: v.opcao(chaves(TRILHA_STATUS), "planejamento"),
});

export async function salvarTrilha(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarInternas);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaTrilha, fd);
  if (!r.ok) return r.estado;
  const { id, ...dados } = r.dados;
  const s = await criarClienteServidor();
  let trilhaId = id;
  if (id) {
    const { error } = await s.from("trilhas").update(dados).eq("id", id);
    if (error) return falha(mensagemErro(error), fd);
  } else {
    const { data, error } = await s.from("trilhas").insert(dados).select("id").single();
    if (error) return falha(mensagemErro(error), fd);
    trilhaId = data.id;
  }
  revalidatePath("/trilhas");
  redirect(`/trilhas/${trilhaId}?salvo=1`);
}

export async function salvarModulo(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarInternas);
  if (!auth.ok) return auth.estado;
  const r = validar(z.object({ trilha_id: v.idObrigatorio("a trilha"), titulo: v.obrigatorio("o título", 200), descricao: v.texto(), materiais: v.texto(), ordem: v.inteiro() }), fd);
  if (!r.ok) return r.estado;
  const s = await criarClienteServidor();
  const { error } = await s.from("trilha_modulos").insert({ ...r.dados, ordem: r.dados.ordem ?? 0 });
  if (error) return falha(mensagemErro(error), fd);
  revalidatePath(`/trilhas/${r.dados.trilha_id}`);
  return sucesso("Módulo adicionado.");
}

export async function inscreverNaTrilha(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarInternas);
  if (!auth.ok) return auth.estado;
  const trilha = z.uuid().safeParse(fd.get("trilha_id"));
  const ids = fd.getAll("associadas[]").map(String).filter((x) => z.uuid().safeParse(x).success);
  if (!trilha.success) return falha("Trilha inválida.");
  if (!ids.length) return falha("Selecione ao menos uma associada.");
  const s = await criarClienteServidor();
  const { error } = await s.from("trilha_inscricoes").upsert(ids.map((a) => ({ trilha_id: trilha.data, associada_id: a })), { onConflict: "trilha_id,associada_id", ignoreDuplicates: true });
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/trilhas/${trilha.data}`);
  return sucesso(`${ids.length} inscrição(ões) registrada(s).`);
}

/** Registra presença/conclusão de um módulo para uma inscrição. */
export async function registrarModulo(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarInternas);
  if (!auth.ok) return auth.estado;
  const inscricao = z.uuid().safeParse(fd.get("inscricao_id")); const modulo = z.uuid().safeParse(fd.get("modulo_id")); const trilha = z.uuid().safeParse(fd.get("trilha_id"));
  const estado = z.enum(["", "presente", "concluido"]).safeParse(fd.get("estado"));
  if (!inscricao.success || !modulo.success || !trilha.success || !estado.success) return falha("Seleção inválida.");
  const s = await criarClienteServidor();
  if (estado.data === "") {
    const { error } = await s.from("trilha_modulo_registros").delete().match({ inscricao_id: inscricao.data, modulo_id: modulo.data });
    if (error) return falha(mensagemErro(error));
  } else {
    const { error } = await s.from("trilha_modulo_registros").upsert({
      inscricao_id: inscricao.data, modulo_id: modulo.data, presente: true,
      concluido_em: estado.data === "concluido" ? new Date().toISOString() : null,
    });
    if (error) return falha(mensagemErro(error));
    await s.from("trilha_inscricoes").update({ status: "em_andamento" }).eq("id", inscricao.data).eq("status", "inscrita");
  }
  revalidatePath(`/trilhas/${trilha.data}`);
  return sucesso("Registrado.");
}

export async function mudarStatusInscricao(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarInternas);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id")); const trilha = z.uuid().safeParse(fd.get("trilha_id"));
  const status = z.enum(chaves(INSCRICAO_STATUS)).safeParse(fd.get("status"));
  if (!id.success || !trilha.success || !status.success) return falha("Seleção inválida.");
  const s = await criarClienteServidor();
  const { error } = await s.from("trilha_inscricoes").update({ status: status.data, concluida_em: status.data === "concluida" ? new Date().toISOString() : null }).eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/trilhas/${trilha.data}`);
  return sucesso("Situação atualizada.");
}
