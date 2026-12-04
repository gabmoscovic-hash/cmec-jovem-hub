"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";
import { falha, mensagemErro, sessaoParaAcao, sucesso, validar } from "@/lib/acoes";
import type { EstadoForm } from "@/lib/estado-form";
import { eGestao, podeEditar, podeCriarProjeto, areasDeProjeto } from "@/lib/permissoes";
import { chaves, v } from "@/lib/validacao";
import { AREA, PRIORIDADE, PROJETO_STATUS, REGISTRO_PROJETO, SITUACAO_MANUAL } from "@/lib/rotulos";

const esquemaProjeto = z.object({
  id: v.id(),
  nome: v.obrigatorio("o nome", 200),
  descricao: v.texto(),
  objetivo: v.texto(),
  publico_alvo: v.texto(500),
  responsavel_id: v.id(),
  data_inicio: v.data(),
  data_prevista_conclusao: v.data(),
  status: v.opcao(chaves(PROJETO_STATUS), "planejamento"),
  area: v.opcaoOpcional(chaves(AREA)),
  prioridade: v.opcao(chaves(PRIORIDADE), "media"),
  orcamento_previsto: v.valor(),
  indicadores: v.texto(),
  resultados: v.texto(),
  observacoes: v.texto(),
  situacao_manual: v.opcaoOpcional(chaves(SITUACAO_MANUAL)),
  situacao_justificativa: v.texto(1000),
  equipe: z.array(z.uuid()).optional(),
});

export async function salvarProjeto(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const bruto = validar(esquemaProjeto, fd);
  if (!bruto.ok) return bruto.estado;
  const { id, equipe: _e, ...dados } = bruto.dados;
  void _e;
  const equipe = fd.getAll("equipe[]").map(String).filter((x) => z.uuid().safeParse(x).success);
  if (!id && !podeCriarProjeto(auth.sessao)) return falha("Somente a presidência ou uma vice-presidência podem criar projetos.", fd);
  if (!dados.area) {
    if (id) delete (dados as { area?: unknown }).area;
    else (dados as { area?: string }).area = auth.sessao.area ?? "presidencia";
  }
  if (dados.area && !areasDeProjeto(auth.sessao).includes(dados.area)) return { ...falha("Revise os campos.", fd), erros: { area: "Você só pode atribuir projetos à sua área." } };
  if (dados.situacao_manual && !dados.situacao_justificativa) return { ...falha("Revise os campos.", fd), erros: { situacao_justificativa: "Justifique a avaliação manual." } };
  if (dados.data_prevista_conclusao && dados.data_inicio && dados.data_prevista_conclusao < dados.data_inicio) return { ...falha("Revise os campos.", fd), erros: { data_prevista_conclusao: "A conclusão prevista deve ser posterior ao início." } };
  const s = await criarClienteServidor();
  let projetoId = id;
  if (id) {
    const { error, count } = await s.from("projetos").update(dados, { count: "exact" }).eq("id", id);
    if (error) return falha(mensagemErro(error), fd);
    if (!count) return falha("Você não tem permissão para editar este projeto (apenas a presidência e a área responsável).", fd);
  } else {
    const { data, error } = await s.from("projetos").insert(dados).select("id").single();
    if (error) return falha(mensagemErro(error), fd);
    projetoId = data.id;
  }
  if (fd.has("$equipe")) {
    await s.from("projeto_membros").delete().eq("projeto_id", projetoId!).not("membro_id", "in", `(${equipe.length ? equipe.join(",") : "00000000-0000-0000-0000-000000000000"})`);
    if (equipe.length) await s.from("projeto_membros").upsert(equipe.map((m) => ({ projeto_id: projetoId, membro_id: m })), { ignoreDuplicates: true });
  }
  revalidatePath("/projetos");
  redirect(`/projetos/${projetoId}?salvo=1`);
}

const idProjeto = z.object({ projeto_id: v.idObrigatorio("o projeto") });

export async function salvarEtapaProjeto(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const r = validar(idProjeto.extend({ nome: v.obrigatorio("o nome da etapa", 200), prazo: v.data(), ordem: v.inteiro() }), fd);
  if (!r.ok) return r.estado;
  const s = await criarClienteServidor();
  const { error } = await s.from("projeto_etapas").insert({ ...r.dados, ordem: r.dados.ordem ?? 0 });
  if (error) return falha(mensagemErro(error), fd);
  revalidatePath(`/projetos/${r.dados.projeto_id}`);
  return sucesso("Etapa criada.");
}

export async function salvarEntrega(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const r = validar(idProjeto.extend({ titulo: v.obrigatorio("a entrega", 200), prazo: v.data(), obrigatoria: v.booleano() }), fd);
  if (!r.ok) return r.estado;
  const s = await criarClienteServidor();
  const { error } = await s.from("entregas").insert(r.dados);
  if (error) return falha(mensagemErro(error), fd);
  revalidatePath(`/projetos/${r.dados.projeto_id}`);
  return sucesso("Entrega registrada.");
}

/** Marca/desmarca conclusão de etapa ou entrega. */
export async function alternarConclusao(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const tabela = fd.get("tabela") === "entregas" ? "entregas" : "projeto_etapas";
  const id = z.uuid().safeParse(fd.get("id")); const projeto = z.uuid().safeParse(fd.get("projeto_id"));
  if (!id.success || !projeto.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const { error, count } = await s.from(tabela).update({ concluida_em: fd.get("concluir") === "1" ? new Date().toISOString() : null }, { count: "exact" }).eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  if (!count) return falha("Sem permissão para alterar este projeto.");
  revalidatePath(`/projetos/${projeto.data}`);
  return sucesso("Atualizado.");
}

export async function removerItemProjeto(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const tabelas = ["entregas", "projeto_etapas", "projeto_registros"] as const;
  const tabela = tabelas.find((t) => t === fd.get("tabela"));
  const id = z.uuid().safeParse(fd.get("id")); const projeto = z.uuid().safeParse(fd.get("projeto_id"));
  if (!tabela || !id.success || !projeto.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const { error, count } = await s.from(tabela).delete({ count: "exact" }).eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  if (!count) return falha("Sem permissão para remover.");
  revalidatePath(`/projetos/${projeto.data}`);
  return sucesso("Removido.");
}

export async function registrarNoProjeto(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const r = validar(idProjeto.extend({ tipo: v.opcao(chaves(REGISTRO_PROJETO)), descricao: v.obrigatorio("a descrição", 2000) }), fd);
  if (!r.ok) return r.estado;
  const s = await criarClienteServidor();
  const { error } = await s.from("projeto_registros").insert(r.dados);
  if (error) return falha(mensagemErro(error), fd);
  revalidatePath(`/projetos/${r.dados.projeto_id}`);
  return sucesso("Registro adicionado.");
}

export async function resolverRegistro(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id")); const projeto = z.uuid().safeParse(fd.get("projeto_id"));
  if (!id.success || !projeto.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const { error } = await s.from("projeto_registros").update({ resolvido_em: new Date().toISOString() }).eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/projetos/${projeto.data}`);
  return sucesso("Marcado como resolvido.");
}

export async function vincularParceiroProjeto(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const r = validar(idProjeto.extend({ parceiro_id: v.idObrigatorio("a organização") }), fd);
  if (!r.ok) return r.estado;
  const s = await criarClienteServidor();
  const { error } = await s.from("projeto_parceiros").upsert(r.dados, { ignoreDuplicates: true });
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/projetos/${r.dados.projeto_id}`);
  return sucesso("Organização vinculada.");
}

export async function arquivarProjeto(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(eGestao);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const arquivar = fd.get("arquivar") === "1";
  const { error } = await s.from("projetos").update({ arquivado_em: arquivar ? new Date().toISOString() : null }).eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/projetos/${id.data}`);
  revalidatePath("/projetos");
  return sucesso(arquivar ? "Projeto arquivado." : "Projeto restaurado.");
}
