import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { podeEditar, podeVerAssociadas, podeEditarEventos, podeEventosOuInternas } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesAssociadas } from "@/lib/dados";
import * as f from "@/lib/formato";
import { agoraMs } from "@/lib/regras";
import { CONVIDADO_PAPEL, EVENTO_CATEGORIA, EVENTO_FORMATO, EVENTO_STATUS, opcoes, rotulo } from "@/lib/rotulos";
import { Aviso, CabecalhoPagina, Cartao, Definicoes, LinkBotao, Metrica, Selo } from "@/components/ui/basicos";
import { BotaoAcao, Expansivel, Formulario } from "@/components/ui/formulario";
import { SeletorRapido } from "@/components/ui/seletor-rapido";
import { inscreverParticipantes, marcarPresenca, mudarStatusEvento, removerConvidado, removerParticipante, salvarConvidado, salvarPosEvento, vincularParceiroEvento } from "@/app/acoes/eventos";

export const metadata: Metadata = { title: "Evento" };

export default async function DetalheEvento({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string }> }) {
  const sessao = await exigirSessao();
  const { id } = await params;
  const { salvo } = await searchParams;
  const s = await criarClienteServidor();
  const { data: e } = await s.from("v_eventos").select("*").eq("id", id).maybeSingle();
  if (!e) notFound();
  const edita = podeEditarEventos(sessao);
  const editaPresenca = podeEventosOuInternas(sessao);
  const veAssociadas = podeVerAssociadas(sessao);
  const [part, conv, parc, todosParc, tarefas, docs, associadas] = await Promise.all([
    veAssociadas ? s.from("evento_participantes").select("associada_id, inscrita, presente, associadas(nome_completo, nome_preferencia, cidade)").eq("evento_id", id) : Promise.resolve({ data: null }),
    s.from("evento_convidados").select("*").eq("evento_id", id).order("created_at"),
    s.from("evento_parceiros").select("parceiros(id, nome)").eq("evento_id", id),
    s.from("parceiros").select("id, nome").order("nome"),
    s.from("v_tarefas").select("id, titulo, status, atrasada").eq("evento_id", id),
    s.from("documentos").select("id, nome").eq("evento_id", id),
    veAssociadas && editaPresenca ? opcoesAssociadas() : Promise.resolve([]),
  ]);
  const iniciou = Boolean(e.inicio) && new Date(e.inicio).getTime() <= agoraMs();
  const participantes = (part.data ?? []).sort((a, b) => {
    const na = (a.associadas as unknown as { nome_completo: string }).nome_completo; const nb = (b.associadas as unknown as { nome_completo: string }).nome_completo;
    return na.localeCompare(nb, "pt-BR");
  });
  const jaNaLista = new Set(participantes.map((p) => p.associada_id));

  return (
    <>
      <CabecalhoPagina titulo={e.nome} trilha={[{ rotulo: "Eventos", href: "/eventos" }]}
        descricao={<span className="flex flex-wrap items-center gap-2"><Selo valor={e.status}>{rotulo(EVENTO_STATUS, e.status)}</Selo>
          <span>{e.inicio ? <>{f.dataPorExtenso(new Date(e.inicio))} · {f.hora(e.inicio)}{e.fim && ` – ${f.hora(e.fim)}`}</> : "Data a definir"}</span></span>}
        acoes={edita && <>
          <SeletorRapido acao={mudarStatusEvento} nome="status" rotulo="Status do evento" opcoes={opcoes.eventoStatus} valor={e.status} campos={{ id }} />
          <LinkBotao href={`/eventos/${id}/editar`} variante="secundario" icone={Pencil}>Editar</LinkBotao>
        </>} />
      {salvo && <div className="mb-4"><Aviso tom="verde">Evento salvo.</Aviso></div>}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metrica rotulo="Inscritas" valor={e.inscritas} detalhe={e.capacidade ? `capacidade ${e.capacidade}` : "associadas inscritas"} />
        <Metrica rotulo="Presentes" valor={e.presentes} detalhe="associadas com presença registrada" />
        <Metrica rotulo="Participantes únicas" valor={e.presentes} detalhe="cada pessoa conta uma vez por evento" />
        <Metrica rotulo="Público externo" valor={e.participantes_externos ?? "—"} detalhe="não cadastradas (registro manual)" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Cartao titulo="Informações">
            <Definicoes itens={[
              ["Categoria", rotulo(EVENTO_CATEGORIA, e.categoria)], ["Formato", rotulo(EVENTO_FORMATO, e.formato)], ["Local", e.local ?? "—"],
              ["Responsável", e.responsavel_nome ?? "—"], ["Projeto", e.projeto_id ? <Link href={`/projetos/${e.projeto_id}`} className="text-rosa-700 hover:underline">{e.projeto_nome}</Link> : "—"],
              ["Público-alvo", e.publico_alvo ?? "—"], ["Link de inscrição", e.link_inscricao ? <a href={e.link_inscricao} target="_blank" rel="noopener noreferrer" className="break-all text-rosa-700 hover:underline">{e.link_inscricao}</a> : "—"],
              ["Custo registrado", f.moeda(e.custo_registrado)], ["Descrição", e.descricao ?? "—"], ["Materiais necessários", e.materiais_necessarios ?? "—"], ["Resultados esperados", e.resultados_esperados ?? "—"],
            ]} />
          </Cartao>

          {part.data && (
            <Cartao titulo="Participantes e lista de presença">
              {!iniciou && <p className="border-b border-linha px-5 py-3 text-xs text-tinta-fraca">A presença poderá ser registrada a partir do início do evento. Inscrição não equivale a presença.</p>}
              {!participantes.length ? <p className="p-5 text-sm text-tinta-fraca">Nenhuma associada registrada neste evento.</p> : (
                <div className="overflow-x-auto"><table className="tabela">
                  <thead><tr><th>Nome</th><th>Inscrição</th><th>Presença</th>{editaPresenca && <th />}</tr></thead>
                  <tbody>{participantes.map((p) => {
                    const a = p.associadas as unknown as { nome_completo: string; nome_preferencia: string | null; cidade: string | null };
                    return (
                      <tr key={p.associada_id}>
                        <td><Link href={`/associadas/${p.associada_id}`} className="hover:text-rosa-700">{a.nome_preferencia || a.nome_completo}</Link>{a.cidade && <span className="text-xs text-tinta-fraca"> · {a.cidade}</span>}</td>
                        <td>{p.inscrita ? <Selo tom="azul">Inscrita</Selo> : <span className="text-xs text-tinta-fraca">Sem inscrição prévia</span>}</td>
                        <td>{editaPresenca && iniciou && e.status !== "cancelado" ? (
                          <BotaoAcao acao={marcarPresenca} rotulo={p.presente ? "Presente ✓" : "Marcar presença"} campos={{ evento_id: id, associada_id: p.associada_id, presente: p.presente ? "0" : "1" }} variante={p.presente ? "primario" : "secundario"} />
                        ) : p.presente ? <Selo tom="verde">Presente</Selo> : <span className="text-xs text-tinta-fraca">—</span>}</td>
                        {editaPresenca && <td><BotaoAcao acao={removerParticipante} rotulo="Remover" confirmar="Remover?" campos={{ evento_id: id, associada_id: p.associada_id }} variante="fantasma" /></td>}
                      </tr>
                    );
                  })}</tbody>
                </table></div>
              )}
              {editaPresenca && (
                <div className="border-t border-linha">
                  <Formulario acao={inscreverParticipantes} resetarAoSucesso enviar="Adicionar à lista" colunas={1} campos={[
                    { nome: "evento_id", rotulo: "", tipo: "oculto" },
                    { nome: "associadas", rotulo: "Registrar associadas (inscritas)", tipo: "multiselect", opcoes: associadas.filter((o) => !jaNaLista.has(o.valor)) },
                  ]} valores={{ evento_id: id }} />
                </div>
              )}
            </Cartao>
          )}

          <Cartao titulo="Relatório pós-evento">
            {edita ? (
              <Formulario acao={salvarPosEvento} enviar="Salvar relatório" campos={[
                { nome: "id", rotulo: "", tipo: "oculto" },
                { nome: "participantes_externos", rotulo: "Participantes externas (não cadastradas)", tipo: "numero", ajuda: "Contagem registrada manualmente; não entra nos indicadores de associadas." },
                { nome: "perfil_publico", rotulo: "Perfil do público" },
                { nome: "conteudo_apresentado", rotulo: "Conteúdo apresentado", tipo: "textarea" },
                { nome: "resultados_alcancados", rotulo: "Resultados alcançados", tipo: "textarea", ajuda: "Somente resultados observados." },
                { nome: "encaminhamentos", rotulo: "Encaminhamentos", tipo: "textarea" },
                { nome: "materiais_produzidos", rotulo: "Materiais produzidos", tipo: "textarea" },
                { nome: "feedback_agregado", rotulo: "Feedback agregado", tipo: "textarea", ajuda: "Resumo geral, sem identificar participantes." },
                { nome: "proximas_acoes", rotulo: "Próximas ações", tipo: "textarea" },
              ]} valores={e} />
            ) : (
              <Definicoes itens={[["Público externo", f.numero(e.participantes_externos)], ["Perfil do público", e.perfil_publico ?? "—"], ["Conteúdo apresentado", e.conteudo_apresentado ?? "—"],
                ["Resultados alcançados", e.resultados_alcancados ?? "—"], ["Encaminhamentos", e.encaminhamentos ?? "—"], ["Materiais produzidos", e.materiais_produzidos ?? "—"],
                ["Feedback agregado", e.feedback_agregado ?? "—"], ["Próximas ações", e.proximas_acoes ?? "—"]]} />
            )}
          </Cartao>
        </div>

        <div className="space-y-6">
          <Cartao titulo="Convidadas e palestrantes">
            {!(conv.data ?? []).length ? <p className="p-5 text-sm text-tinta-fraca">Nenhuma convidada registrada.</p> : (
              <ul className="divide-y divide-linha text-sm">{conv.data!.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 px-5 py-2.5">
                  <span>{c.nome} <span className="text-xs text-tinta-fraca">· {rotulo(CONVIDADO_PAPEL, c.papel)}{c.organizacao && ` · ${c.organizacao}`}</span></span>
                  {edita && <BotaoAcao acao={removerConvidado} rotulo="Remover" campos={{ id: c.id, evento_id: id }} variante="fantasma" />}
                </li>
              ))}</ul>
            )}
            {edita && <div className="border-t border-linha"><Formulario acao={salvarConvidado} resetarAoSucesso enviar="Adicionar" colunas={1} campos={[
              { nome: "evento_id", rotulo: "", tipo: "oculto" }, { nome: "nome", rotulo: "Nome", obrigatorio: true },
              { nome: "papel", rotulo: "Papel", tipo: "select", opcoes: opcoes.convidadoPapel, semVazio: true }, { nome: "organizacao", rotulo: "Organização" },
            ]} valores={{ evento_id: id }} /></div>}
          </Cartao>

          <Cartao titulo="Parceiros">
            {!(parc.data ?? []).length ? <p className="p-5 text-sm text-tinta-fraca">Nenhuma organização vinculada.</p> : (
              <ul className="divide-y divide-linha text-sm">{parc.data!.map((x) => { const o = x.parceiros as unknown as { id: string; nome: string }; return <li key={o.id} className="px-5 py-2.5"><Link href={`/parcerias/${o.id}`} className="hover:text-rosa-700">{o.nome}</Link></li>; })}</ul>
            )}
            {edita && (todosParc.data ?? []).length > 0 && <div className="border-t border-linha"><Formulario acao={vincularParceiroEvento} enviar="Vincular" colunas={1} campos={[
              { nome: "evento_id", rotulo: "", tipo: "oculto" },
              { nome: "parceiro_id", rotulo: "Organização", tipo: "select", opcoes: todosParc.data!.map((o) => ({ valor: o.id, rotulo: o.nome })), obrigatorio: true },
            ]} valores={{ evento_id: id }} /></div>}
          </Cartao>

          <Cartao titulo="Tarefas e documentos">
            <div className="space-y-2 p-5 text-sm">
              {(tarefas.data ?? []).map((t) => <p key={t.id}><Link href={`/tarefas?tarefa=${t.id}`} className="hover:text-rosa-700">{t.titulo}</Link> {t.atrasada && <Selo tom="vermelho">Atrasada</Selo>}</p>)}
              {(docs.data ?? []).map((d) => <p key={d.id}><Link href={`/documentos?id=${d.id}`} className="hover:text-rosa-700">{d.nome}</Link></p>)}
              {!(tarefas.data ?? []).length && !(docs.data ?? []).length && <p className="text-tinta-fraca">Nada vinculado.</p>}
              {podeEditar(sessao) && <Link href={`/tarefas?nova=1#nova-tarefa`} className="block text-rosa-700 hover:underline">Criar tarefa</Link>}
            </div>
          </Cartao>
          {!veAssociadas && <Expansivel rotulo="Sobre os dados de participantes"><p className="p-5 text-sm text-tinta-suave">A lista nominal de participantes é visível apenas para a equipe operacional. Os totais acima são agregados.</p></Expansivel>}
        </div>
      </div>
    </>
  );
}
