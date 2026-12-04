import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { podeEditar, podeArea, areasDeProjeto, eArea } from "@/lib/permissoes";
import { redirect } from "next/navigation";
import { AREA } from "@/lib/rotulos";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesMembros } from "@/lib/dados";
import { CabecalhoPagina, Cartao } from "@/components/ui/basicos";
import { Formulario } from "@/components/ui/formulario";
import { salvarProjeto } from "@/app/acoes/projetos";
import { camposProjeto } from "../../campos";

export const metadata: Metadata = { title: "Editar projeto" };

export default async function EditarProjeto({ params }: { params: Promise<{ id: string }> }) {
  const sessao = await exigirSessao(podeEditar);
  const { id } = await params;
  const s = await criarClienteServidor();
  const [{ data: p }, { data: equipe }, membros] = await Promise.all([
    s.from("projetos").select("*").eq("id", id).maybeSingle(),
    s.from("projeto_membros").select("membro_id").eq("projeto_id", id),
    opcoesMembros(),
  ]);
  if (!p) notFound();
  if (!podeArea(sessao, eArea(p.area) ? p.area : null)) redirect("/sem-permissao");
  const areas = areasDeProjeto(sessao).map((a) => ({ valor: a, rotulo: AREA[a] }));
  return (
    <>
      <CabecalhoPagina titulo={`Editar · ${p.nome}`} trilha={[{ rotulo: "Projetos", href: "/projetos" }, { rotulo: p.nome, href: `/projetos/${id}` }]} />
      <Cartao><Formulario acao={salvarProjeto} campos={camposProjeto(membros, areas)}
        valores={{ ...p, $equipe: "1", equipe: (equipe ?? []).map((e) => e.membro_id), orcamento_previsto: p.orcamento_previsto === null ? "" : String(p.orcamento_previsto).replace(".", ",") }} /></Cartao>
    </>
  );
}
