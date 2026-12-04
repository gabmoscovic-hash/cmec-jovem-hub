"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";
import { falha, mensagemErro, sessaoParaAcao, sucesso, validar } from "@/lib/acoes";
import type { EstadoForm } from "@/lib/estado-form";
import { eGestao, podeEditar, podeEditarAssociadas } from "@/lib/permissoes";
import { chaves, v } from "@/lib/validacao";
import { ACOMPANHAMENTO_TIPO, FUNCAO_PARTICIPANTE } from "@/lib/rotulos";

const esquemaAssociada = z.object({
  id: v.id(),
  nome_completo: v.obrigatorio("o nome completo", 200),
  nome_preferencia: v.texto(120),
  cidade: v.texto(120),
  estado: v.texto(2),
  instituicao_ensino: v.texto(200),
  curso: v.texto(200),
  etapa_formacao: v.texto(120),
  area_interesse: v.texto(200),
  possui_empresa: z.preprocess((x) => (x === "sim" ? true : x === "nao" ? false : null), z.boolean().nullable()),
  empresa: v.texto(300),
  sobre: v.texto(4000),
  interesses_desenvolvimento: v.texto(),
  experiencia_empreendedorismo: v.texto(),
  experiencia_lideranca: v.texto(),
  data_entrada: v.data(),
  origem_contato: v.texto(200),
  publico_menor: v.booleano(),
  responsavel_id: v.id(),
  status_id: v.idObrigatorio("o status"),
  etapa_id: v.id(),
  trilha: v.opcaoOpcional(["essencia", "lideranca"] as const),
  // dados pessoais (tabela restrita)
  email: v.email(),
  telefone: v.texto(40),
  data_nascimento: v.data(),
  observacoes_administrativas: v.texto(),
  consentimento_comunicacao: v.booleano(),
  consentimento_uso_imagem: v.booleano(),
  autorizacao_responsavel_legal: v.booleano(),
});

export async function salvarAssociada(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarAssociadas);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaAssociada, fd);
  if (!r.ok) return r.estado;
  const { id, email, telefone, data_nascimento, observacoes_administrativas, consentimento_comunicacao, consentimento_uso_imagem, autorizacao_responsavel_legal, ...dados } = r.dados;
  if (data_nascimento && data_nascimento > new Date().toISOString().slice(0, 10)) {
    return { ...falha("Revise os campos destacados.", fd), erros: { data_nascimento: "A data de nascimento não pode estar no futuro." } };
  }
  const s = await criarClienteServidor();
  let associadaId = id;
  if (id) {
    const { error } = await s.from("associadas").update(dados).eq("id", id);
    if (error) return falha(mensagemErro(error), fd);
  } else {
    const { data, error } = await s.from("associadas").insert(dados).select("id").single();
    if (error) return falha(mensagemErro(error), fd);
    associadaId = data.id;
  }

  if (fd.get("inclui_pessoais") === "1") {
    const { data: atual } = await s.from("associadas_dados_pessoais")
      .select("consentimento_comunicacao, consentimento_uso_imagem, autorizacao_responsavel_legal, consentimentos_registrados_em")
      .eq("associada_id", associadaId!).maybeSingle();
    const mudouConsentimento = !atual
      ? consentimento_comunicacao || consentimento_uso_imagem || autorizacao_responsavel_legal
      : atual.consentimento_comunicacao !== consentimento_comunicacao || atual.consentimento_uso_imagem !== consentimento_uso_imagem || atual.autorizacao_responsavel_legal !== autorizacao_responsavel_legal;
    const { error } = await s.from("associadas_dados_pessoais").upsert({
      associada_id: associadaId, email, telefone, data_nascimento, observacoes_administrativas,
      consentimento_comunicacao, consentimento_uso_imagem, autorizacao_responsavel_legal,
      consentimentos_registrados_em: mudouConsentimento ? new Date().toISOString() : atual?.consentimentos_registrados_em ?? null,
    });
    if (error) return falha(`Cadastro salvo, mas os dados de contato não: ${mensagemErro(error)}`, fd);
  }
  revalidatePath("/associadas");
  revalidatePath("/jornada");
  redirect(`/associadas/${associadaId}?salvo=1`);
}

const esquemaAcompanhamento = z.object({
  associada_id: v.idObrigatorio("a associada"),
  tipo: v.opcao(chaves(ACOMPANHAMENTO_TIPO), "contato"),
  resumo: v.obrigatorio("um resumo", 2000),
  proxima_acao: v.texto(300),
  proxima_acao_em: v.data(),
});
export async function registrarAcompanhamento(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarAssociadas);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaAcompanhamento, fd);
  if (!r.ok) return r.estado;
  const s = await criarClienteServidor();
  const { error } = await s.from("acompanhamentos").insert({ ...r.dados, registrado_por: auth.sessao.userId });
  if (error) return falha(mensagemErro(error), fd);
  revalidatePath(`/associadas/${r.dados.associada_id}`);
  revalidatePath("/jornada");
  return sucesso("Acompanhamento registrado.");
}

const esquemaEtapa = z.object({ associada_id: v.idObrigatorio("a associada"), etapa_id: v.id(), proxima_acao: v.texto(300), proxima_acao_em: v.data() });
export async function moverEtapa(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarAssociadas);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaEtapa, fd);
  if (!r.ok) return r.estado;
  const { associada_id, ...resto } = r.dados;
  const mudancas: Record<string, unknown> = { etapa_id: resto.etapa_id };
  if (fd.has("proxima_acao")) Object.assign(mudancas, { proxima_acao: resto.proxima_acao, proxima_acao_em: resto.proxima_acao_em });
  const s = await criarClienteServidor();
  const { error } = await s.from("associadas").update(mudancas).eq("id", associada_id);
  if (error) return falha(mensagemErro(error));
  revalidatePath("/jornada");
  revalidatePath(`/associadas/${associada_id}`);
  return sucesso("Jornada atualizada.");
}

export async function arquivarAssociada(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarAssociadas);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return falha("Registro inválido.");
  const arquivar = fd.get("arquivar") === "1";
  const s = await criarClienteServidor();
  const { error } = await s.from("associadas").update({ arquivada_em: arquivar ? new Date().toISOString() : null }).eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/associadas/${id.data}`);
  revalidatePath("/associadas");
  return sucesso(arquivar ? "Cadastro arquivado." : "Cadastro reativado.");
}

export async function anonimizarAssociada(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(eGestao);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const { error } = await s.rpc("anonimizar_associada", { p_associada: id.data });
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/associadas/${id.data}`);
  return sucesso("Dados pessoais removidos. Os registros agregados foram preservados.");
}

export async function excluirAssociada(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(eGestao);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const { error, count } = await s.from("associadas").delete({ count: "exact" }).eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  if (!count) return falha("Você não tem permissão para excluir este cadastro.");
  revalidatePath("/associadas");
  redirect("/associadas?excluida=1");
}

const esquemaVinculo = z.object({
  associada_id: v.idObrigatorio("a associada"), projeto_id: v.idObrigatorio("o projeto"),
  funcao: v.opcao(chaves(FUNCAO_PARTICIPANTE), "participante"), desde: v.data(),
});
export async function vincularProjeto(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaVinculo, fd);
  if (!r.ok) return r.estado;
  const s = await criarClienteServidor();
  const { error } = await s.from("projeto_participantes").upsert({ ...r.dados, desde: r.dados.desde ?? undefined });
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/associadas/${r.dados.associada_id}`);
  revalidatePath(`/projetos/${r.dados.projeto_id}`);
  return sucesso("Vínculo salvo.");
}

export async function encerrarVinculoProjeto(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const a = z.uuid().safeParse(fd.get("associada_id")); const p = z.uuid().safeParse(fd.get("projeto_id"));
  if (!a.success || !p.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const { error } = await s.from("projeto_participantes").update({ ate: new Date().toISOString().slice(0, 10) }).match({ associada_id: a.data, projeto_id: p.data });
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/associadas/${a.data}`);
  revalidatePath(`/projetos/${p.data}`);
  return sucesso("Vínculo encerrado (histórico preservado).");
}
