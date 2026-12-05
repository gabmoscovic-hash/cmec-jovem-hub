import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { FolderKanban, Plus } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { podeCriarProjeto } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesMembros } from "@/lib/dados";
import * as f from "@/lib/formato";
import { TOM_AREA } from "@/lib/cores-area";
import { AREA, PRIORIDADE, PROJETO_STATUS, SITUACAO_MANUAL, opcoes, rotulo } from "@/lib/rotulos";
import { Barra, CabecalhoPagina, Cartao, LinkBotao, Selo, Vazio } from "@/components/ui/basicos";
import { Filtros, param, termoSeguro, type Params } from "@/components/ui/listas";

export const metadata: Metadata = { title: "Projetos" };

export default async function Projetos({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao();
  const sp = await searchParams;
  const visao = param(sp, "visao") === "quadro" ? "quadro" : "lista";
  const s = await criarClienteServidor();
  let q = s.from("v_projetos").select("id, nome, descricao, status, prioridade, responsavel_nome, data_inicio, data_prevista_conclusao, progresso_calculado, tarefas_aplicaveis, tarefas_atrasadas, entregas_obrigatorias_pendentes, proxima_entrega, situacao_manual, registro_inicial, arquivado_em, area");
  if (param(sp, "q")) q = q.ilike("nome", `%${termoSeguro(param(sp, "q")!)}%`);
  if (param(sp, "status")) q = q.eq("status", param(sp, "status")!);
  if (param(sp, "responsavel")) q = q.eq("responsavel_id", param(sp, "responsavel")!);
  if (param(sp, "area")) q = q.eq("area", param(sp, "area")!);
  if (param(sp, "prioridade")) q = q.eq("prioridade", param(sp, "prioridade")!);
  q = param(sp, "arquivados") ? q.not("arquivado_em", "is", null) : q.is("arquivado_em", null);
  const [{ data, error }, membros] = await Promise.all([q.order("nome"), opcoesMembros(true)]);
  const extras = visao === "quadro" ? { visao } : undefined;

  return (
    <>
      <CabecalhoPagina titulo="Projetos" descricao="Projetos e frentes do CMEC Jovem. O progresso é calculado pelas tarefas concluídas; a avaliação administrativa é registrada à parte."
        acoes={podeCriarProjeto(sessao) && <LinkBotao href="/projetos/novo" icone={Plus}>Criar projeto</LinkBotao>} />
      <div className="mb-3 flex w-fit items-center gap-1 rounded-lg bg-superficie p-1 ring-1 ring-linha">
        {(["lista", "quadro"] as const).map((v) => (
          <Link key={v} href={v === "quadro" ? "/projetos?visao=quadro" : "/projetos"} aria-current={visao === v ? "page" : undefined}
            className={clsx("rounded-md px-3 py-1.5 text-sm", visao === v ? "bg-rosa-50 font-medium text-rosa-700" : "text-tinta-suave")}>{v === "lista" ? "Lista" : "Quadro por status"}</Link>
        ))}
      </div>
      <Cartao>
        <Filtros base="/projetos" params={sp} extras={extras} filtros={[
          { nome: "q", rotulo: "Buscar", tipo: "busca", placeholder: "Nome do projeto" },
          { nome: "status", rotulo: "Status", tipo: "select", opcoes: opcoes.projetoStatus },
          { nome: "area", rotulo: "Área", tipo: "select", opcoes: opcoes.area },
          { nome: "responsavel", rotulo: "Responsável", tipo: "select", opcoes: membros },
          { nome: "prioridade", rotulo: "Prioridade", tipo: "select", opcoes: opcoes.prioridade },
          { nome: "arquivados", rotulo: "Exibir", tipo: "select", opcoes: [{ valor: "1", rotulo: "Somente arquivados" }] },
        ]} />
        {error ? <p className="p-5 text-sm text-vermelho-700">Não foi possível carregar os projetos.</p> : !data?.length ? (
          <Vazio icone={FolderKanban} titulo="Nenhum projeto encontrado" />
        ) : visao === "lista" ? (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead><tr><th>Projeto</th><th>Status</th><th className="hidden md:table-cell">Responsável</th><th>Progresso</th><th className="hidden lg:table-cell">Prazo</th><th className="hidden lg:table-cell">Pendências</th></tr></thead>
              <tbody>{data.map((p) => (
                <tr key={p.id}>
                  <td className="max-w-sm">
                    <Link href={`/projetos/${p.id}`} className="font-medium hover:text-rosa-700">{p.nome}</Link>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <Selo tom={TOM_AREA[p.area ?? ""] ?? "neutro"}>{rotulo(AREA, p.area)}</Selo>
                      <Selo valor={p.prioridade}>Prioridade {rotulo(PRIORIDADE, p.prioridade).toLowerCase()}</Selo>
                      {p.situacao_manual && <Selo valor={p.situacao_manual}>{rotulo(SITUACAO_MANUAL, p.situacao_manual)}</Selo>}
                      
                    </div>
                  </td>
                  <td><Selo valor={p.status}>{rotulo(PROJETO_STATUS, p.status)}</Selo></td>
                  <td className="hidden text-tinta-suave md:table-cell">{p.responsavel_nome ?? "—"}</td>
                  <td><Barra valor={p.progresso_calculado} rotulo={`${p.tarefas_aplicaveis} tarefas aplicáveis`} /></td>
                  <td className="hidden tabular-nums text-tinta-suave lg:table-cell">{f.data(p.data_prevista_conclusao)}</td>
                  <td className="hidden text-xs lg:table-cell">
                    {p.tarefas_atrasadas > 0 && <p className="text-vermelho-700">{p.tarefas_atrasadas} tarefa(s) atrasada(s)</p>}
                    {p.entregas_obrigatorias_pendentes > 0 && <p className="text-tinta-suave">{p.entregas_obrigatorias_pendentes} entrega(s) obrigatória(s) · próxima {f.data(p.proxima_entrega)}</p>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto p-4">
            <div className="flex gap-3" style={{ minWidth: opcoes.projetoStatus.length * 252 }}>
              {opcoes.projetoStatus.map((col) => {
                const itens = data.filter((p) => p.status === col.valor);
                return (
                  <section key={col.valor} className="w-60 shrink-0 rounded-xl bg-rosa-50/50 p-2 ring-1 ring-linha" aria-label={col.rotulo}>
                    <h2 className="flex items-center justify-between px-2 py-1.5 text-[13px] font-semibold">{col.rotulo}<span className="text-xs font-normal text-tinta-fraca">{itens.length}</span></h2>
                    <ul className="space-y-2">{itens.map((p) => (
                      <li key={p.id} className="rounded-lg bg-superficie p-3 ring-1 ring-linha">
                        <Link href={`/projetos/${p.id}`} className="text-sm font-medium hover:text-rosa-700">{p.nome}</Link>
                        <p className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-tinta-fraca"><Selo tom={TOM_AREA[p.area ?? ""] ?? "neutro"}>{rotulo(AREA, p.area)}</Selo> {p.responsavel_nome ?? "Sem responsável"}</p>
                        <Barra valor={p.progresso_calculado} />
                      </li>
                    ))}</ul>
                  </section>
                );
              })}
            </div>
          </div>
        )}
      </Cartao>
      {podeCriarProjeto(sessao) && <div className="mt-6"><LinkBotao href="/projetos/novo" icone={Plus} variante="secundario">+ Criar projeto</LinkBotao></div>}
    </>
  );
}
