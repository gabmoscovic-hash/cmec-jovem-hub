import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { podeEditarEventos } from "@/lib/permissoes";
import { opcoesMembros, opcoesProjetos } from "@/lib/dados";
import { CabecalhoPagina, Cartao } from "@/components/ui/basicos";
import { Formulario } from "@/components/ui/formulario";
import { salvarEvento } from "@/app/acoes/eventos";
import { camposEvento } from "../campos";

export const metadata: Metadata = { title: "Registrar evento" };

export default async function NovoEvento({ searchParams }: { searchParams: Promise<{ projeto?: string }> }) {
  const sessao = await exigirSessao(podeEditarEventos);
  const { projeto } = await searchParams;
  const [membros, projetos] = await Promise.all([opcoesMembros(), opcoesProjetos()]);
  return (
    <>
      <CabecalhoPagina titulo="Registrar evento" trilha={[{ rotulo: "Eventos", href: "/eventos" }]} />
      <Cartao><Formulario acao={salvarEvento} campos={camposEvento(membros, projetos)} enviar="Registrar evento"
        valores={{ categoria: "encontro", status: "planejado", formato: "presencial", responsavel_id: sessao.membroId, projeto_id: projeto }} /></Cartao>
    </>
  );
}
