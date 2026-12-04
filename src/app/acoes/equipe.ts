"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";
import { falha, mensagemErro, sessaoParaAcao, sucesso, validar } from "@/lib/acoes";
import type { EstadoForm } from "@/lib/estado-form";
import { podeGerirEquipe } from "@/lib/permissoes";
import { chaves, v } from "@/lib/validacao";
import { AREA, SITUACAO_MEMBRO } from "@/lib/rotulos";

const esquemaMembro = z.object({
  id: v.id(),
  nome: v.obrigatorio("o nome", 200),
  email: v.email(),
  cargo: v.obrigatorio("o cargo ou função", 120),
  area_atuacao: v.texto(200),
  area: v.opcaoOpcional(chaves(AREA)),
  descricao: v.texto(),
  responsabilidades: v.texto(),
  data_inicio: v.data(),
  data_fim: v.data(),
  situacao: v.opcao(chaves(SITUACAO_MEMBRO), "ativa"),
  sucessora_id: v.id(),
});

export async function salvarMembro(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeGerirEquipe);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaMembro, fd);
  if (!r.ok) return r.estado;
  const { id, ...dados } = r.dados;
  if (dados.data_fim && dados.data_inicio && dados.data_fim < dados.data_inicio) return { ...falha("Revise os campos.", fd), erros: { data_fim: "O término deve ser posterior ao início." } };
  if (id && dados.sucessora_id === id) return { ...falha("Revise os campos.", fd), erros: { sucessora_id: "A sucessora deve ser outra pessoa." } };
  const s = await criarClienteServidor();
  const { error } = id ? await s.from("membros_equipe").update(dados).eq("id", id) : await s.from("membros_equipe").insert(dados);
  if (error) return falha(mensagemErro(error), fd);
  revalidatePath("/equipe");
  if (id) redirect("/equipe?salvo=1");
  return sucesso("Integrante cadastrada.");
}

const esquemaMandato = z.object({
  membro_id: v.idObrigatorio("a integrante"), cargo: v.obrigatorio("o cargo", 120),
  inicio: v.data(), fim: v.data(), observacao: v.texto(500),
});
export async function salvarMandato(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeGerirEquipe);
  if (!auth.ok) return auth.estado;
  const r = validar(esquemaMandato, fd);
  if (!r.ok) return r.estado;
  if (r.dados.fim && r.dados.inicio && r.dados.fim < r.dados.inicio) return { ...falha("Revise os campos.", fd), erros: { fim: "O término deve ser posterior ao início." } };
  const s = await criarClienteServidor();
  const { error } = await s.from("mandatos").insert(r.dados);
  if (error) return falha(mensagemErro(error), fd);
  revalidatePath("/equipe");
  return sucesso("Mandato registrado.");
}

export async function excluirMandato(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeGerirEquipe);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return falha("Registro inválido.");
  const s = await criarClienteServidor();
  const { error } = await s.from("mandatos").delete().eq("id", id.data);
  if (error) return falha(mensagemErro(error));
  revalidatePath("/equipe");
  return sucesso("Mandato removido.");
}
