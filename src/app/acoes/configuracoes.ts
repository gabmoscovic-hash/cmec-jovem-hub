"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";
import { falha, mensagemErro, sessaoParaAcao, sucesso, validar } from "@/lib/acoes";
import type { EstadoForm } from "@/lib/estado-form";
import { AREAS, eGestao, podeAdministrarAcessos, podeConfigurar, papeisAtribuiveis, PAPEIS } from "@/lib/permissoes";
import { v } from "@/lib/validacao";

export async function alterarPapel(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeAdministrarAcessos);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id")); const papel = z.enum(PAPEIS).safeParse(fd.get("papel"));
  if (!id.success || !papel.success) return falha("Seleção inválida.");
  if (!papeisAtribuiveis(auth.sessao).includes(papel.data)) return falha("Você não pode atribuir este papel.");
  if (id.data === auth.sessao.userId) return falha("Por segurança, peça a outra pessoa autorizada para alterar o seu próprio papel.");
  const s = await criarClienteServidor();
  const { error, count } = await s.from("perfis").update({ papel: papel.data }, { count: "exact" }).eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  if (!count) return falha("Sem permissão.");
  revalidatePath("/configuracoes");
  return sucesso("Papel atualizado.");
}

export async function alterarArea(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeAdministrarAcessos);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id"));
  const bruto = fd.get("area");
  const area = bruto === "" ? { success: true as const, data: null } : z.enum(AREAS).safeParse(bruto);
  if (!id.success || !area.success) return falha("Seleção inválida.");
  const s = await criarClienteServidor();
  const { error, count } = await s.from("perfis").update({ area: area.data }, { count: "exact" }).eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  if (!count) return falha("Sem permissão.");
  revalidatePath("/configuracoes");
  return sucesso("Área atualizada.");
}

export async function alternarAcesso(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeAdministrarAcessos);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return falha("Registro inválido.");
  if (id.data === auth.sessao.userId) return falha("Você não pode desativar o próprio acesso.");
  const s = await criarClienteServidor();
  const { error } = await s.from("perfis").update({ ativo: fd.get("ativo") === "1" }).eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  revalidatePath("/configuracoes");
  return sucesso("Acesso atualizado.");
}

export async function vincularMembro(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(eGestao);
  if (!auth.ok) return auth.estado;
  const perfil = z.uuid().safeParse(fd.get("perfil_id")); const membro = fd.get("membro_id");
  if (!perfil.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  await s.from("membros_equipe").update({ perfil_id: null }).eq("perfil_id", perfil.data);
  if (membro) {
    const m = z.uuid().safeParse(membro);
    if (!m.success) return falha("Seleção inválida.");
    const { error } = await s.from("membros_equipe").update({ perfil_id: perfil.data }).eq("id", m.data);
    if (error) return falha(mensagemErro(error));
  }
  revalidatePath("/configuracoes");
  return sucesso("Vínculo atualizado.");
}

const esquemaStatus = z.object({ id: v.id(), codigo: v.texto(60), nome: v.obrigatorio("o nome", 120), ordem: v.inteiro(), conta_como_ativa: v.booleano(), ativo: v.booleano() });
export async function salvarStatus(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(eGestao);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaStatus, fd);
  if (!r.ok) return r.estado;
  const { id, codigo, ...dados } = r.dados;
  const s = await criarClienteServidor();
  const cod = codigo ?? dados.nome.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const { error } = id ? await s.from("status_associada").update({ ...dados, ordem: dados.ordem ?? 99 }).eq("id", id)
    : await s.from("status_associada").insert({ ...dados, codigo: cod, ordem: dados.ordem ?? 99 });
  if (error) return falha(mensagemErro(error), fd);
  revalidatePath("/configuracoes");
  return sucesso("Status salvo.");
}

const esquemaEtapa = z.object({ id: v.id(), nome: v.obrigatorio("o nome", 120), descricao: v.texto(500), ordem: z.coerce.number().int().min(1, "Ordem inválida."), ativo: v.booleano() });
export async function salvarEtapaJornada(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(eGestao);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaEtapa, fd);
  if (!r.ok) return r.estado;
  const { id, ...dados } = r.dados;
  const s = await criarClienteServidor();
  const { error } = id ? await s.from("etapas_jornada").update(dados).eq("id", id) : await s.from("etapas_jornada").insert(dados);
  if (error) return falha(error.code === "23505" ? "Já existe uma etapa com este nome ou esta ordem." : mensagemErro(error), fd);
  revalidatePath("/configuracoes");
  revalidatePath("/jornada");
  return sucesso("Etapa salva.");
}

export async function salvarParametro(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeConfigurar);
  if (!auth.ok) return auth.estado;
  const chave = z.enum(["dias_sem_acompanhamento", "definicao_associada", "nome_nucleo"]).safeParse(fd.get("chave"));
  if (!chave.success) return falha("Parâmetro inválido.");
  const bruto = String(fd.get("valor") ?? "").trim();
  let valor: unknown = bruto;
  if (chave.data === "dias_sem_acompanhamento") {
    const n = Number(bruto);
    if (!Number.isInteger(n) || n < 1 || n > 365) return falha("Informe um número de dias entre 1 e 365.");
    valor = n;
  } else if (!bruto) return falha("Informe um valor.");
  const s = await criarClienteServidor();
  const { error } = await s.from("configuracoes").update({ valor }).eq("chave", chave.data);
  if (error) return falha(mensagemErro(error));
  revalidatePath("/configuracoes");
  return sucesso("Parâmetro salvo.");
}
