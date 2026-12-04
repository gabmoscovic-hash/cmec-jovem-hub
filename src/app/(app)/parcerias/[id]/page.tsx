import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { podeEditarParcerias } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesMembros } from "@/lib/dados";
import * as f from "@/lib/formato";
import { hojeISO } from "@/lib/regras";
import { INTERACAO_TIPO, PARCERIA_CATEGORIA, PARCERIA_ETAPA, opcoes, rotulo } from "@/lib/rotulos";
import { Aviso, CabecalhoPagina, Cartao, Definicoes, Selo } from "@/components/ui/basicos";
import { Expansivel, Formulario } from "@/components/ui/formulario";
import { registrarInteracao, salvarParceiro } from "@/app/acoes/institucional";
import { camposParceiro } from "../campos";

export const metadata: Metadata = { title: "Parceria" };

export default async function DetalheParceiro({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string }> }) {
  const sessao = await exigirSessao();
  const { id } = await params;
  const { salvo } = await searchParams;
  const s = await criarClienteServidor();
  const { data: p } = await s.from("parceiros").select("*, membros_equipe(nome)").eq("id", id).maybeSingle();
  if (!p) notFound();
  const edita = podeEditarParcerias(sessao);
  const [contato, interacoes, projetos, eventos, membros] = await Promise.all([
    edita ? s.from("parceiros_contatos").select("*").eq("parceiro_id", id).maybeSingle() : Promise.resolve({ data: null }),
    s.from("parceiro_interacoes").select("*").eq("parceiro_id", id).order("data", { ascending: false }),
    s.from("projeto_parceiros").select("projetos(id, nome)").eq("parceiro_id", id),
    s.from("evento_parceiros").select("eventos(id, nome, inicio)").eq("parceiro_id", id),
    edita ? opcoesMembros() : Promise.resolve([]),
  ]);
  const confirmada = ["confirmada", "manutencao"].includes(p.etapa);
  return (
    <>
      <CabecalhoPagina titulo={p.nome} trilha={[{ rotulo: "Parcerias", href: "/parcerias" }]}
        descricao={<span className="flex flex-wrap gap-2"><Selo valor={p.etapa}>{rotulo(PARCERIA_ETAPA, p.etapa)}</Selo><Selo>{rotulo(PARCERIA_CATEGORIA, p.categoria)}</Selo></span>} />
      {salvo && <div className="mb-4"><Aviso tom="verde">Organização salva.</Aviso></div>}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Cartao titulo="Informações">
            <Definicoes itens={[["Tipo de relacionamento", p.tipo_relacionamento ?? "—"], ["Responsável interna", (p.membros_equipe as unknown as { nome: string } | null)?.nome ?? "—"],
              ["Contato", [p.contato_nome, p.contato_cargo].filter(Boolean).join(" · ") || "—"], ["Cidade", p.cidade ?? "—"],
              ["Site", p.site ? <a key="s" href={p.site} target="_blank" rel="noopener noreferrer" className="text-rosa-700 hover:underline">{p.site}</a> : "—"],
              ["Próxima ação", p.proxima_acao ? `${p.proxima_acao}${p.proxima_acao_em ? ` · ${f.data(p.proxima_acao_em)}${p.proxima_acao_em < hojeISO() ? " (vencida)" : ""}` : ""}` : "—"],
              ...(confirmada ? [["Registro da parceria", p.evidencia_confirmacao]] as [string, string][] : []),
              ...(contato.data ? [["E-mail (restrito)", contato.data.email ?? "—"], ["Telefone (restrito)", contato.data.telefone ?? "—"]] as [string, string][] : [])]} />
            {edita && <Expansivel rotulo="Editar organização"><Formulario acao={salvarParceiro} campos={camposParceiro(membros, true)} valores={{ ...p, ...(contato.data ?? {}), id, inclui_contatos: "1" }} /></Expansivel>}
          </Cartao>
          <Cartao titulo="Histórico de interações">
            {edita && <div className="border-b border-linha"><Formulario acao={registrarInteracao} resetarAoSucesso enviar="Registrar interação" colunas={3} campos={[
              { nome: "parceiro_id", rotulo: "", tipo: "oculto" }, { nome: "data", rotulo: "Data", tipo: "data", obrigatorio: true },
              { nome: "tipo", rotulo: "Tipo", tipo: "select", opcoes: opcoes.interacaoTipo, semVazio: true },
              { nome: "resumo", rotulo: "Resumo", tipo: "textarea", obrigatorio: true },
            ]} valores={{ parceiro_id: id, data: hojeISO() }} /></div>}
            {!(interacoes.data ?? []).length ? <p className="p-5 text-sm text-tinta-fraca">Nenhuma interação registrada.</p> : (
              <ul className="divide-y divide-linha">{interacoes.data!.map((i) => (
                <li key={i.id} className="px-5 py-3 text-sm"><p className="text-xs text-tinta-fraca">{f.data(i.data)} · {rotulo(INTERACAO_TIPO, i.tipo)}</p><p className="whitespace-pre-line">{i.resumo}</p></li>
              ))}</ul>
            )}
          </Cartao>
        </div>
        <Cartao titulo="Projetos e eventos relacionados">
          <div className="space-y-2 p-5 text-sm">
            {(projetos.data ?? []).map((x) => { const pr = x.projetos as unknown as { id: string; nome: string }; return <p key={pr.id}>Projeto: <Link href={`/projetos/${pr.id}`} className="hover:text-rosa-700">{pr.nome}</Link></p>; })}
            {(eventos.data ?? []).map((x) => { const ev = x.eventos as unknown as { id: string; nome: string; inicio: string }; return <p key={ev.id}>Evento: <Link href={`/eventos/${ev.id}`} className="hover:text-rosa-700">{ev.nome}</Link> <span className="text-xs text-tinta-fraca">{f.data(ev.inicio)}</span></p>; })}
            {!(projetos.data ?? []).length && !(eventos.data ?? []).length && <p className="text-tinta-fraca">Nenhum vínculo. Vincule a partir da página do projeto ou do evento.</p>}
          </div>
        </Cartao>
      </div>
    </>
  );
}
