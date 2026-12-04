import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { ListChecks } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { eGestao, podeEditar } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesEventos, opcoesMembros, opcoesProjetos } from "@/lib/dados";
import * as f from "@/lib/formato";
import { hojeISO } from "@/lib/regras";
import { PRIORIDADE, TAREFA_STATUS, opcoes, rotulo } from "@/lib/rotulos";
import { Aviso, CabecalhoPagina, Cartao, Definicoes, Selo, Vazio } from "@/components/ui/basicos";
import { BotaoAcao, Expansivel, Formulario, type CampoDef, type ValorCampo } from "@/components/ui/formulario";
import { Filtros, Paginacao, paginaAtual, param, termoSeguro, type Params } from "@/components/ui/listas";
import { SeletorRapido } from "@/components/ui/seletor-rapido";
import { AgendaSemanal } from "@/components/agenda-semanal";
import { adicionarDependencia, comentarTarefa, excluirTarefa, mudarStatusTarefa, removerDependencia, salvarTarefa } from "@/app/acoes/tarefas";

export const metadata: Metadata = { title: "Tarefas e agenda" };

const ORDEM_PRIORIDADE = { urgente: 0, alta: 1, media: 2, baixa: 3 } as Record<string, number>;

export default async function Tarefas({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao();
  const sp = await searchParams;
  const visao = param(sp, "visao") === "quadro" ? "quadro" : "lista";
  const edita = podeEditar(sessao);
  const s = await criarClienteServidor();
  const hoje = hojeISO();

  let q = s.from("v_tarefas").select("id, titulo, status, prioridade, prazo, atrasada, responsavel_id, responsavel_nome, projeto_id, projeto_nome, impedimento", { count: "exact" });
  if (param(sp, "q")) q = q.ilike("titulo", `%${termoSeguro(param(sp, "q")!)}%`);
  if (param(sp, "status")) q = q.eq("status", param(sp, "status")!);
  else if (!param(sp, "todas")) q = q.not("status", "in", "(concluida,cancelada)");
  const resp = param(sp, "minhas") ? sessao.membroId ?? "00000000-0000-0000-0000-000000000000" : param(sp, "responsavel");
  if (resp === "nenhuma") q = q.is("responsavel_id", null); else if (resp) q = q.eq("responsavel_id", resp);
  if (param(sp, "projeto")) q = q.eq("projeto_id", param(sp, "projeto")!);
  if (param(sp, "prioridade")) q = q.eq("prioridade", param(sp, "prioridade")!);
  if (param(sp, "situacao") === "atrasadas") q = q.eq("atrasada", true);
  if (param(sp, "prazo_ate")) q = q.lte("prazo", param(sp, "prazo_ate")!);
  const { de, ate } = paginaAtual(sp);
  q = q.order("prazo", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false });
  if (visao === "lista") q = q.range(de, ate); else q = q.limit(300);

  const idDetalhe = param(sp, "tarefa");
  const [{ data, count, error }, membros, projetos, eventos, detalhe] = await Promise.all([
    q, opcoesMembros(), opcoesProjetos(), opcoesEventos(),
    idDetalhe ? s.from("v_tarefas").select("*").eq("id", idDetalhe).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const tarefas = [...(data ?? [])].sort((a, b) => (a.prazo ?? "9999") === (b.prazo ?? "9999") ? (ORDEM_PRIORIDADE[a.prioridade] - ORDEM_PRIORIDADE[b.prioridade]) : 0);

  const campos = (comId: boolean): CampoDef[] => [
    ...(comId ? [{ nome: "id", rotulo: "", tipo: "oculto" as const }] : []),
    { nome: "$colaboradoras", rotulo: "", tipo: "oculto" },
    { nome: "titulo", rotulo: "Título", obrigatorio: true, inteira: true },
    { nome: "responsavel_id", rotulo: "Responsável", tipo: "select", opcoes: membros },
    { nome: "prazo", rotulo: "Prazo", tipo: "data" },
    { nome: "prioridade", rotulo: "Prioridade", tipo: "select", opcoes: opcoes.prioridade, semVazio: true },
    { nome: "status", rotulo: "Status", tipo: "select", opcoes: opcoes.tarefaStatus, semVazio: true },
    { nome: "projeto_id", rotulo: "Projeto relacionado", tipo: "select", opcoes: projetos },
    { nome: "evento_id", rotulo: "Evento relacionado", tipo: "select", opcoes: eventos },
    { nome: "descricao", rotulo: "Descrição", tipo: "textarea" },
    { nome: "impedimento", rotulo: "Impedimento (obrigatório se bloqueada)", inteira: true },
    { nome: "colaboradoras", rotulo: "Colaboradoras", tipo: "multiselect", opcoes: membros },
  ];
  const baseQs = Object.fromEntries(Object.entries(sp).filter(([k, x]) => typeof x === "string" && !["visao", "pagina", "tarefa", "salvo", "nova"].includes(k))) as Record<string, string>;
  const link = (extra: Record<string, string>) => `/tarefas?${new URLSearchParams({ ...baseQs, ...extra })}`;

  return (
    <>
      <CabecalhoPagina titulo="Tarefas e agenda" descricao="Cronograma semanal de cada integrante e tarefas com prazo. Uma tarefa só é considerada atrasada quando o prazo passou e ela não está concluída nem cancelada." />

      {!detalhe.data && <AgendaSemanal sessao={sessao} />}

      {detalhe.data && <Detalhe t={detalhe.data} edita={edita} gestao={eGestao(sessao)} campos={campos(true)} salvo={Boolean(param(sp, "salvo"))} fechar={link(visao === "quadro" ? { visao } : {})} />}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-lg bg-superficie p-1 ring-1 ring-linha">
          {(["lista", "quadro"] as const).map((v) => (
            <Link key={v} href={link(v === "quadro" ? { visao: "quadro" } : {})} aria-current={visao === v ? "page" : undefined}
              className={clsx("rounded-md px-3 py-1.5 text-sm", visao === v ? "bg-rosa-50 font-medium text-rosa-700" : "text-tinta-suave")}>{v === "lista" ? "Lista" : "Quadro Kanban"}</Link>
          ))}
        </div>
        <Link href="/tarefas?minhas=1" className={clsx("rounded-lg px-3 py-1.5 text-sm ring-1 ring-linha", param(sp, "minhas") ? "bg-rosa-50 text-rosa-700" : "bg-superficie text-tinta-suave")}>Minhas tarefas</Link>
        <Link href="/tarefas?situacao=atrasadas" className={clsx("rounded-lg px-3 py-1.5 text-sm ring-1 ring-linha", param(sp, "situacao") ? "bg-vermelho-50 text-vermelho-700" : "bg-superficie text-tinta-suave")}>Atrasadas</Link>
        <Link href="/tarefas?responsavel=nenhuma" className="rounded-lg bg-superficie px-3 py-1.5 text-sm text-tinta-suave ring-1 ring-linha">Sem responsável</Link>
      </div>

      <Cartao>
        <Filtros base="/tarefas" params={sp} extras={visao === "quadro" ? { visao } : undefined} filtros={[
          { nome: "q", rotulo: "Buscar", tipo: "busca", placeholder: "Título da tarefa" },
          { nome: "responsavel", rotulo: "Responsável", tipo: "select", opcoes: [{ valor: "nenhuma", rotulo: "Sem responsável" }, ...membros] },
          { nome: "projeto", rotulo: "Projeto", tipo: "select", opcoes: projetos },
          { nome: "status", rotulo: "Status", tipo: "select", opcoes: opcoes.tarefaStatus },
          { nome: "prioridade", rotulo: "Prioridade", tipo: "select", opcoes: opcoes.prioridade },
          { nome: "prazo_ate", rotulo: "Prazo até", tipo: "data" },
          { nome: "todas", rotulo: "Incluir", tipo: "select", opcoes: [{ valor: "1", rotulo: "Concluídas e canceladas" }] },
        ]} />
        {error ? <p className="p-5 text-sm text-vermelho-700">Não foi possível carregar as tarefas.</p> : !tarefas.length ? (
          <Vazio icone={ListChecks} titulo="Nenhuma tarefa encontrada">Por padrão, tarefas concluídas e canceladas ficam ocultas.</Vazio>
        ) : visao === "lista" ? (
          <>
            <div className="overflow-x-auto">
              <table className="tabela">
                <thead><tr><th>Tarefa</th><th>Status</th><th className="hidden md:table-cell">Responsável</th><th>Prazo</th><th className="hidden lg:table-cell">Projeto</th></tr></thead>
                <tbody>{tarefas.map((t) => (
                  <tr key={t.id}>
                    <td><Link href={link({ tarefa: t.id })} scroll={false} className="font-medium hover:text-rosa-700">{t.titulo}</Link>
                      <div className="mt-1 flex gap-1"><Selo valor={t.prioridade}>{rotulo(PRIORIDADE, t.prioridade)}</Selo>{t.atrasada && <Selo tom="vermelho">Atrasada</Selo>}</div></td>
                    <td>{edita ? <SeletorRapido acao={mudarStatusTarefa} nome="status" rotulo="Status da tarefa" opcoes={opcoes.tarefaStatus} valor={t.status} campos={{ id: t.id }} /> : <Selo valor={t.status}>{rotulo(TAREFA_STATUS, t.status)}</Selo>}</td>
                    <td className="hidden text-tinta-suave md:table-cell">{t.responsavel_nome ?? <Selo tom="ambar">Sem responsável</Selo>}</td>
                    <td className={clsx("tabular-nums", t.atrasada ? "text-vermelho-700" : t.prazo === hoje ? "text-ambar-700" : "text-tinta-suave")}>{f.data(t.prazo)}</td>
                    <td className="hidden text-tinta-suave lg:table-cell">{t.projeto_id ? <Link href={`/projetos/${t.projeto_id}`} className="hover:text-rosa-700">{t.projeto_nome}</Link> : "—"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <Paginacao base="/tarefas" params={sp} total={count ?? 0} />
          </>
        ) : (
          <div className="overflow-x-auto p-4">
            <div className="flex gap-3" style={{ minWidth: 6 * 250 }}>
              {opcoes.tarefaStatus.filter((c) => param(sp, "todas") || param(sp, "status") || !["concluida", "cancelada"].includes(c.valor)).map((col) => {
                const itens = tarefas.filter((t) => t.status === col.valor);
                return (
                  <section key={col.valor} className="w-64 shrink-0 rounded-xl bg-rosa-50/50 p-2 ring-1 ring-linha" aria-label={col.rotulo}>
                    <h2 className="flex items-center justify-between px-2 py-1.5 text-[13px] font-semibold">{col.rotulo}<span className="text-xs font-normal text-tinta-fraca">{itens.length}</span></h2>
                    <ul className="space-y-2">{itens.map((t) => (
                      <li key={t.id} className="rounded-lg bg-superficie p-3 ring-1 ring-linha">
                        <Link href={link({ visao: "quadro", tarefa: t.id })} className="text-sm font-medium hover:text-rosa-700">{t.titulo}</Link>
                        <p className="mt-0.5 text-xs text-tinta-fraca">{t.responsavel_nome ?? "Sem responsável"}{t.prazo && ` · ${f.data(t.prazo)}`}</p>
                        <div className="mt-1 flex gap-1">{t.atrasada && <Selo tom="vermelho">Atrasada</Selo>}<Selo valor={t.prioridade}>{rotulo(PRIORIDADE, t.prioridade)}</Selo></div>
                        {edita && <div className="mt-2"><SeletorRapido acao={mudarStatusTarefa} nome="status" rotulo="Mover para" opcoes={opcoes.tarefaStatus} valor={t.status} campos={{ id: t.id }} /></div>}
                      </li>
                    ))}</ul>
                  </section>
                );
              })}
            </div>
          </div>
        )}
      </Cartao>
      {edita && (
        <div id="nova-tarefa" className="mt-6 scroll-mt-20">
          <Expansivel rotulo="+ Criar tarefa" aberto={Boolean(param(sp, "nova") || (param(sp, "projeto") && !idDetalhe))}>
            <Formulario acao={salvarTarefa} campos={campos(false)} resetarAoSucesso enviar="Criar tarefa"
              valores={{ status: "a_fazer", prioridade: "media", projeto_id: param(sp, "projeto"), responsavel_id: sessao.membroId, $colaboradoras: "1" }} />
          </Expansivel>
        </div>
      )}
    </>
  );
}

async function Detalhe({ t, edita, gestao, campos, salvo, fechar }: { t: Record<string, unknown> & { id: string }; edita: boolean; gestao: boolean; campos: CampoDef[]; salvo: boolean; fechar: string }) {
  const s = await criarClienteServidor();
  const [com, colab, deps, outras, hist] = await Promise.all([
    s.from("tarefa_comentarios").select("id, texto, created_at, autor_id").eq("tarefa_id", t.id).order("created_at"),
    s.from("tarefa_colaboradores").select("membro_id, membros_equipe(nome)").eq("tarefa_id", t.id),
    s.from("tarefa_dependencias").select("depende_de_id, tarefas!tarefa_dependencias_depende_de_id_fkey(titulo, status)").eq("tarefa_id", t.id),
    s.from("tarefas").select("id, titulo").neq("id", t.id).not("status", "in", "(concluida,cancelada)").order("titulo").limit(300),
    gestao ? s.from("auditoria").select("id, acao, campos_alterados, alteracoes, created_at").eq("tabela", "tarefas").eq("registro_id", t.id).order("created_at", { ascending: false }).limit(20) : Promise.resolve({ data: null }),
  ]);
  const { data: autores } = await s.from("membros_equipe").select("perfil_id, nome").in("perfil_id", (com.data ?? []).map((c) => c.autor_id).filter(Boolean));
  const nomeAutor = (id: string | null) => autores?.find((a) => a.perfil_id === id)?.nome ?? "Integrante";
  const atrasada = Boolean(t.atrasada);
  return (
    <Cartao className="mb-6 border-rosa-200" titulo={<span className="flex flex-wrap items-center gap-2">{String(t.titulo)} {atrasada && <Selo tom="vermelho">Atrasada</Selo>}</span>}
      acao={<Link href={fechar} scroll={false} className="text-sm text-tinta-suave hover:underline">Fechar</Link>}>
      {salvo && <div className="px-5 pt-4"><Aviso tom="verde">Tarefa salva.</Aviso></div>}
      <Definicoes itens={[
        ["Status", rotulo(TAREFA_STATUS, String(t.status))], ["Prioridade", rotulo(PRIORIDADE, String(t.prioridade))],
        ["Responsável", (t.responsavel_nome as string) ?? "—"], ["Prazo", f.data(t.prazo as string)],
        ["Projeto", (t.projeto_nome as string) ?? "—"], ["Criada em", f.dataHora(t.created_at as string)],
        ["Concluída em", f.dataHora(t.concluida_em as string)], ["Colaboradoras", (colab.data ?? []).map((c) => (c.membros_equipe as unknown as { nome: string }).nome).join(", ") || "—"],
        ["Descrição", (t.descricao as string) ?? "—"], ["Impedimento", (t.impedimento as string) ?? "—"],
      ]} />
      <div className="grid gap-0 border-t border-linha lg:grid-cols-2 lg:divide-x lg:divide-linha">
        <div className="p-5">
          <h3 className="mb-2 text-[13px] font-semibold text-tinta-suave">Dependências</h3>
          {!(deps.data ?? []).length ? <p className="text-sm text-tinta-fraca">Esta tarefa não depende de outras.</p> : (
            <ul className="space-y-1 text-sm">{deps.data!.map((d) => {
              const dt = d.tarefas as unknown as { titulo: string; status: string };
              return <li key={d.depende_de_id} className="flex flex-wrap items-center gap-2">Depende de: {dt.titulo} <Selo valor={dt.status}>{rotulo(TAREFA_STATUS, dt.status)}</Selo>
                {edita && <BotaoAcao acao={removerDependencia} rotulo="Remover" campos={{ tarefa_id: t.id, depende_de_id: d.depende_de_id }} variante="fantasma" />}</li>;
            })}</ul>
          )}
          {edita && (outras.data ?? []).length > 0 && <Formulario compacto acao={adicionarDependencia} enviar="Adicionar dependência" colunas={1} campos={[
            { nome: "tarefa_id", rotulo: "", tipo: "oculto" },
            { nome: "depende_de_id", rotulo: "Depende da tarefa", tipo: "select", opcoes: outras.data!.map((o) => ({ valor: o.id, rotulo: o.titulo })), obrigatorio: true },
          ]} valores={{ tarefa_id: t.id }} />}
          {hist.data && (
            <div className="mt-5">
              <h3 className="mb-2 text-[13px] font-semibold text-tinta-suave">Histórico de alterações</h3>
              <ul className="space-y-1 text-xs text-tinta-suave">{hist.data.map((h) => (
                <li key={h.id}>{f.dataHora(h.created_at)} · {h.acao === "INSERT" ? "Criada" : h.campos_alterados.map((c: string) => {
                  const alt = (h.alteracoes as Record<string, { de: unknown; para: unknown }> | null)?.[c];
                  return c === "status" && alt ? `status: ${rotulo(TAREFA_STATUS, String(alt.de))} → ${rotulo(TAREFA_STATUS, String(alt.para))}` : c;
                }).join(", ")}</li>
              ))}</ul>
            </div>
          )}
        </div>
        <div className="p-5">
          <h3 className="mb-2 text-[13px] font-semibold text-tinta-suave">Comentários</h3>
          {!(com.data ?? []).length ? <p className="text-sm text-tinta-fraca">Nenhum comentário.</p> : (
            <ul className="space-y-3 text-sm">{com.data!.map((c) => (
              <li key={c.id}><p className="text-xs text-tinta-fraca">{nomeAutor(c.autor_id)} · {f.dataHora(c.created_at)}</p><p className="whitespace-pre-line">{c.texto}</p></li>
            ))}</ul>
          )}
          {edita && <Formulario compacto acao={comentarTarefa} resetarAoSucesso enviar="Comentar" colunas={1} campos={[
            { nome: "tarefa_id", rotulo: "", tipo: "oculto" }, { nome: "texto", rotulo: "Novo comentário", tipo: "textarea", obrigatorio: true },
          ]} valores={{ tarefa_id: t.id }} />}
        </div>
      </div>
      {edita && (
        <div className="space-y-3 border-t border-linha">
          <Expansivel rotulo="Editar tarefa">
            <Formulario acao={salvarTarefa} campos={campos} valores={{ ...t, $colaboradoras: "1", colaboradoras: (colab.data ?? []).map((c) => c.membro_id as string) } as Record<string, ValorCampo>} />
          </Expansivel>
          <div className="px-5 pb-4"><BotaoAcao acao={excluirTarefa} rotulo="Excluir tarefa" confirmar="Excluir definitivamente? (prefira “Cancelada”)" campos={{ id: t.id }} variante="perigo" /></div>
        </div>
      )}
    </Cartao>
  );
}
