"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";
import { falha, mensagemErro, sessaoParaAcao, sucesso, validar } from "@/lib/acoes";
import type { EstadoForm } from "@/lib/estado-form";
import { eGestao, podeEditar, podeEditarParcerias, podeEditarMarketing, podeEditarInternas } from "@/lib/permissoes";
import { chaves, v } from "@/lib/validacao";
import { CANAL, CLASSIFICACAO, CONTEUDO_STATUS, DOCUMENTO_CATEGORIA, INTERACAO_TIPO, OPORTUNIDADE_CATEGORIA, OPORTUNIDADE_STATUS, PARCERIA_CATEGORIA, PARCERIA_ETAPA } from "@/lib/rotulos";

type Tabela = "oportunidades" | "parceiros" | "conteudos" | "documentos" | "reunioes";

/** Insere ou atualiza um registro simples e revalida a listagem. */
async function gravar(tabela: Tabela, id: string | null, dados: Record<string, unknown>, fd: FormData, caminho: string) {
  const s = await criarClienteServidor();
  if (id) {
    const { error, count } = await s.from(tabela).update(dados, { count: "exact" }).eq("id", id);
    if (error) return { estado: falha(mensagemErro(error), fd) };
    if (!count) return { estado: falha("Você não tem permissão para editar este registro.", fd) };
    revalidatePath(caminho);
    return { id };
  }
  const { data, error } = await s.from(tabela).insert(dados).select("id").single();
  if (error) return { estado: falha(mensagemErro(error), fd) };
  revalidatePath(caminho);
  return { id: data.id as string };
}

// --- Oportunidades -------------------------------------------------------
const esquemaOportunidade = z.object({
  id: v.id(), titulo: v.obrigatorio("o título", 200), descricao: v.texto(), categoria: v.opcao(chaves(OPORTUNIDADE_CATEGORIA), "outro"),
  publico_elegivel: v.texto(500), organizacao: v.texto(200), publicada_em: v.data(), prazo: v.data(), link: v.url(),
  criterios_elegibilidade: v.texto(), status: v.opcao(chaves(OPORTUNIDADE_STATUS).filter((x) => x !== "prazo_encerrado") as ["rascunho", ...string[]], "rascunho"), observacoes: v.texto(),
});
export async function salvarOportunidade(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarParcerias);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaOportunidade, fd);
  if (!r.ok) return r.estado;
  const { id, ...dados } = r.dados;
  const g = await gravar("oportunidades", id, dados, fd, "/oportunidades");
  if (g.estado) return g.estado;
  if (id) redirect(`/oportunidades?id=${id}&salvo=1`);
  return sucesso("Oportunidade cadastrada.");
}

export async function encaminharOportunidade(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarParcerias);
  if (!auth.ok) return auth.estado;
  const op = z.uuid().safeParse(fd.get("oportunidade_id"));
  const ids = fd.getAll("associadas[]").map(String).filter((x) => z.uuid().safeParse(x).success);
  if (!op.success) return falha("Oportunidade inválida.");
  if (!ids.length) return falha("Selecione ao menos uma associada.");
  const s = await criarClienteServidor();
  const { error } = await s.from("oportunidade_encaminhamentos").upsert(ids.map((a) => ({ oportunidade_id: op.data, associada_id: a })), { onConflict: "oportunidade_id,associada_id", ignoreDuplicates: true });
  if (error) return falha(mensagemErro(error));
  revalidatePath("/oportunidades");
  return sucesso(`Encaminhamento registrado para ${ids.length} associada(s). Nenhuma mensagem foi enviada automaticamente.`);
}

export async function registrarInteresse(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const op = z.uuid().safeParse(fd.get("oportunidade_id")); const a = z.uuid().safeParse(fd.get("associada_id"));
  if (!op.success || !a.success) return falha("Registro inválido.");
  const val = fd.get("interesse"); const interesse = val === "sim" ? true : val === "nao" ? false : null;
  const s = await criarClienteServidor();
  const { error } = await s.from("oportunidade_encaminhamentos").update({ manifestou_interesse: interesse }).match({ oportunidade_id: op.data, associada_id: a.data });
  if (error) return falha(mensagemErro(error));
  revalidatePath("/oportunidades");
  return sucesso("Atualizado.");
}

// --- Parcerias -----------------------------------------------------------
const esquemaParceiro = z.object({
  id: v.id(), nome: v.obrigatorio("o nome da organização", 200), categoria: v.opcao(chaves(PARCERIA_CATEGORIA), "outros"),
  contato_nome: v.texto(200), contato_cargo: v.texto(200), site: v.url(), cidade: v.texto(120), tipo_relacionamento: v.texto(200),
  responsavel_id: v.id(), etapa: v.opcao(chaves(PARCERIA_ETAPA), "identificado"), evidencia_confirmacao: v.texto(1000),
  proxima_acao: v.texto(300), proxima_acao_em: v.data(), email: v.email(), telefone: v.texto(40),
});
export async function salvarParceiro(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarParcerias);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaParceiro, fd);
  if (!r.ok) return r.estado;
  const { id, email, telefone, ...dados } = r.dados;
  if ((dados.etapa === "confirmada" || dados.etapa === "manutencao") && !dados.evidencia_confirmacao) {
    return { ...falha("Revise os campos.", fd), erros: { evidencia_confirmacao: "Informe o registro que justifica a parceria confirmada (termo, ofício, ata…)." } };
  }
  const g = await gravar("parceiros", id, dados, fd, "/parcerias");
  if (g.estado) return g.estado;
  if (fd.get("inclui_contatos") === "1") {
    const s = await criarClienteServidor();
    const { error } = await s.from("parceiros_contatos").upsert({ parceiro_id: g.id, email, telefone });
    if (error) return falha(`Organização salva, mas o contato não: ${mensagemErro(error)}`, fd);
  }
  redirect(`/parcerias/${g.id}?salvo=1`);
}

export async function registrarInteracao(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarParcerias);
  if (!auth.ok) return auth.estado;
  const r = validar(z.object({ parceiro_id: v.idObrigatorio("a organização"), data: v.dataObrigatoria("a data"), tipo: v.opcao(chaves(INTERACAO_TIPO), "contato"), resumo: v.obrigatorio("o resumo", 2000) }), fd);
  if (!r.ok) return r.estado;
  const s = await criarClienteServidor();
  const { error } = await s.from("parceiro_interacoes").insert(r.dados);
  if (error) return falha(mensagemErro(error), fd);
  revalidatePath(`/parcerias/${r.dados.parceiro_id}`);
  return sucesso("Interação registrada.");
}

// --- Comunicação ---------------------------------------------------------
const esquemaConteudo = z.object({
  id: v.id(), titulo: v.obrigatorio("o título", 200), objetivo: v.texto(), canal: v.opcao(chaves(CANAL), "instagram"), formato: v.texto(120),
  projeto_id: v.id(), evento_id: v.id(), publico_alvo: v.texto(300), responsavel_id: v.id(), data_planejada: v.data(),
  status: v.opcao(chaves(CONTEUDO_STATUS), "ideia"), texto: v.texto(10000), link_material: v.url(), link_publicacao: v.url(),
  resultados: v.texto(), observacoes: v.texto(),
});
export async function salvarConteudo(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarMarketing);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaConteudo, fd);
  if (!r.ok) return r.estado;
  const { id, ...dados } = r.dados;
  if (dados.status === "publicado" && !dados.link_publicacao && dados.canal !== "whatsapp" && dados.canal !== "email") {
    return { ...falha("Revise os campos.", fd), erros: { link_publicacao: "Informe o link da publicação para marcá-la como publicada." } };
  }
  const g = await gravar("conteudos", id, dados, fd, "/comunicacao");
  if (g.estado) return g.estado;
  if (id) redirect(`/comunicacao?id=${id}&salvo=1`);
  return sucesso("Conteúdo registrado.");
}

export async function mudarStatusConteudo(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarMarketing);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id")); const st = z.enum(chaves(CONTEUDO_STATUS)).safeParse(fd.get("status"));
  if (!id.success || !st.success) return falha("Seleção inválida.");
  const s = await criarClienteServidor();
  if (st.data === "publicado") {
    const { data } = await s.from("conteudos").select("link_publicacao, canal").eq("id", id.data).maybeSingle();
    if (data && !data.link_publicacao && !["whatsapp", "email"].includes(data.canal)) return falha("Abra o conteúdo e informe o link da publicação.");
  }
  const { error } = await s.from("conteudos").update({ status: st.data }).eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  revalidatePath("/comunicacao");
  return sucesso("Status atualizado.");
}

// --- Documentos ----------------------------------------------------------
const esquemaDocumento = z.object({
  id: v.id(), nome: v.obrigatorio("o nome", 200), descricao: v.texto(), categoria: v.opcao(chaves(DOCUMENTO_CATEGORIA), "outros"),
  url_externa: v.url(), projeto_id: v.id(), evento_id: v.id(), classificacao: v.opcao(chaves(CLASSIFICACAO), "interno"),
});
const TIPOS_PERMITIDOS = ["application/pdf", "image/png", "image/jpeg", "text/plain", "text/csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/msword", "application/vnd.ms-excel"];
const LIMITE_BYTES = 20 * 1024 * 1024;

export async function salvarDocumento(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(eGestao);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaDocumento, fd);
  if (!r.ok) return r.estado;
  const { id, ...dados } = r.dados;
  const arquivo = fd.get("arquivo");
  const temArquivo = arquivo instanceof File && arquivo.size > 0;
  const s = await criarClienteServidor();
  let storage_path: string | undefined;
  if (temArquivo) {
    if (arquivo.size > LIMITE_BYTES) return { ...falha("Revise os campos.", fd), erros: { arquivo: "O arquivo deve ter até 20 MB." } };
    if (!TIPOS_PERMITIDOS.includes(arquivo.type)) return { ...falha("Revise os campos.", fd), erros: { arquivo: "Formato não permitido. Use PDF, Office, imagem ou texto." } };
    const nomeSeguro = arquivo.name.normalize("NFD").replace(/[^\w.-]+/g, "_").slice(-80);
    storage_path = `${crypto.randomUUID()}/${nomeSeguro}`;
    const { error } = await s.storage.from("documentos").upload(storage_path, arquivo, { contentType: arquivo.type, upsert: false });
    if (error) return falha("Não foi possível enviar o arquivo. Verifique se o armazenamento está configurado (bucket “documentos”).", fd);
  }
  if (!id && !temArquivo && !dados.url_externa) return { ...falha("Revise os campos.", fd), erros: { url_externa: "Envie um arquivo ou informe um link." } };
  const g = await gravar("documentos", id, { ...dados, ...(storage_path ? { storage_path } : {}) }, fd, "/documentos");
  if (g.estado) {
    if (storage_path) await s.storage.from("documentos").remove([storage_path]);
    return g.estado;
  }
  return sucesso(id ? "Documento atualizado." : "Documento cadastrado.");
}

export async function excluirDocumento(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(eGestao);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const { data: doc } = await s.from("documentos").select("storage_path").eq("id", id.data).maybeSingle();
  const { error, count } = await s.from("documentos").delete({ count: "exact" }).eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  if (!count) return falha("Somente quem enviou ou a gestão pode excluir.");
  if (doc?.storage_path) await s.storage.from("documentos").remove([doc.storage_path]);
  revalidatePath("/documentos");
  return sucesso("Documento excluído.");
}

// --- Reuniões ------------------------------------------------------------
const esquemaReuniao = z.object({ id: v.id(), titulo: v.obrigatorio("o título", 200), data: v.dataHoraObrigatoria("a data e o horário"), pauta: v.texto(), resumo: v.texto(10000), projeto_id: v.id() });
export async function salvarReuniao(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarInternas);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaReuniao, fd);
  if (!r.ok) return r.estado;
  const { id, ...dados } = r.dados;
  const participantes = fd.getAll("participantes[]").map(String).filter((x) => z.uuid().safeParse(x).success);
  const g = await gravar("reunioes", id, dados, fd, "/reunioes");
  if (g.estado) return g.estado;
  const s = await criarClienteServidor();
  await s.from("reuniao_participantes").delete().eq("reuniao_id", g.id!);
  if (participantes.length) {
    const { error } = await s.from("reuniao_participantes").insert(participantes.map((m) => ({ reuniao_id: g.id, membro_id: m })));
    if (error) return falha(mensagemErro(error), fd);
  }
  redirect(`/reunioes/${g.id}?salvo=1`);
}

export async function registrarDecisao(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarInternas);
  if (!auth.ok) return auth.estado;
  const r = validar(z.object({ reuniao_id: v.idObrigatorio("a reunião"), descricao: v.obrigatorio("a decisão", 2000) }), fd);
  if (!r.ok) return r.estado;
  const s = await criarClienteServidor();
  const { error } = await s.from("decisoes").insert(r.dados);
  if (error) return falha(mensagemErro(error), fd);
  revalidatePath(`/reunioes/${r.dados.reuniao_id}`);
  return sucesso("Decisão registrada.");
}

export async function registrarEncaminhamento(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarInternas);
  if (!auth.ok) return auth.estado;
  const r = validar(z.object({ reuniao_id: v.idObrigatorio("a reunião"), descricao: v.obrigatorio("o encaminhamento", 1000), responsavel_id: v.id(), prazo: v.data() }), fd);
  if (!r.ok) return r.estado;
  const s = await criarClienteServidor();
  const { data, error } = await s.from("encaminhamentos").insert(r.dados).select("id").single();
  if (error) return falha(mensagemErro(error), fd);
  if (fd.get("gerar_tarefa") === "on") {
    const { error: e2 } = await s.rpc("gerar_tarefa_de_encaminhamento", { p_encaminhamento: data.id });
    if (e2) return falha(`Encaminhamento salvo, mas a tarefa não foi criada: ${mensagemErro(e2)}`);
  }
  revalidatePath(`/reunioes/${r.dados.reuniao_id}`);
  revalidatePath("/tarefas");
  return sucesso("Encaminhamento registrado.");
}

export async function gerarTarefaEncaminhamento(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id")); const reuniao = z.uuid().safeParse(fd.get("reuniao_id"));
  if (!id.success || !reuniao.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const { error } = await s.rpc("gerar_tarefa_de_encaminhamento", { p_encaminhamento: id.data });
  if (error) return falha(mensagemErro(error));
  revalidatePath(`/reunioes/${reuniao.data}`);
  return sucesso("Tarefa criada.");
}
