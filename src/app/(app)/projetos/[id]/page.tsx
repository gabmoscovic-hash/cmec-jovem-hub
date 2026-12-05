import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { eGestao, podeArea, podeVerAssociadas, eArea } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesAssociadas } from "@/lib/dados";
import * as f from "@/lib/formato";
import { hojeISO } from "@/lib/regras";
import { TOM_AREA } from "@/lib/cores-area";
import { AREA, FUNCAO_PARTICIPANTE, PRIORIDADE, PROJETO_STATUS, REGISTRO_PROJETO, SITUACAO_MANUAL, TAREFA_STATUS, opcoes, rotulo } from "@/lib/rotulos";
import { Aviso, Barra, CabecalhoPagina, Cartao, Definicoes, LinkBotao, Selo } from "@/components/ui/basicos";
import { BotaoAcao, Formulario } from "@/components/ui/formulario";
import { alternarConclusao, arquivarProjeto, registrarNoProjeto, removerItemProjeto, resolverRegistro, salvarEntrega, salvarEtapaProjeto, vincularParceiroProjeto } from "@/app/acoes/projetos";
import { vincularProjeto } from "@/app/acoes/associadas";

export const metadata: Metadata = { title: "Projeto" };

export default async function DetalheProjeto({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string }> }) {
  const sessao = await exigirSessao();
  const { id } = await params;
  const { salvo } = await searchParams;
  const s = await criarClienteServidor();
  const { data: p } = await s.from("v_projetos").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();
  const edita = podeArea(sessao, eArea(p.area) ? p.area : null);
  const veAssociadas = podeVerAssociadas(sessao);
  const [etapas, entregas, tarefas, registros, equipe, participantes, parceiros, todosParceiros, eventos, documentos, associadas] = await Promise.all([
    s.from("projeto_etapas").select("*").eq("projeto_id", id).order("ordem").order("prazo"),
    s.from("entregas").select("*").eq("projeto_id", id).order("prazo", { nullsFirst: false }),
    s.from("v_tarefas").select("id, titulo, status, prazo, responsavel_nome, atrasada, etapa_id").eq("projeto_id", id).order("prazo", { nullsFirst: false }),
    s.from("projeto_registros").select("*").eq("projeto_id", id).order("created_at", { ascending: false }),
    s.from("projeto_membros").select("funcao, membros_equipe(id, nome, cargo)").eq("projeto_id", id),
    veAssociadas ? s.from("projeto_participantes").select("associada_id, funcao, desde, ate, associadas(nome_completo, nome_preferencia)").eq("projeto_id", id) : Promise.resolve({ data: null }),
    s.from("projeto_parceiros").select("parceiros(id, nome, etapa)").eq("projeto_id", id),
    s.from("parceiros").select("id, nome").order("nome"),
    s.from("v_eventos").select("id, nome, inicio, status, presentes").eq("projeto_id", id).order("inicio", { ascending: false }),
    s.from("documentos").select("id, nome, categoria").eq("projeto_id", id),
    veAssociadas ? opcoesAssociadas() : Promise.resolve([]),
  ]);
  const hoje = hojeISO();
  const cronograma = [
    ...(etapas.data ?? []).filter((e) => e.prazo).map((e) => ({ data: e.prazo as string, tipo: "Etapa", titulo: e.nome, feito: Boolean(e.concluida_em) })),
    ...(entregas.data ?? []).filter((e) => e.prazo).map((e) => ({ data: e.prazo as string, tipo: e.obrigatoria ? "Entrega obrigatória" : "Entrega", titulo: e.titulo, feito: Boolean(e.concluida_em) })),
    ...(tarefas.data ?? []).filter((t) => t.prazo && t.status !== "cancelada").map((t) => ({ data: t.prazo as string, tipo: "Tarefa", titulo: t.titulo, feito: t.status === "concluida" })),
  ].sort((a, b) => a.data.localeCompare(b.data));

  return (
    <>
      <CabecalhoPagina titulo={p.nome} trilha={[{ rotulo: "Projetos", href: "/projetos" }]}
        descricao={<span className="flex flex-wrap gap-2">
          <Selo valor={p.status}>{rotulo(PROJETO_STATUS, p.status)}</Selo>
          {p.area && <Selo tom={TOM_AREA[p.area] ?? "neutro"}>Área: {rotulo(AREA, p.area)}</Selo>}
          <Selo valor={p.prioridade}>Prioridade {rotulo(PRIORIDADE, p.prioridade).toLowerCase()}</Selo>
          {p.arquivado_em && <Selo tom="neutro">Arquivado</Selo>}
        </span>}
        acoes={<>
          {edita && <LinkBotao href={`/projetos/${id}/editar`} variante="secundario" icone={Pencil}>Editar</LinkBotao>}
          {edita && <LinkBotao href={`/tarefas?projeto=${id}#nova-tarefa`} variante="secundario">Nova tarefa</LinkBotao>}
          {eGestao(sessao) && <BotaoAcao acao={arquivarProjeto} rotulo={p.arquivado_em ? "Restaurar" : "Arquivar"} campos={{ id, arquivar: p.arquivado_em ? "0" : "1" }} confirmar={p.arquivado_em ? undefined : "Arquivar projeto?"} pequeno={false} />}
        </>} />
      {salvo && <div className="mb-4"><Aviso tom="verde">Projeto salvo.</Aviso></div>}

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-linha bg-superficie p-4">
          <p className="text-[13px] font-medium text-tinta-suave">Progresso calculado</p>
          <div className="mt-2"><Barra valor={p.progresso_calculado} /></div>
          <p className="mt-2 text-xs text-tinta-fraca">{p.tarefas_concluidas} de {p.tarefas_aplicaveis} tarefas aplicáveis (canceladas não contam). Limitado a 99% com entregas obrigatórias pendentes.</p>
        </div>
        <div className="rounded-xl border border-linha bg-superficie p-4">
          <p className="text-[13px] font-medium text-tinta-suave">Avaliação administrativa</p>
          <p className="mt-2">{p.situacao_manual ? <Selo valor={p.situacao_manual}>{rotulo(SITUACAO_MANUAL, p.situacao_manual)}</Selo> : <span className="text-sm text-tinta-fraca">Não registrada</span>}</p>
          {p.situacao_justificativa && <p className="mt-2 text-xs text-tinta-suave">{p.situacao_justificativa}</p>}
        </div>
        <div className="rounded-xl border border-linha bg-superficie p-4">
          <p className="text-[13px] font-medium text-tinta-suave">Pendências</p>
          <p className="mt-2 text-sm">{p.tarefas_atrasadas} tarefa(s) atrasada(s)</p>
          <p className="text-sm">{p.entregas_obrigatorias_pendentes} entrega(s) obrigatória(s) pendente(s)</p>
          <p className="text-xs text-tinta-fraca">Próxima entrega: {f.data(p.proxima_entrega)}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Cartao titulo="Sobre o projeto">
            <Definicoes itens={[
              ["Descrição", p.descricao ?? "—"], ["Objetivo", p.objetivo ?? "—"], ["Público-alvo", p.publico_alvo ?? "—"], ["Responsável", p.responsavel_nome ?? "—"],
              ["Início", f.data(p.data_inicio)], ["Conclusão prevista", f.data(p.data_prevista_conclusao)], ["Concluído em", f.data(p.data_conclusao)],
              ["Orçamento previsto", f.moeda(p.orcamento_previsto)], ["Indicadores", p.indicadores ?? "—"], ["Resultados", p.resultados ?? "—"], ["Observações", p.observacoes ?? "—"],
            ]} />
          </Cartao>

          <Cartao titulo="Etapas e tarefas">
            {!(etapas.data ?? []).length && !(tarefas.data ?? []).length && <p className="p-5 text-sm text-tinta-fraca">Nenhuma etapa ou tarefa cadastrada.</p>}
            <ul className="divide-y divide-linha">
              {(etapas.data ?? []).map((e) => {
                const ts = (tarefas.data ?? []).filter((t) => t.etapa_id === e.id);
                return (
                  <li key={e.id} className="px-5 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium">{e.nome} {e.concluida_em ? <Selo tom="verde">Encerrada</Selo> : e.prazo && e.prazo < hoje ? <Selo tom="vermelho">Prazo vencido</Selo> : null}
                        <span className="ml-1 text-xs font-normal text-tinta-fraca">{e.prazo && `prazo ${f.data(e.prazo)}`}</span></p>
                      {edita && <span className="flex gap-1">
                        <BotaoAcao acao={alternarConclusao} rotulo={e.concluida_em ? "Reabrir" : "Encerrar etapa"} campos={{ tabela: "projeto_etapas", id: e.id, projeto_id: id, concluir: e.concluida_em ? "0" : "1" }} variante="fantasma" />
                        <BotaoAcao acao={removerItemProjeto} rotulo="Remover" confirmar="Remover etapa?" campos={{ tabela: "projeto_etapas", id: e.id, projeto_id: id }} variante="fantasma" />
                      </span>}
                    </div>
                    {ts.length > 0 && <ul className="mt-2 space-y-1">{ts.map((t) => <LinhaTarefa key={t.id} t={t} />)}</ul>}
                  </li>
                );
              })}
              {(tarefas.data ?? []).some((t) => !t.etapa_id) && (
                <li className="px-5 py-3">
                  <p className="text-sm font-medium text-tinta-suave">Tarefas sem etapa</p>
                  <ul className="mt-2 space-y-1">{tarefas.data!.filter((t) => !t.etapa_id).map((t) => <LinhaTarefa key={t.id} t={t} />)}</ul>
                </li>
              )}
            </ul>
            {edita && <div className="border-t border-linha"><Formulario acao={salvarEtapaProjeto} resetarAoSucesso enviar="Adicionar etapa" colunas={3} campos={[
              { nome: "projeto_id", rotulo: "", tipo: "oculto" }, { nome: "nome", rotulo: "Nova etapa", obrigatorio: true },
              { nome: "prazo", rotulo: "Prazo", tipo: "data" }, { nome: "ordem", rotulo: "Ordem", tipo: "numero" },
            ]} valores={{ projeto_id: id, ordem: (etapas.data?.length ?? 0) + 1 }} /></div>}
          </Cartao>

          <Cartao titulo="Entregas">
            {!(entregas.data ?? []).length ? <p className="p-5 text-sm text-tinta-fraca">Nenhuma entrega definida.</p> : (
              <ul className="divide-y divide-linha">{entregas.data!.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                  <span>{e.titulo} {e.obrigatoria && <Selo tom="rosa">Obrigatória</Selo>} {e.concluida_em ? <Selo tom="verde">Concluída em {f.data(e.concluida_em)}</Selo> : e.prazo && <span className={e.prazo < hoje ? "text-xs text-vermelho-700" : "text-xs text-tinta-fraca"}>prazo {f.data(e.prazo)}</span>}</span>
                  {edita && <span className="flex gap-1">
                    <BotaoAcao acao={alternarConclusao} rotulo={e.concluida_em ? "Reabrir" : "Marcar concluída"} campos={{ tabela: "entregas", id: e.id, projeto_id: id, concluir: e.concluida_em ? "0" : "1" }} variante="fantasma" />
                    <BotaoAcao acao={removerItemProjeto} rotulo="Remover" confirmar="Remover?" campos={{ tabela: "entregas", id: e.id, projeto_id: id }} variante="fantasma" />
                  </span>}
                </li>
              ))}</ul>
            )}
            {edita && <div className="border-t border-linha"><Formulario acao={salvarEntrega} resetarAoSucesso enviar="Adicionar entrega" colunas={3} campos={[
              { nome: "projeto_id", rotulo: "", tipo: "oculto" }, { nome: "titulo", rotulo: "Nova entrega", obrigatorio: true },
              { nome: "prazo", rotulo: "Prazo", tipo: "data" }, { nome: "obrigatoria", rotulo: "Entrega obrigatória", tipo: "checkbox" },
            ]} valores={{ projeto_id: id, obrigatoria: true }} /></div>}
          </Cartao>

          <Cartao titulo="Riscos, impedimentos e decisões">
            {!(registros.data ?? []).length ? <p className="p-5 text-sm text-tinta-fraca">Nenhum registro.</p> : (
              <ul className="divide-y divide-linha">{registros.data!.map((r) => (
                <li key={r.id} className="px-5 py-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2"><Selo valor={r.tipo === "risco" || r.tipo === "impedimento" ? (r.resolvido_em ? "concluido" : "em_risco") : undefined}>{rotulo(REGISTRO_PROJETO, r.tipo)}</Selo>
                    <span className="text-xs text-tinta-fraca">{f.dataHora(r.created_at)}{r.resolvido_em && ` · resolvido em ${f.data(r.resolvido_em)}`}</span></div>
                  <p className="mt-1 whitespace-pre-line">{r.descricao}</p>
                  {edita && !r.resolvido_em && (r.tipo === "risco" || r.tipo === "impedimento") && <div className="mt-1"><BotaoAcao acao={resolverRegistro} rotulo="Marcar como resolvido" campos={{ id: r.id, projeto_id: id }} variante="fantasma" /></div>}
                </li>
              ))}</ul>
            )}
            {edita && <div className="border-t border-linha"><Formulario acao={registrarNoProjeto} resetarAoSucesso enviar="Registrar" campos={[
              { nome: "projeto_id", rotulo: "", tipo: "oculto" },
              { nome: "tipo", rotulo: "Tipo", tipo: "select", opcoes: opcoes.registroProjeto, obrigatorio: true },
              { nome: "descricao", rotulo: "Descrição", tipo: "textarea", obrigatorio: true },
            ]} valores={{ projeto_id: id }} /></div>}
          </Cartao>
        </div>

        <div className="space-y-6">
          <Cartao titulo="Cronograma">
            {!cronograma.length ? <p className="p-5 text-sm text-tinta-fraca">Defina prazos em etapas, entregas ou tarefas para montar o cronograma.</p> : (
              <ol className="relative space-y-3 p-5 pl-8 before:absolute before:bottom-5 before:left-[18px] before:top-5 before:w-px before:bg-linha">
                {cronograma.map((c, i) => (
                  <li key={i} className="relative text-sm">
                    <span className={`absolute -left-[18px] top-1.5 size-2.5 rounded-full ring-2 ring-superficie ${c.feito ? "bg-verde-700" : c.data < hoje ? "bg-vermelho-700" : "bg-rosa-300"}`} aria-hidden />
                    <p className="text-xs tabular-nums text-tinta-fraca">{f.data(c.data)} · {c.tipo}{c.feito ? " · concluído" : c.data < hoje ? " · vencido" : ""}</p>
                    <p>{c.titulo}</p>
                  </li>
                ))}
              </ol>
            )}
          </Cartao>

          <Cartao titulo="Equipe envolvida">
            {!(equipe.data ?? []).length ? <p className="p-5 text-sm text-tinta-fraca">Nenhuma integrante vinculada. Edite o projeto para definir a equipe.</p> : (
              <ul className="divide-y divide-linha text-sm">{equipe.data!.map((m) => {
                const mm = m.membros_equipe as unknown as { id: string; nome: string; cargo: string };
                return <li key={mm.id} className="px-5 py-2.5">{mm.nome} <span className="text-xs text-tinta-fraca">· {m.funcao ?? mm.cargo}</span></li>;
              })}</ul>
            )}
          </Cartao>

          {participantes.data && (
            <Cartao titulo={`Associadas participantes (${participantes.data.filter((x) => !x.ate).length})`}>
              {!participantes.data.length ? <p className="p-5 text-sm text-tinta-fraca">Nenhuma participante vinculada.</p> : (
                <ul className="divide-y divide-linha text-sm">{participantes.data.map((x) => {
                  const a = x.associadas as unknown as { nome_completo: string; nome_preferencia: string | null };
                  return <li key={x.associada_id} className="px-5 py-2.5"><Link href={`/associadas/${x.associada_id}`} className="hover:text-rosa-700">{a.nome_preferencia || a.nome_completo}</Link>
                    <span className="text-xs text-tinta-fraca"> · {rotulo(FUNCAO_PARTICIPANTE, x.funcao)}{x.ate && ` · até ${f.data(x.ate)}`}</span></li>;
                })}</ul>
              )}
              {edita && <div className="border-t border-linha"><Formulario acao={vincularProjeto} resetarAoSucesso enviar="Vincular" colunas={1} campos={[
                { nome: "projeto_id", rotulo: "", tipo: "oculto" },
                { nome: "associada_id", rotulo: "Associada", tipo: "select", opcoes: associadas, obrigatorio: true },
                { nome: "funcao", rotulo: "Função", tipo: "select", opcoes: opcoes.funcaoParticipante, semVazio: true },
              ]} valores={{ projeto_id: id }} /></div>}
            </Cartao>
          )}

          <Cartao titulo="Parceiros vinculados">
            {!(parceiros.data ?? []).length ? <p className="p-5 text-sm text-tinta-fraca">Nenhuma organização vinculada.</p> : (
              <ul className="divide-y divide-linha text-sm">{parceiros.data!.map((x) => {
                const o = x.parceiros as unknown as { id: string; nome: string };
                return <li key={o.id} className="px-5 py-2.5"><Link href={`/parcerias/${o.id}`} className="hover:text-rosa-700">{o.nome}</Link></li>;
              })}</ul>
            )}
            {edita && (todosParceiros.data ?? []).length > 0 && <div className="border-t border-linha"><Formulario acao={vincularParceiroProjeto} enviar="Vincular" colunas={1} campos={[
              { nome: "projeto_id", rotulo: "", tipo: "oculto" },
              { nome: "parceiro_id", rotulo: "Organização", tipo: "select", opcoes: todosParceiros.data!.map((o) => ({ valor: o.id, rotulo: o.nome })), obrigatorio: true },
            ]} valores={{ projeto_id: id }} /></div>}
          </Cartao>

          <Cartao titulo="Eventos e documentos">
            <div className="space-y-3 p-5 text-sm">
              {!(eventos.data ?? []).length && !(documentos.data ?? []).length && <p className="text-tinta-fraca">Nenhum evento ou documento vinculado.</p>}
              {(eventos.data ?? []).map((e) => <p key={e.id}><Link href={`/eventos/${e.id}`} className="hover:text-rosa-700">{e.nome}</Link> <span className="text-xs text-tinta-fraca">· {f.data(e.inicio)} · {e.presentes} presentes</span></p>)}
              {(documentos.data ?? []).map((d) => <p key={d.id}><Link href={`/documentos?id=${d.id}`} className="hover:text-rosa-700">{d.nome}</Link></p>)}
            </div>
          </Cartao>
        </div>
      </div>
    </>
  );
}

function LinhaTarefa({ t }: { t: { id: string; titulo: string; status: string; prazo: string | null; responsavel_nome: string | null; atrasada: boolean } }) {
  return (
    <li className="flex flex-wrap items-center gap-2 text-sm">
      <Link href={`/tarefas?tarefa=${t.id}`} className={t.status === "concluida" ? "text-tinta-fraca line-through" : "hover:text-rosa-700"}>{t.titulo}</Link>
      <Selo valor={t.atrasada ? "atrasada" : t.status}>{t.atrasada ? "Atrasada" : rotulo(TAREFA_STATUS, t.status)}</Selo>
      <span className="text-xs text-tinta-fraca">{t.responsavel_nome ?? "sem responsável"}{t.prazo && ` · ${f.data(t.prazo)}`}</span>
    </li>
  );
}
