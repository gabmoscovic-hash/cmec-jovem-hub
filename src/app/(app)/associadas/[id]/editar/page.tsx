import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { podeEditarAssociadas } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { etapasJornada, opcoesMembros, statusAssociada } from "@/lib/dados";
import { Aviso, CabecalhoPagina, Cartao } from "@/components/ui/basicos";
import { Formulario } from "@/components/ui/formulario";
import { salvarAssociada } from "@/app/acoes/associadas";
import { camposAssociada } from "../../campos";

export const metadata: Metadata = { title: "Editar associada" };

export default async function EditarAssociada({ params }: { params: Promise<{ id: string }> }) {
  await exigirSessao(podeEditarAssociadas);
  const { id } = await params;
  const s = await criarClienteServidor();
  const [{ data: a }, { data: dp, error: erroDp }, status, etapas, membros] = await Promise.all([
    s.from("associadas").select("*").eq("id", id).maybeSingle(),
    s.from("associadas_dados_pessoais").select("*").eq("associada_id", id).maybeSingle(),
    statusAssociada(), etapasJornada(), opcoesMembros(true),
  ]);
  if (!a) notFound();
  // Se a pessoa não pode ver os dados pessoais (ex.: menor sem ser responsável), o formulário não os exibe nem os sobrescreve.
  const { data: podePessoais } = await s.rpc("pode_ver_dados_pessoais", { p_associada: id });
  const incluiPessoais = !erroDp && podePessoais === true;
  return (
    <>
      <CabecalhoPagina titulo={`Editar · ${a.nome_preferencia || a.nome_completo}`}
        trilha={[{ rotulo: "Associadas", href: "/associadas" }, { rotulo: a.nome_preferencia || a.nome_completo, href: `/associadas/${id}` }]} />
      {!incluiPessoais && <div className="mb-4"><Aviso tom="ambar">Os dados de contato desta participante são restritos à presidência, a Relações Internas e à responsável pelo acompanhamento.</Aviso></div>}
      <Cartao>
        <Formulario acao={salvarAssociada}
          campos={[{ nome: "id", rotulo: "", tipo: "oculto" }, ...camposAssociada({
            status: status.map((x) => ({ valor: x.id, rotulo: x.nome })),
            etapas: etapas.map((e) => ({ valor: e.id, rotulo: `${e.ordem}. ${e.nome}` })),
            membros, incluiPessoais,
          })]}
          valores={{ ...a, ...(dp ?? {}), id, inclui_pessoais: "1", possui_empresa: a.possui_empresa === true ? "sim" : a.possui_empresa === false ? "nao" : "" }} />
      </Cartao>
    </>
  );
}
