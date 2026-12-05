"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";
import { falha, mensagemErro, sessaoParaAcao, sucesso, validar } from "@/lib/acoes";
import type { EstadoForm } from "@/lib/estado-form";
import { PAPEIS, eGestao, podeEditar, podeEditarInternas, podeEditarMarketing, podeEditarParcerias, type Acesso } from "@/lib/permissoes";
import { chaves, v } from "@/lib/validacao";
import { AREA, CIDADE_STATUS, REDE } from "@/lib/rotulos";
import { CIDADES_SP } from "@/lib/cidades-sp";

type Tabela = "prospeccao" | "cidades_atuacao" | "redes_registros" | "whatsapp_mensagens" | "agenda_semanal" | "contas_oficiais" | "acessos_previstos";

async function salvarSimples(
  permitido: (a: Acesso) => boolean, tabela: Tabela, esquema: z.ZodType<{ id?: string | null } & Record<string, unknown>>,
  fd: FormData, caminho: string, msg: string, chave = "id",
): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(permitido);
  if (!auth.ok) return auth.estado;
  const r = validar(esquema, fd);
  if (!r.ok) return r.estado;
  const { id, ...dados } = r.dados as Record<string, unknown> & { id?: string | null };
  const s = await criarClienteServidor();
  if (id) {
    const { error, count } = await s.from(tabela).update(dados, { count: "exact" }).eq(chave, id);
    if (error) return falha(mensagemErro(error), fd);
    if (!count) return falha("Você não tem permissão para editar este registro.", fd);
  } else {
    const { error } = await s.from(tabela).insert(dados);
    if (error) return falha(mensagemErro(error), fd);
  }
  revalidatePath(caminho);
  return sucesso(msg);
}

async function excluirSimples(permitido: (a: Acesso) => boolean, tabela: Tabela, fd: FormData, caminho: string, chave = "id"): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(permitido);
  if (!auth.ok) return auth.estado;
  const id = String(fd.get(chave) ?? "");
  if (!id) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const { error, count } = await s.from(tabela).delete({ count: "exact" }).eq(chave, id);
  if (error) return falha(mensagemErro(error));
  if (!count) return falha("Você não tem permissão para excluir este registro.");
  revalidatePath(caminho);
  return sucesso("Removido.");
}

// --- Banco de dados (prospecção) — Relações Internas -----------------------
const esquemaProspeccao = z.object({
  id: v.id(), nome_completo: v.obrigatorio("o nome", 200), apelido: v.texto(80), faculdade: v.texto(200), cidade: v.texto(120),
  idade: z.preprocess((x) => (x === "" || x == null ? null : Number(x)), z.number().int().min(10, "Idade inválida.").max(99, "Idade inválida.").nullable()),
  indicacao: v.texto(200), email: v.email(), telefone: v.texto(40), quem_enviou: v.texto(120), observacoes: v.texto(),
});
export async function salvarProspeccao(_: EstadoForm, fd: FormData) {
  return salvarSimples(podeEditarInternas, "prospeccao", esquemaProspeccao, fd, "/banco-de-dados", "Registro salvo no banco de dados.");
}
export async function excluirProspeccao(_: EstadoForm, fd: FormData) {
  return excluirSimples(eGestao, "prospeccao", fd, "/banco-de-dados");
}

// --- Cidades de SP — Relações Externas ------------------------------------
const esquemaCidade = z.object({
  id: v.id(),
  cidade: z.string().refine((c) => CIDADES_SP.includes(c), "Escolha um município de SP."),
  status: v.opcao(chaves(CIDADE_STATUS), "em_prospeccao"),
  associadas: z.preprocess((x) => (x === "" || x == null ? 0 : Number(x)), z.number().int().min(0)),
  responsavel_id: v.id(), observacoes: v.texto(1000),
});
export async function salvarCidade(_: EstadoForm, fd: FormData) {
  return salvarSimples(podeEditarParcerias, "cidades_atuacao", esquemaCidade, fd, "/cidades", "Cidade salva.");
}
export async function excluirCidade(_: EstadoForm, fd: FormData) {
  return excluirSimples(podeEditarParcerias, "cidades_atuacao", fd, "/cidades");
}

// --- Redes sociais — Marketing --------------------------------------------
const esquemaRede = z.object({
  id: v.id(),
  rede: v.opcao(chaves(REDE)),
  mes: z.string().regex(/^\d{4}-\d{2}$/, "Informe o mês.").transform((m) => `${m}-01`),
  seguidores: v.inteiro(), publicacoes: v.inteiro(), alcance: v.inteiro(),
  engajamento: v.valor(), observacoes: v.texto(500),
});
export async function salvarRegistroRede(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarMarketing);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaRede, fd);
  if (!r.ok) return r.estado;
  const { id, ...dados } = r.dados;
  void id;
  const s = await criarClienteServidor();
  const { error } = await s.from("redes_registros").upsert(dados, { onConflict: "rede,mes" });
  if (error) return falha(mensagemErro(error), fd);
  revalidatePath("/redes-sociais");
  revalidatePath("/relatorios");
  return sucesso("Números do mês registrados.");
}
export async function excluirRegistroRede(_: EstadoForm, fd: FormData) {
  return excluirSimples(podeEditarMarketing, "redes_registros", fd, "/redes-sociais");
}

// --- Grupo do WhatsApp — Relações Internas ---------------------------------
const esquemaMensagem = z.object({
  id: v.id(), tipo: v.obrigatorio("o tipo", 60), texto: v.obrigatorio("o texto", 4000), enviar_em: v.texto(80),
});
export async function salvarMensagem(_: EstadoForm, fd: FormData) {
  return salvarSimples(podeEditarInternas, "whatsapp_mensagens", esquemaMensagem, fd, "/whatsapp", "Mensagem adicionada à fila.");
}
export async function marcarMensagemEnviada(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditarInternas);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return falha("Registro inválido.");
  const enviada = fd.get("enviada") === "1";
  const s = await criarClienteServidor();
  const { error } = await s.from("whatsapp_mensagens")
    .update({ status: enviada ? "enviada" : "na_fila", enviada_em: enviada ? new Date().toISOString() : null }).eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  revalidatePath("/whatsapp");
  return sucesso(enviada ? "Marcada como enviada." : "Voltou para a fila.");
}
export async function excluirMensagem(_: EstadoForm, fd: FormData) {
  return excluirSimples(podeEditarInternas, "whatsapp_mensagens", fd, "/whatsapp");
}

// --- Agenda semanal — cada integrante a sua --------------------------------
const esquemaAgenda = z.object({
  id: v.id(), membro_id: v.idObrigatorio("a integrante"),
  dia_semana: z.coerce.number().int().min(1).max(7), atividade: v.obrigatorio("a atividade", 300),
});
export async function salvarAgenda(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeEditar);
  if (!auth.ok) return auth.estado;
  if (!eGestao(auth.sessao) && fd.get("membro_id") !== auth.sessao.membroId) return falha("Você só pode editar a sua própria agenda.", fd);
  return salvarSimples(podeEditar, "agenda_semanal", esquemaAgenda, fd, "/tarefas", "Agenda atualizada.");
}
export async function excluirAgenda(_: EstadoForm, fd: FormData) {
  return excluirSimples(podeEditar, "agenda_semanal", fd, "/tarefas");
}

// --- Acessos e contas oficiais — presidência --------------------------------
const esquemaConta = z.object({
  id: v.id(), conta: v.obrigatorio("a conta", 120), login: v.obrigatorio("o login", 200), responsavel_id: v.id(),
  onde_senha: v.texto(200).refine((x) => !x || !/senha\s*[:=]/i.test(x), "Registre apenas ONDE a senha está guardada, nunca a senha."),
  dois_fatores: v.obrigatorio("a situação da verificação em duas etapas", 60),
});
export async function salvarConta(_: EstadoForm, fd: FormData) {
  return salvarSimples(eGestao, "contas_oficiais", esquemaConta, fd, "/acessos", "Conta salva.");
}

const esquemaAcesso = z.object({
  email: z.preprocess((x) => (typeof x === "string" ? x.trim().toLowerCase() : x), z.email("Informe um e-mail válido.")),
  nome: v.obrigatorio("o nome", 200),
  papel: z.enum(PAPEIS),
  area: v.opcaoOpcional(chaves(AREA)),
});
export async function salvarAcessoPrevisto(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(eGestao);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaAcesso, fd);
  if (!r.ok) return r.estado;
  const s = await criarClienteServidor();
  const { error } = await s.from("acessos_previstos").upsert(r.dados, { onConflict: "email" });
  if (error) return falha(mensagemErro(error), fd);
  // Se a pessoa já tem conta, aplica o papel e a área imediatamente.
  await s.from("perfis").update({ papel: r.dados.papel, area: r.dados.area }).eq("email", r.dados.email);
  revalidatePath("/acessos");
  return sucesso("Acesso autorizado. Envie o convite pelo Supabase (Authentication → Users → Invite) para este e-mail.");
}
export async function excluirAcessoPrevisto(_: EstadoForm, fd: FormData) {
  return excluirSimples(eGestao, "acessos_previstos", fd, "/acessos", "email");
}
