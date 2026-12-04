import type { Metadata } from "next";
import Link from "next/link";
import { Download, Plus, Users } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { podeVerAssociadas, podeEditarAssociadas } from "@/lib/permissoes";
import { consultarAssociadas } from "@/lib/consultas/associadas";
import { etapasJornada, opcoesMembros, opcoesProjetos, statusAssociada } from "@/lib/dados";
import * as f from "@/lib/formato";
import { Aviso, CabecalhoPagina, Cartao, LinkBotao, Selo, Vazio } from "@/components/ui/basicos";
import { Filtros, Paginacao, param, type Params } from "@/components/ui/listas";

export const metadata: Metadata = { title: "Associadas" };

export default async function Associadas({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao(podeVerAssociadas);
  const edita = podeEditarAssociadas(sessao);
  const sp = await searchParams;
  const [{ data, count, error }, status, etapas, membros, projetos] = await Promise.all([
    consultarAssociadas(sp), statusAssociada(), etapasJornada(), opcoesMembros(true), opcoesProjetos(),
  ]);
  const qs = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === "string" && k !== "pagina" ? [[k, v]] : []))).toString();

  return (
    <>
      <CabecalhoPagina titulo="Associadas" descricao="Jovens vinculadas ao CMEC Jovem SP. Contatos e dados pessoais ficam apenas no perfil individual, com acesso restrito."
        acoes={<>
          <a href={`/associadas/exportar${qs ? `?${qs}` : ""}`} className="inline-flex items-center gap-2 rounded-lg border border-linha-forte bg-superficie px-3.5 py-2 text-sm font-medium hover:bg-rosa-50">
            <Download className="size-4" aria-hidden /> Exportar CSV
          </a>
          {edita && <LinkBotao href="/associadas/nova" icone={Plus}>Cadastrar associada</LinkBotao>}
        </>} />
      {param(sp, "excluida") && <div className="mb-4"><Aviso tom="verde">Cadastro excluído definitivamente.</Aviso></div>}
      <Cartao>
        <Filtros base="/associadas" params={sp} filtros={[
          { nome: "q", rotulo: "Buscar", tipo: "busca", placeholder: "Nome ou e-mail" },
          { nome: "status", rotulo: "Status", tipo: "select", opcoes: status.map((x) => ({ valor: x.codigo, rotulo: x.nome })) },
          { nome: "etapa", rotulo: "Etapa da jornada", tipo: "select", opcoes: etapas.map((x) => ({ valor: x.id, rotulo: x.nome })) },
          { nome: "programa", rotulo: "Programa / projeto", tipo: "select", opcoes: projetos },
          { nome: "responsavel", rotulo: "Responsável", tipo: "select", opcoes: membros },
          { nome: "cidade", rotulo: "Cidade", tipo: "texto" },
          { nome: "instituicao", rotulo: "Instituição", tipo: "texto" },
          { nome: "area", rotulo: "Área de interesse", tipo: "texto" },
          { nome: "entrada_de", rotulo: "Entrada de", tipo: "data" },
          { nome: "entrada_ate", rotulo: "Entrada até", tipo: "data" },
          { nome: "ordem", rotulo: "Ordenar por", tipo: "select", opcoes: [{ valor: "recentes", rotulo: "Cadastro mais recente" }, { valor: "atualizadas", rotulo: "Última atualização" }] },
          { nome: "arquivadas", rotulo: "Exibir", tipo: "select", opcoes: [{ valor: "1", rotulo: "Somente arquivadas" }] },
        ]} />
        {error ? <p className="p-5 text-sm text-vermelho-700">Não foi possível carregar a lista.</p>
          : !data?.length ? (
            <Vazio icone={Users} titulo={Object.keys(sp).length ? "Nenhuma associada encontrada com esses filtros" : "Nenhuma associada cadastrada ainda"}
              acao={edita && <LinkBotao href="/associadas/nova" icone={Plus}>Cadastrar a primeira associada</LinkBotao>}>
              Os cadastros são feitos pela presidência e por Relações Internas. O sistema não cria registros de exemplo.
            </Vazio>
          ) : (
            <div className="overflow-x-auto">
              <table className="tabela">
                <thead><tr><th>Nome</th><th>Status</th><th>Jornada</th><th className="hidden md:table-cell">Cidade</th><th className="hidden lg:table-cell">Instituição</th><th className="hidden md:table-cell">Responsável</th><th className="hidden lg:table-cell">Atualizado</th></tr></thead>
                <tbody>
                  {data.map((a) => {
                    const st = a.status_associada as unknown as { codigo: string; nome: string };
                    return (
                      <tr key={a.id}>
                        <td>
                          <Link href={`/associadas/${a.id}`} className="font-medium hover:text-rosa-700">{a.nome_preferencia || a.nome_completo}</Link>
                          {a.nome_preferencia && <p className="text-xs text-tinta-fraca">{a.nome_completo}</p>}
                          {a.publico_menor && <span className="mt-1 block"><Selo tom="ambar">Menor de idade</Selo></span>}
                        </td>
                        <td><Selo valor={st.codigo}>{st.nome}</Selo></td>
                        <td className="text-tinta-suave">{(a.etapas_jornada as unknown as { nome: string } | null)?.nome ?? "—"}</td>
                        <td className="hidden text-tinta-suave md:table-cell">{a.cidade ?? "—"}</td>
                        <td className="hidden text-tinta-suave lg:table-cell">{a.instituicao_ensino ?? "—"}</td>
                        <td className="hidden text-tinta-suave md:table-cell">{(a.membros_equipe as unknown as { nome: string } | null)?.nome ?? "—"}</td>
                        <td className="hidden tabular-nums text-tinta-fraca lg:table-cell">{f.data(a.updated_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        <Paginacao base="/associadas" params={sp} total={count ?? 0} />
      </Cartao>
      {edita && <div className="mt-6"><LinkBotao href="/associadas/nova" icone={Plus} variante="secundario">+ Cadastrar associada</LinkBotao></div>}
    </>
  );
}
