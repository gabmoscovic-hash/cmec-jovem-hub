import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { podeEditarAssociadas } from "@/lib/permissoes";
import { etapasJornada, opcoesMembros, statusAssociada } from "@/lib/dados";
import { CabecalhoPagina, Cartao } from "@/components/ui/basicos";
import { Formulario } from "@/components/ui/formulario";
import { salvarAssociada } from "@/app/acoes/associadas";
import { hojeISO } from "@/lib/regras";
import { camposAssociada } from "../campos";

export const metadata: Metadata = { title: "Cadastrar associada" };

export default async function NovaAssociada() {
  await exigirSessao(podeEditarAssociadas);
  const [status, etapas, membros] = await Promise.all([statusAssociada(), etapasJornada(), opcoesMembros()]);
  const inicial = status.find((s) => s.codigo === "interessada");
  return (
    <>
      <CabecalhoPagina titulo="Cadastrar associada" trilha={[{ rotulo: "Associadas", href: "/associadas" }]}
        descricao="Preencha apenas o necessário. Somente o nome e o status são obrigatórios." />
      <Cartao>
        <Formulario acao={salvarAssociada} enviar="Cadastrar"
          campos={camposAssociada({
            status: status.filter((s) => s.ativo).map((s) => ({ valor: s.id, rotulo: s.nome })),
            etapas: etapas.filter((e) => e.ativo).map((e) => ({ valor: e.id, rotulo: `${e.ordem}. ${e.nome}` })),
            membros, incluiPessoais: true,
          })}
          valores={{ status_id: inicial?.id, estado: "SP", data_entrada: hojeISO(), inclui_pessoais: "1" }} />
      </Cartao>
    </>
  );
}
