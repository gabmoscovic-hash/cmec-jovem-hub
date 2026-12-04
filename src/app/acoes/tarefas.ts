"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";
import { falha, mensagemErro, sessaoParaAcao, sucesso, validar } from "@/lib/acoes";
import type { EstadoForm } from "@/lib/estado-form";
import { podeEditar } from "@/lib/permissoes";
import { chaves, v } from "@/lib/validacao";
import { PRIORIDADE, TAREFA_STATUS } from "@/lib/rotulos";

const esquemaTarefa = z.object({
  id: v.id(),
  titulo: v.obrigatorio("o título", 200),
  descricao: v.texto(),
  projeto_id: v.id(),
  etapa_id: v.id(),
  evento_id: v.id(),
  responsavel_id: v.id(),
  prioridade: v.opcao(chaves(PRIORIDADE), "media"),
  status: v.opcao(chaves(TAREFA_STATUS), "a_fazer"),
  prazo: v.data(),
  impedimento: v.texto(1000),
});

function revalidar(projetoId?: string | null) {
  revalidatePath("/tarefas");
  revalidatePath("/");
  if (projetoId) revalidatePath(`/projetos/${projetoId}`);
}

export async function salvarTarefa(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaTarefa, fd);
  if (!r.ok) return r.estado;
  const { id, ...dados } = r.dados;
  if (dados.status === "bloqueada" && !dados.impedimento) return { ...falha("Revise os campos.", fd), erros: { impedimento: "Descreva o impedimento ao bloquear a tarefa." } };
  const colaboradoras = fd.getAll("colaboradoras[]").map(String).filter((x) => z.uuid().safeParse(x).success);
  const s = await criarClienteServidor();
  let tarefaId = id;
  if (id) {
    const { error, count } = await s.from("tarefas").update(dados, { count: "exact" }).eq("id", id);
    if (error) return falha(mensagemErro(error), fd);
    if (!count) return falha("Você só pode editar tarefas suas, criadas por você, em que colabora ou de projetos dos quais participa.", fd);
  } else {
    const { data, error } = await s.from("tarefas").insert(dados).select("id").single();
    if (error) return falha(mensagemErro(error), fd);
    tarefaId = data.id;
  }
  if (fd.has("$colaboradoras")) {
    await s.from("tarefa_colaboradores").delete().eq("tarefa_id", tarefaId!);
    if (colaboradoras.length) await s.from("tarefa_colaboradores").insert(colaboradoras.map((m) => ({ tarefa_id: tarefaId, membro_id: m })));
  }
  revalidar(dados.projeto_id);
  if (id) redirect(`/tarefas?tarefa=${id}&salvo=1`);
  return sucesso("Tarefa criada.");
}

export async function mudarStatusTarefa(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id"));
  const status = z.enum(chaves(TAREFA_STATUS)).safeParse(fd.get("status"));
  if (!id.success || !status.success) return falha("Seleção inválida.");
  const s = await criarClienteServidor();
  const { data, error } = await s.from("tarefas").update({ status: status.data }).eq("id", id.data).select("projeto_id");
  if (error) return falha(mensagemErro(error));
  if (!data?.length) return falha("Sem permissão para alterar esta tarefa.");
  revalidar(data[0].projeto_id);
  return sucesso("Status atualizado.");
}

export async function comentarTarefa(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const r = validar(z.object({ tarefa_id: v.idObrigatorio("a tarefa"), texto: v.obrigatorio("o comentário", 2000) }), fd);
  if (!r.ok) return r.estado;
  const s = await criarClienteServidor();
  const { error } = await s.from("tarefa_comentarios").insert({ ...r.dados, autor_id: auth.sessao.userId });
  if (error) return falha(mensagemErro(error), fd);
  revalidatePath("/tarefas");
  return sucesso("Comentário adicionado.");
}

export async function adicionarDependencia(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const r = validar(z.object({ tarefa_id: v.idObrigatorio("a tarefa"), depende_de_id: v.idObrigatorio("a tarefa da qual depende") }), fd);
  if (!r.ok) return r.estado;
  if (r.dados.tarefa_id === r.dados.depende_de_id) return falha("Uma tarefa não pode depender de si mesma.");
  const s = await criarClienteServidor();
  const { error } = await s.from("tarefa_dependencias").insert(r.dados);
  if (error) return falha(mensagemErro(error));
  revalidatePath("/tarefas");
  return sucesso("Dependência registrada.");
}

export async function removerDependencia(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const t = z.uuid().safeParse(fd.get("tarefa_id")); const d = z.uuid().safeParse(fd.get("depende_de_id"));
  if (!t.success || !d.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const { error } = await s.from("tarefa_dependencias").delete().match({ tarefa_id: t.data, depende_de_id: d.data });
  if (error) return falha(mensagemErro(error));
  revalidatePath("/tarefas");
  return sucesso("Dependência removida.");
}

export async function excluirTarefa(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const { error, count } = await s.from("tarefas").delete({ count: "exact" }).eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  if (!count) return falha("Somente quem criou a tarefa ou a gestão pode excluí-la. Considere cancelá-la.");
  revalidar();
  redirect("/tarefas");
}
