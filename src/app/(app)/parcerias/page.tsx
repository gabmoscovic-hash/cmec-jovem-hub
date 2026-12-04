import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { Handshake } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { podeEditarParcerias } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesMembros } from "@/lib/dados";
import * as f from "@/lib/formato";
import { hojeISO } from "@/lib/regras";
import { PARCERIA_CATEGORIA, PARCERIA_ETAPA, opcoes, rotulo } from "@/lib/rotulos";
import { CabecalhoPagina, Cartao, Selo, Vazio } from "@/components/ui/basicos";
import { Expansivel, Formulario } from "@/components/ui/formulario";
import { Filtros, param, termoSeguro, type Params } from "@/components/ui/listas";
import { salvarParceiro } from "@/app/acoes/institucional";
import { camposParceiro } from "./campos";

export const metadata: Metadata = { title: "Parcerias" };

export default async function Parcerias({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao();
  const sp = await searchParams;
  const visao = param(sp, "visao") === "pipeline" ? "pipeline" : "lista";
  const s = await criarClienteServidor();
  let q = s.from("parceiros").select("id, nome, categoria, etapa, cidade, proxima_acao, proxima_acao_em, contato_nome, membros_equipe(nome)");
  if (param(sp, "q")) q = q.ilike("nome", `%${termoSeguro(param(sp, "q")!)}%`);
  if (param(sp, "categoria")) q = q.eq("categoria", param(sp, "categoria")!);
  if (param(sp, "etapa")) q = q.eq("etapa", param(sp, "etapa")!);
  if (param(sp, "responsavel")) q = q.eq("responsavel_id", param(sp, "responsavel")!);
  const [{ data }, membros] = await Promise.all([q.order("nome").limit(500), opcoesMembros()]);
  const hoje = hojeISO();

  return (
    <>
      <CabecalhoPagina titulo="Parcerias e relacionamentos" descricao="Organizações do ecossistema CMEC, Associações Comerciais, instituições de ensino, empresas e apoiadores. Uma parceria só aparece como confirmada com registro que a justifique." />
      <div className="mb-3 flex w-fit items-center gap-1 rounded-lg bg-superficie p-1 ring-1 ring-linha">
        {(["lista", "pipeline"] as const).map((v) => <Link key={v} href={v === "pipeline" ? "/parcerias?visao=pipeline" : "/parcerias"} aria-current={visao === v ? "page" : undefined}
          className={clsx("rounded-md px-3 py-1.5 text-sm", visao === v ? "bg-rosa-50 font-medium text-rosa-700" : "text-tinta-suave")}>{v === "lista" ? "Lista" : "Pipeline"}</Link>)}
      </div>
      <Cartao>
        <Filtros base="/parcerias" params={sp} extras={visao === "pipeline" ? { visao } : undefined} filtros={[
          { nome: "q", rotulo: "Buscar", tipo: "busca", placeholder: "Nome da organização" },
          { nome: "categoria", rotulo: "Categoria", tipo: "select", opcoes: opcoes.parceriaCategoria },
          { nome: "etapa", rotulo: "Etapa", tipo: "select", opcoes: opcoes.parceriaEtapa },
          { nome: "responsavel", rotulo: "Responsável", tipo: "select", opcoes: membros },
        ]} />
        {!data?.length ? <Vazio icone={Handshake} titulo="Nenhuma organização cadastrada" /> : visao === "lista" ? (
          <div className="overflow-x-auto"><table className="tabela">
            <thead><tr><th>Organização</th><th>Categoria</th><th>Etapa</th><th className="hidden md:table-cell">Responsável</th><th>Próxima ação</th></tr></thead>
            <tbody>{data.map((p) => (
              <tr key={p.id}>
                <td><Link href={`/parcerias/${p.id}`} className="font-medium hover:text-rosa-700">{p.nome}</Link>{p.cidade && <p className="text-xs text-tinta-fraca">{p.cidade}</p>}</td>
                <td className="text-tinta-suave">{rotulo(PARCERIA_CATEGORIA, p.categoria)}</td>
                <td><Selo valor={p.etapa}>{rotulo(PARCERIA_ETAPA, p.etapa)}</Selo></td>
                <td className="hidden text-tinta-suave md:table-cell">{(p.membros_equipe as unknown as { nome: string } | null)?.nome ?? "—"}</td>
                <td className="text-sm">{p.proxima_acao ?? "—"}{p.proxima_acao_em && <span className={clsx("block text-xs", p.proxima_acao_em < hoje ? "text-vermelho-700" : "text-tinta-fraca")}>{f.data(p.proxima_acao_em)}</span>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : (
          <div className="overflow-x-auto p-4"><div className="flex gap-3" style={{ minWidth: 8 * 230 }}>
            {opcoes.parceriaEtapa.map((col) => {
              const itens = data.filter((p) => p.etapa === col.valor);
              return (
                <section key={col.valor} className="w-56 shrink-0 rounded-xl bg-rosa-50/50 p-2 ring-1 ring-linha" aria-label={col.rotulo}>
                  <h2 className="flex items-center justify-between px-2 py-1.5 text-[13px] font-semibold">{col.rotulo}<span className="text-xs font-normal text-tinta-fraca">{itens.length}</span></h2>
                  <ul className="space-y-2">{itens.map((p) => (
                    <li key={p.id} className="rounded-lg bg-superficie p-3 ring-1 ring-linha text-sm">
                      <Link href={`/parcerias/${p.id}`} className="font-medium hover:text-rosa-700">{p.nome}</Link>
                      <p className="text-xs text-tinta-fraca">{rotulo(PARCERIA_CATEGORIA, p.categoria)}</p>
                      {p.proxima_acao_em && <p className={clsx("mt-1 text-xs", p.proxima_acao_em < hoje ? "text-vermelho-700" : "text-tinta-suave")}>Próx.: {f.data(p.proxima_acao_em)}</p>}
                    </li>
                  ))}</ul>
                </section>
              );
            })}
          </div></div>
        )}
      </Cartao>
      {podeEditarParcerias(sessao) && <div id="nova-parceria" className="mt-6 scroll-mt-20"><Expansivel rotulo="+ Cadastrar organização" aberto={Boolean(param(sp, "nova"))}>
        <Formulario acao={salvarParceiro} campos={camposParceiro(membros, true)} valores={{ categoria: "outros", etapa: "identificado", responsavel_id: sessao.membroId }} enviar="Cadastrar" />
      </Expansivel></div>}
    </>
  );
}
