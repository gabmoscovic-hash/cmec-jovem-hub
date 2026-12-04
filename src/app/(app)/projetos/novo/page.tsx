import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { podeCriarProjeto, areasDeProjeto } from "@/lib/permissoes";
import { AREA } from "@/lib/rotulos";
import { opcoesMembros } from "@/lib/dados";
import { CabecalhoPagina, Cartao } from "@/components/ui/basicos";
import { Formulario } from "@/components/ui/formulario";
import { salvarProjeto } from "@/app/acoes/projetos";
import { camposProjeto } from "../campos";

export const metadata: Metadata = { title: "Novo projeto" };

export default async function NovoProjeto() {
  const sessao = await exigirSessao(podeCriarProjeto);
  const areas = areasDeProjeto(sessao).map((a) => ({ valor: a, rotulo: AREA[a] }));
  const membros = await opcoesMembros();
  return (
    <>
      <CabecalhoPagina titulo="Novo projeto" trilha={[{ rotulo: "Projetos", href: "/projetos" }]} />
      <Cartao><Formulario acao={salvarProjeto} campos={camposProjeto(membros, areas)} valores={{ area: sessao.area ?? "presidencia", status: "planejamento", prioridade: "media", $equipe: "1" }} enviar="Criar projeto" /></Cartao>
    </>
  );
}
