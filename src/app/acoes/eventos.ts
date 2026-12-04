"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";
import { falha, mensagemErro, sessaoParaAcao, sucesso, validar } from "@/lib/acoes";
import type { EstadoForm } from "@/lib/estado-form";
import { podeEditarEventos, podeEventosOuInternas } from "@/lib/permissoes";
import { chaves, v } from "@/lib/validacao";
import { CONVIDADO_PAPEL, EVENTO_CATEGORIA, EVENTO_FORMATO, EVENTO_STATUS } from "@/lib/rotulos";

const esquemaEvento = z.object({
  id: v.id(),
  nome: v.obrigatorio("o nome", 200),
  descricao: v.texto(),
  categoria: v.opcao(chaves(EVENTO_CATEGORIA), "encontro"),
  inicio: v.dataHora(),
  fim: v.dataHora(),
  local: v.texto(300),
  formato: v.opcao(chaves(EVENTO_FORMATO), "presencial"),
  responsavel_id: v.id(),
  projeto_id: v.id(),
  publico_alvo: v.texto(500),
  capacidade: v.inteiro(),
  link_inscricao: v.url(),
  status: v.opcao(chaves(EVENTO_STATUS), "planejado"),
  materiais_necessarios: v.texto(),
  resultados_esperados: v.texto(),
  custo_registrado: v.valor(),
});

export async function salvarEvento(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarEventos);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaEvento, fd);
  if (!r.ok) return r.estado;
  const { id, ...dados } = r.dados;
  if (!dados.inicio && dados.status !== "em_prospeccao" && dados.status !== "cancelado") return { ...falha("Revise os campos.", fd), erros: { inicio: "Informe a data e o horário (só eventos em prospecção podem ficar sem data)." } };
  if (dados.fim && dados.inicio && dados.fim < dados.inicio) return { ...falha("Revise os campos.", fd), erros: { fim: "O término deve ser posterior ao início." } };
  if (dados.capacidade === 0) dados.capacidade = null;
  const s = await criarClienteServidor();
  let eventoId = id;
  if (id) {
    const { error } = await s.from("eventos").update(dados).eq("id", id);
    if (error) return falha(mensagemErro(error), fd);
  } else {
    const { data, error } = await s.from("eventos").insert(dados).select("id").single();
    if (error) return falha(mensagemErro(error), fd);
    eventoId = data.id;
  }
  revalidatePath("/eventos");
  redirect(`/eventos/${eventoId}?salvo=1`);
}

const esquemaPos = z.object({
  id: v.idObrigatorio("o evento"),
  participantes_externos: v.inteiro(),
  perfil_publico: v.texto(),
  conteudo_apresentado: v.texto(),
  resultados_alcancados: v.texto(),
  encaminhamentos: v.texto(),
  materiais_produzidos: v.texto(),
  feedback_agregado: v.texto(),
  proximas_acoes: v.texto(),
});
export async function salvarPosEvento(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarEventos);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaPos, fd);
  if (!r.ok) return r.estado;
  const { id, ...dados } = r.dados;
  const s = await criarClienteServidor();
  const { error } = await s.from("eventos").update(dados).eq("id", id);
  if (error) return falha(mensagemErro(error), fd);
  revalidatePath(`/eventos/${id}`);
  return sucesso("Relatório pós-evento salvo.");
}

export async function mudarStatusEvento(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarEventos);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id"));
  const status = z.enum(chaves(EVENTO_STATUS)).safeParse(fd.get("status"));
  if (!id.success || !status.success) return falha("Seleção inválida.");
  const s = await criarClienteServidor();
  const { error } = await s.from("eventos").update({ status: status.data }).eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/eventos/${id.data}`);
  revalidatePath("/eventos");
  return sucesso("Status atualizado.");
}

export async function inscreverParticipantes(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEventosOuInternas);
  if (!auth.ok) return auth.estado;
  const evento = z.uuid().safeParse(fd.get("evento_id"));
  const ids = fd.getAll("associadas[]").map(String).filter((x) => z.uuid().safeParse(x).success);
  if (!evento.success) return falha("Evento inválido.");
  if (!ids.length) return falha("Selecione ao menos uma associada.");
  const s = await criarClienteServidor();
  const { error } = await s.from("evento_participantes").upsert(ids.map((a) => ({ evento_id: evento.data, associada_id: a, inscrita: true })), { onConflict: "evento_id,associada_id", ignoreDuplicates: true });
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/eventos/${evento.data}`);
  return sucesso(`${ids.length} participante(s) registrada(s) como inscritas.`);
}

export async function marcarPresenca(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEventosOuInternas);
  if (!auth.ok) return auth.estado;
  const evento = z.uuid().safeParse(fd.get("evento_id")); const a = z.uuid().safeParse(fd.get("associada_id"));
  if (!evento.success || !a.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const { error } = await s.from("evento_participantes").upsert({ evento_id: evento.data, associada_id: a.data, presente: fd.get("presente") === "1" }, { onConflict: "evento_id,associada_id" });
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/eventos/${evento.data}`);
  return sucesso("Presença atualizada.");
}

export async function removerParticipante(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEventosOuInternas);
  if (!auth.ok) return auth.estado;
  const evento = z.uuid().safeParse(fd.get("evento_id")); const a = z.uuid().safeParse(fd.get("associada_id"));
  if (!evento.success || !a.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const { error } = await s.from("evento_participantes").delete().match({ evento_id: evento.data, associada_id: a.data });
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/eventos/${evento.data}`);
  return sucesso("Removida da lista.");
}

export async function salvarConvidado(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarEventos);
  if (!auth.ok) return auth.estado;
  const r = validar(z.object({ evento_id: v.idObrigatorio("o evento"), nome: v.obrigatorio("o nome", 200), papel: v.opcao(chaves(CONVIDADO_PAPEL), "palestrante"), organizacao: v.texto(200) }), fd);
  if (!r.ok) return r.estado;
  const s = await criarClienteServidor();
  const { error } = await s.from("evento_convidados").insert(r.dados);
  if (error) return falha(mensagemErro(error), fd);
  revalidatePath(`/eventos/${r.dados.evento_id}`);
  return sucesso("Convidada registrada.");
}

export async function removerConvidado(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarEventos);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id")); const evento = z.uuid().safeParse(fd.get("evento_id"));
  if (!id.success || !evento.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const { error } = await s.from("evento_convidados").delete().eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/eventos/${evento.data}`);
  return sucesso("Removida.");
}

export async function vincularParceiroEvento(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarEventos);
  if (!auth.ok) return auth.estado;
  const r = validar(z.object({ evento_id: v.idObrigatorio("o evento"), parceiro_id: v.idObrigatorio("a organização") }), fd);
  if (!r.ok) return r.estado;
  const s = await criarClienteServidor();
  const { error } = await s.from("evento_parceiros").upsert(r.dados, { ignoreDuplicates: true });
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/eventos/${r.dados.evento_id}`);
  return sucesso("Organização vinculada.");
}
