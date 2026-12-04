import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { podeEditarInternas } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesMembros, opcoesProjetos } from "@/lib/dados";
import * as f from "@/lib/formato";
import { TAREFA_STATUS, rotulo } from "@/lib/rotulos";
import { Aviso, CabecalhoPagina, Cartao, Definicoes, Selo } from "@/components/ui/basicos";
import { BotaoAcao, Expansivel, Formulario } from "@/components/ui/formulario";
import { gerarTarefaEncaminhamento, registrarDecisao, registrarEncaminhamento, salvarReuniao } from "@/app/acoes/institucional";
import { camposReuniao } from "../campos";

export const metadata: Metadata = { title: "Reunião" };

export default async function DetalheReuniao({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string }> }) {
  const sessao = await exigirSessao();
  const { id } = await params;
  const { salvo } = await searchParams;
  const s = await criarClienteServidor();
  const { data: r } = await s.from("reunioes").select("*, projetos(id, nome)").eq("id", id).maybeSingle();
  if (!r) notFound();
  const edita = podeEditarInternas(sessao);
  const [part, dec, enc, membros, projetos] = await Promise.all([
    s.from("reuniao_participantes").select("membro_id, membros_equipe(nome, cargo)").eq("reuniao_id", id),
    s.from("decisoes").select("*").eq("reuniao_id", id).order("created_at"),
    s.from("encaminhamentos").select("*, membros_equipe(nome), tarefas(id, status, prazo)").eq("reuniao_id", id).order("created_at"),
    opcoesMembros(), opcoesProjetos(),
  ]);
  const proj = r.projetos as unknown as { id: string; nome: string } | null;
  return (
    <>
      <CabecalhoPagina titulo={r.titulo} trilha={[{ rotulo: "Reuniões", href: "/reunioes" }]} descricao={f.dataHora(r.data)} />
      {salvo && <div className="mb-4"><Aviso tom="verde">Reunião salva.</Aviso></div>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Cartao titulo="Registro">
            <Definicoes itens={[["Participantes", (part.data ?? []).map((p) => (p.membros_equipe as unknown as { nome: string }).nome).join(", ") || "—"],
              ["Projeto", proj ? <Link key="p" href={`/projetos/${proj.id}`} className="text-rosa-700 hover:underline">{proj.nome}</Link> : "—"], ["Pauta", r.pauta ?? "—"], ["Resumo", r.resumo ?? "—"]]} />
            {edita && <Expansivel rotulo="Editar registro"><Formulario acao={salvarReuniao} campos={camposReuniao(membros, projetos)}
              valores={{ ...r, data: f.isoParaLocal(r.data), participantes: (part.data ?? []).map((p) => p.membro_id as string) }} /></Expansivel>}
          </Cartao>
          <Cartao titulo="Decisões">
            {!(dec.data ?? []).length ? <p className="p-5 text-sm text-tinta-fraca">Nenhuma decisão registrada.</p> : (
              <ol className="list-decimal space-y-2 p-5 pl-10 text-sm">{dec.data!.map((d) => <li key={d.id} className="whitespace-pre-line">{d.descricao}</li>)}</ol>
            )}
            {edita && <div className="border-t border-linha"><Formulario acao={registrarDecisao} resetarAoSucesso enviar="Registrar decisão" colunas={1} campos={[
              { nome: "reuniao_id", rotulo: "", tipo: "oculto" }, { nome: "descricao", rotulo: "Nova decisão", tipo: "textarea", obrigatorio: true },
            ]} valores={{ reuniao_id: id }} /></div>}
          </Cartao>
        </div>
        <Cartao titulo="Encaminhamentos">
          {!(enc.data ?? []).length ? <p className="p-5 text-sm text-tinta-fraca">Nenhum encaminhamento.</p> : (
            <ul className="divide-y divide-linha">{enc.data!.map((e) => {
              const t = e.tarefas as unknown as { id: string; status: string } | null;
              return (
                <li key={e.id} className="px-5 py-3 text-sm">
                  <p>{e.descricao}</p>
                  <p className="text-xs text-tinta-fraca">{(e.membros_equipe as unknown as { nome: string } | null)?.nome ?? "Sem responsável"}{e.prazo && ` · prazo ${f.data(e.prazo)}`}</p>
                  <div className="mt-1">{t ? <Link href={`/tarefas?tarefa=${t.id}`}><Selo valor={t.status}>Tarefa: {rotulo(TAREFA_STATUS, t.status)}</Selo></Link>
                    : edita && <BotaoAcao acao={gerarTarefaEncaminhamento} rotulo="Gerar tarefa" campos={{ id: e.id, reuniao_id: id }} />}</div>
                </li>
              );
            })}</ul>
          )}
          {edita && <div className="border-t border-linha"><Formulario acao={registrarEncaminhamento} resetarAoSucesso enviar="Adicionar" colunas={1} campos={[
            { nome: "reuniao_id", rotulo: "", tipo: "oculto" }, { nome: "descricao", rotulo: "Encaminhamento", obrigatorio: true },
            { nome: "responsavel_id", rotulo: "Responsável", tipo: "select", opcoes: membros }, { nome: "prazo", rotulo: "Prazo", tipo: "data" },
            { nome: "gerar_tarefa", rotulo: "Gerar tarefa vinculada", tipo: "checkbox" },
          ]} valores={{ reuniao_id: id, gerar_tarefa: true }} /></div>}
        </Cartao>
      </div>
    </>
  );
}
