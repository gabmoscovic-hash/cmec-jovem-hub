import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import { eArea, ePapel, type Acesso, type Area, type Papel } from "@/lib/permissoes";

export type Sessao = {
  userId: string;
  email: string | null;
  nome: string;
  papel: Papel;
  area: Area | null;
  ativo: boolean;
  membroId: string | null;
};

/** Sessão da usuária autenticada (validada junto ao Supabase Auth, não apenas pelo cookie). */
export const obterSessao = cache(async (): Promise<Sessao | null> => {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const [{ data: perfil }, { data: membro }] = await Promise.all([
    supabase.from("perfis").select("nome, papel, area, ativo").eq("id", data.user.id).maybeSingle(),
    supabase.from("membros_equipe").select("id, nome").eq("perfil_id", data.user.id).maybeSingle(),
  ]);
  const papel: Papel = perfil?.ativo && ePapel(perfil.papel) ? perfil.papel : "sem_acesso";
  return {
    userId: data.user.id,
    email: data.user.email ?? null,
    nome: membro?.nome || perfil?.nome || data.user.email || "Usuária",
    papel,
    area: eArea(perfil?.area) ? perfil.area : null,
    ativo: Boolean(perfil?.ativo),
    membroId: membro?.id ?? null,
  };
});

/** Exige sessão com papel autorizado; redireciona caso contrário. */
/** Exige sessão; contas de associada só acessam a Ceci (o banco também as impede de ler o resto). */
export async function exigirSessao(permitido?: (a: Acesso) => boolean, opcoes?: { permiteAssociada?: boolean }): Promise<Sessao> {
  const s = await obterSessao();
  if (!s) redirect("/login");
  if (s.papel === "sem_acesso") redirect("/aguardando-acesso");
  if (s.papel === "associada" && !opcoes?.permiteAssociada) redirect("/ceci");
  if (permitido && !permitido(s)) redirect("/sem-permissao");
  return s;
}
