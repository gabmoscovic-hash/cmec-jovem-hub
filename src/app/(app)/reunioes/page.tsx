import type { Metadata } from "next";
import Link from "next/link";
import { NotebookPen } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { podeEditarInternas } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesMembros, opcoesProjetos } from "@/lib/dados";
import * as f from "@/lib/formato";
import { CabecalhoPagina, Cartao, Vazio } from "@/components/ui/basicos";
import { Expansivel, Formulario } from "@/components/ui/formulario";
import { Filtros, Paginacao, paginaAtual, param, termoSeguro, type Params } from "@/components/ui/listas";
import { salvarReuniao } from "@/app/acoes/institucional";
import { camposReuniao } from "./campos";
import { CalendarioMes, gradeDoMes } from "@/components/calendario-mes";
import { hojeISO } from "@/lib/regras";

export const metadata: Metadata = { title: "Reuniões e decisões" };

export default async function Reunioes({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao();
  const sp = await searchParams;
  const s = await criarClienteServidor();
  let q = s.from("reunioes").select("id, titulo, data, projetos(nome), decisoes(id), encaminhamentos(id, tarefa_id, tarefas(status))", { count: "exact" });
  if (param(sp, "q")) q = q.ilike("titulo", `%${termoSeguro(param(sp, "q")!)}%`);
  if (param(sp, "projeto")) q = q.eq("projeto_id", param(sp, "projeto")!);
  const { de, ate } = paginaAtual(sp);
  const hoje = hojeISO();
  const mes = /^\d{4}-\d{2}$/.test(param(sp, "mes") ?? "") ? param(sp, "mes")! : hoje.slice(0, 7);
  const grade = gradeDoMes(mes);
  const [{ data, count }, membros, projetos, doMes, eventosMes] = await Promise.all([
    q.order("data", { ascending: false }).range(de, ate), opcoesMembros(), opcoesProjetos(),
    s.from("reunioes").select("id, titulo, data").gte("data", grade.de).lte("data", grade.ate),
    s.from("eventos").select("id, nome, inicio, status").gte("inicio", grade.de).lte("inicio", grade.ate).neq("status", "cancelado"),
  ]);
  const itensCalendario = [
    ...(doMes.data ?? []).map((r) => ({ id: `r${r.id}`, quando: r.data, titulo: r.titulo, href: `/reunioes/${r.id}`, tom: "rosa" as const })),
    ...(eventosMes.data ?? []).map((e) => ({ id: `e${e.id}`, quando: e.inicio, titulo: e.nome, href: `/eventos/${e.id}`, tom: "azul" as const })),
  ];
  return (
    <>
      <CabecalhoPagina titulo="Reuniões e decisões" descricao="Registro de reuniões internas, decisões administrativas e encaminhamentos. Cada encaminhamento pode gerar uma tarefa vinculada." />
      <Cartao className="mb-6" titulo="Calendário" acao={<span className="flex gap-3 text-xs text-tinta-fraca"><span><span className="mr-1 inline-block size-2 rounded-full bg-rosa-500" aria-hidden />Reuniões</span><span><span className="mr-1 inline-block size-2 rounded-full bg-azul-700" aria-hidden />Eventos</span></span>}>
        <CalendarioMes mes={mes} hoje={hoje} itens={itensCalendario} base="/reunioes" />
      </Cartao>
      <Cartao titulo="Registro de reuniões">
        <Filtros base="/reunioes" params={sp} filtros={[{ nome: "q", rotulo: "Buscar", tipo: "busca", placeholder: "Título" }, { nome: "projeto", rotulo: "Projeto", tipo: "select", opcoes: projetos }]} />
        {!data?.length ? <Vazio icone={NotebookPen} titulo="Nenhuma reunião registrada" /> : (
          <div className="overflow-x-auto"><table className="tabela">
            <thead><tr><th>Reunião</th><th>Data</th><th className="text-right">Decisões</th><th className="text-right">Encaminhamentos concluídos</th></tr></thead>
            <tbody>{data.map((r) => {
              const enc = r.encaminhamentos as unknown as { id: string; tarefas: { status: string } | null }[];
              const feitos = enc.filter((e) => e.tarefas?.status === "concluida").length;
              return (
                <tr key={r.id}>
                  <td><Link href={`/reunioes/${r.id}`} className="font-medium hover:text-rosa-700">{r.titulo}</Link>{(r.projetos as unknown as { nome: string } | null) && <p className="text-xs text-tinta-fraca">{(r.projetos as unknown as { nome: string }).nome}</p>}</td>
                  <td className="tabular-nums">{f.dataHora(r.data)}</td>
                  <td className="text-right tabular-nums">{(r.decisoes as unknown as unknown[]).length}</td>
                  <td className="text-right tabular-nums">{feitos} de {enc.length}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
        <Paginacao base="/reunioes" params={sp} total={count ?? 0} />
      </Cartao>
      {podeEditarInternas(sessao) && <div id="nova-reuniao" className="mt-6 scroll-mt-20"><Expansivel rotulo="+ Registrar reunião" aberto={Boolean(param(sp, "nova"))}>
        <Formulario acao={salvarReuniao} campos={camposReuniao(membros, projetos)} enviar="Registrar reunião" valores={{ participantes: sessao.membroId ? [sessao.membroId] : [] }} />
      </Expansivel></div>}
    </>
  );
}
