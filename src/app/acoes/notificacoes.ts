"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";
import { falha, mensagemErro, sessaoParaAcao, sucesso } from "@/lib/acoes";
import type { EstadoForm } from "@/lib/estado-form";
import { podeLer } from "@/lib/permissoes";

export async function marcarLidas(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const auth = await sessaoParaAcao(podeLer);
  if (!auth.ok) return auth.estado;
  const id = fd.get("id");
  const s = await criarClienteServidor();
  let q = s.from("notificacoes").update({ lida_em: new Date().toISOString() }).eq("perfil_id", auth.sessao.userId).is("lida_em", null);
  if (id) { const r = z.uuid().safeParse(id); if (!r.success) return falha("Registro inválido."); q = q.eq("id", r.data); }
  const { error } = await q;
  if (error) return falha(mensagemErro(error));
  revalidatePath("/", "layout");
  return sucesso("Marcadas como lidas.");
}
