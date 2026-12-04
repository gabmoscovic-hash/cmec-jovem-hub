import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { podeEditarEventos } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesMembros, opcoesProjetos } from "@/lib/dados";
import { isoParaLocal } from "@/lib/formato";
import { CabecalhoPagina, Cartao } from "@/components/ui/basicos";
import { Formulario } from "@/components/ui/formulario";
import { salvarEvento } from "@/app/acoes/eventos";
import { camposEvento } from "../../campos";

export const metadata: Metadata = { title: "Editar evento" };

export default async function EditarEvento({ params }: { params: Promise<{ id: string }> }) {
  await exigirSessao(podeEditarEventos);
  const { id } = await params;
  const s = await criarClienteServidor();
  const [{ data: e }, membros, projetos] = await Promise.all([s.from("eventos").select("*").eq("id", id).maybeSingle(), opcoesMembros(), opcoesProjetos()]);
  if (!e) notFound();
  return (
    <>
      <CabecalhoPagina titulo={`Editar · ${e.nome}`} trilha={[{ rotulo: "Eventos", href: "/eventos" }, { rotulo: e.nome, href: `/eventos/${id}` }]} />
      <Cartao><Formulario acao={salvarEvento} campos={camposEvento(membros, projetos)}
        valores={{ ...e, inicio: isoParaLocal(e.inicio), fim: isoParaLocal(e.fim), custo_registrado: e.custo_registrado === null ? "" : String(e.custo_registrado).replace(".", ",") }} /></Cartao>
    </>
  );
}
