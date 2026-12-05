import Link from "next/link";
import { Activity, CalendarDays, Database, CircleExclamationPoint, Clock, FolderKanban, ListChecks, UserPlus, Users, UsersRound } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { periodoValido, somarDias, hojeISO } from "@/lib/regras";
import * as f from "@/lib/formato";
import { PROJETO_STATUS, TAREFA_STATUS, rotulo } from "@/lib/rotulos";
import { podeEditarInternas, podeVerAssociadas } from "@/lib/permissoes";
import { Barra, CabecalhoPagina, Cartao, Metrica, Selo, Vazio } from "@/components/ui/basicos";
import { GraficoBarras } from "@/components/graficos";
import { param, type Params } from "@/components/ui/listas";

const TABELAS: Record<string, string> = {
  associadas: "Associada", projetos: "Projeto", tarefas: "Tarefa", eventos: "Evento", parceiros: "Parceria", oportunidades: "Oportunidade",
  documentos: "Documento", conteudos: "Conteúdo", reunioes: "Reunião", trilhas: "Trilha", membros_equipe: "Equipe", entregas: "Entrega",
  projeto_etapas: "Etapa de projeto", decisoes: "Decisão", trilha_inscricoes: "Inscrição em trilha", trilha_modulos: "Módulo de trilha",
  projeto_registros: "Registro de projeto", mandatos: "Mandato",
};
const ACAO: Record<string, string> = { INSERT: "criou", UPDATE: "atualizou", DELETE: "removeu" };

export default async function Painel({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao();
  const sp = await searchParams;
  const { inicio, fim } = periodoValido(param(sp, "inicio"), param(sp, "fim"));
  const s = await criarClienteServidor();
  const hoje = hojeISO();

  await s.rpc("gerar_lembretes_prazos");
  const [ind, series, eventos, prazos, projetos, pendencias, atividade] = await Promise.all([
    s.rpc("indicadores_painel", { p_inicio: inicio, p_fim: fim }),
    s.rpc("series_mensais", { p_meses: 12 }),
    s.from("v_eventos").select("id, nome, inicio, local, status, responsavel_nome").gte("inicio", new Date().toISOString()).neq("status", "cancelado").order("inicio").limit(6),
    s.from("v_tarefas").select("id, titulo, prazo, status, responsavel_nome").not("status", "in", "(concluida,cancelada)").gte("prazo", hoje).lte("prazo", somarDias(hoje, 7)).order("prazo").limit(6),
    s.from("v_projetos").select("id, nome, status, responsavel_nome, progresso_calculado, proxima_entrega, tarefas_atrasadas, situacao_manual").in("status", ["ativo", "em_preparacao"]).order("nome").limit(8),
    s.from("v_tarefas").select("id, titulo, prazo, status, responsavel_nome, atrasada, projeto_nome")
      .not("status", "in", "(concluida,cancelada)").or(`prazo.lt.${hoje},responsavel_id.is.null,prazo.lte.${somarDias(hoje, 3)}`).order("prazo", { nullsFirst: false }).limit(8),
    s.rpc("atividade_recente", { p_limite: 10 }),
  ]);
  const i = (ind.data ?? {}) as Record<string, number>;
  // Banco de dados das meninas: visível só para quem tem acesso (presidência e Relações Internas).
  const veBanco = podeEditarInternas(sessao);
  const [banco, bancoAssociadas] = veBanco
    ? await Promise.all([
        s.from("prospeccao").select("id", { count: "exact", head: true }),
        s.from("prospeccao").select("id", { count: "exact", head: true }).not("associada_id", "is", null),
      ])
    : [null, null];
  const serie = (series.data ?? []) as { mes: string; novas_associadas: number; participacoes: number; tarefas_concluidas: number }[];
  const vePessoas = podeVerAssociadas(sessao);
  const nomeCurto = sessao.nome.split(" ")[0];

  const resumo = [
    i.tarefas_atrasadas ? `${i.tarefas_atrasadas} tarefa${i.tarefas_atrasadas > 1 ? "s" : ""} atrasada${i.tarefas_atrasadas > 1 ? "s" : ""}` : "nenhuma tarefa atrasada",
    `${i.proximos_eventos ?? 0} evento${i.proximos_eventos === 1 ? "" : "s"} nos próximos 30 dias`,
    `${i.projetos_ativos ?? 0} projeto${i.projetos_ativos === 1 ? "" : "s"} ativo${i.projetos_ativos === 1 ? "" : "s"}`,
  ].join(" · ");

  // Agenda: eventos e prazos ordenados por data.
  const agenda = [
    ...(eventos.data ?? []).map((e) => ({ tipo: "Evento" as const, id: e.id, titulo: e.nome, quando: e.inicio, href: `/eventos/${e.id}`, quem: e.responsavel_nome, status: e.status })),
    ...(prazos.data ?? []).map((t) => ({ tipo: "Prazo" as const, id: t.id, titulo: t.titulo, quando: `${t.prazo}T23:59:00-03:00`, href: `/tarefas?tarefa=${t.id}`, quem: t.responsavel_nome, status: t.status })),
  ].sort((a, b) => a.quando.localeCompare(b.quando)).slice(0, 8);

  return (
    <>
      <CabecalhoPagina titulo={`${f.saudacao()}, ${nomeCurto}`}
        descricao={<><span className="capitalize">{f.dataPorExtenso()}</span> · {resumo}</>}
        acoes={
          <form method="get" className="flex flex-wrap items-end gap-2" aria-label="Período dos indicadores">
            <div><label htmlFor="inicio" className="block text-xs text-tinta-fraca">De</label><input id="inicio" name="inicio" type="date" defaultValue={inicio} className="campo py-1.5 text-sm" /></div>
            <div><label htmlFor="fim" className="block text-xs text-tinta-fraca">Até</label><input id="fim" name="fim" type="date" defaultValue={fim} className="campo py-1.5 text-sm" /></div>
            <button className="rounded-lg border border-linha-forte bg-superficie px-3 py-1.5 text-sm hover:bg-rosa-50">Aplicar</button>
          </form>
        } />

      {ind.error && <p className="mb-4 rounded-lg bg-vermelho-50 px-3 py-2 text-sm text-vermelho-700">Não foi possível calcular os indicadores agora.</p>}

      <div className={`grid grid-cols-2 gap-3 ${veBanco ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
        {veBanco && <Metrica rotulo="Meninas no banco de dados" valor={f.numero(banco?.count ?? 0)} detalhe={`${f.numero(bancoAssociadas?.count ?? 0)} já são associadas`} icone={Database} href="/banco-de-dados" />}
        <Metrica rotulo="Associadas ativas" valor={f.numero(i.associadas_ativas ?? 0)} detalhe={`de ${f.numero(i.associadas_cadastradas ?? 0)} cadastradas (não arquivadas)`} icone={Users} href={vePessoas ? "/associadas?status=ativa" : "/relatorios"} />
        <Metrica rotulo="Novas no período" valor={f.numero(i.novas_no_periodo ?? 0)} detalhe={`entrada entre ${f.data(inicio)} e ${f.data(fim)}`} icone={UserPlus} href={vePessoas ? `/associadas?entrada_de=${inicio}&entrada_ate=${fim}` : "/relatorios"} />
        <Metrica rotulo="Em integração" valor={f.numero(i.em_integracao ?? 0)} detalhe="status “Em processo de integração”" icone={UsersRound} href={vePessoas ? "/associadas?status=em_integracao" : "/relatorios"} />
        <Metrica rotulo="Projetos ativos" valor={f.numero(i.projetos_ativos ?? 0)} detalhe="status “Ativo”" icone={FolderKanban} href="/projetos?status=ativo" />
        <Metrica rotulo="Tarefas pendentes" valor={f.numero(i.tarefas_pendentes ?? 0)} detalhe={`${i.tarefas_sem_responsavel ?? 0} sem responsável`} icone={ListChecks} href="/tarefas" />
        <Metrica rotulo="Tarefas atrasadas" valor={f.numero(i.tarefas_atrasadas ?? 0)} detalhe="prazo vencido e não concluídas" icone={CircleExclamationPoint} alerta={(i.tarefas_atrasadas ?? 0) > 0} href="/tarefas?situacao=atrasadas" />
        <Metrica rotulo="Próximos eventos" valor={f.numero(i.proximos_eventos ?? 0)} detalhe="nos próximos 30 dias" icone={CalendarDays} href="/eventos" />
        <Metrica rotulo="Participações" valor={f.numero(i.participacoes ?? 0)} detalhe={`${f.numero(i.participantes_unicas ?? 0)} participantes únicas no período`} icone={Activity} href="/relatorios" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Cartao titulo="Agenda próxima" className="lg:col-span-2" acao={<Link href="/eventos" className="text-sm text-rosa-700 hover:underline">Ver calendário</Link>}>
          {agenda.length === 0 ? <Vazio icone={CalendarDays} titulo="Nenhum evento ou prazo nos próximos dias">Eventos futuros e prazos de tarefas dos próximos 7 dias aparecem aqui.</Vazio> : (
            <ul className="divide-y divide-linha">
              {agenda.map((a) => (
                <li key={`${a.tipo}-${a.id}`} className="flex items-center gap-4 px-5 py-3">
                  <div className="w-16 shrink-0 text-center">
                    <p className="text-xs uppercase text-tinta-fraca">{a.tipo === "Evento" ? f.hora(a.quando) : "prazo"}</p>
                    <p className="text-sm font-semibold tabular-nums">{f.data(a.quando).slice(0, 5)}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link href={a.href} className="block truncate text-sm font-medium hover:text-rosa-700">{a.titulo}</Link>
                    <p className="text-xs text-tinta-fraca">{a.tipo} · {a.quem ?? "Sem responsável"}</p>
                  </div>
                  <Selo valor={a.status}>{a.tipo === "Evento" ? rotulo({ planejado: "Planejado", confirmado: "Confirmado", realizado: "Realizado" }, a.status) : rotulo(TAREFA_STATUS, a.status)}</Selo>
                </li>
              ))}
            </ul>
          )}
        </Cartao>

        <Cartao titulo="Pendências prioritárias" acao={<Link href="/tarefas?situacao=atrasadas" className="text-sm text-rosa-700 hover:underline">Ver todas</Link>}>
          {(pendencias.data ?? []).length === 0 ? <Vazio icone={Clock} titulo="Sem pendências prioritárias">Tarefas atrasadas, sem responsável ou vencendo em até 3 dias aparecem aqui.</Vazio> : (
            <ul className="divide-y divide-linha">
              {pendencias.data!.map((t) => (
                <li key={t.id} className="px-5 py-3">
                  <Link href={`/tarefas?tarefa=${t.id}`} className="text-sm font-medium hover:text-rosa-700">{t.titulo}</Link>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-tinta-fraca">
                    {t.atrasada && <Selo tom="vermelho">Atrasada</Selo>}
                    {!t.responsavel_nome && <Selo tom="ambar">Sem responsável</Selo>}
                    <span>Prazo {f.data(t.prazo)}</span>{t.projeto_nome && <span>· {t.projeto_nome}</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Cartao titulo="Projetos em andamento" className="lg:col-span-2" acao={<Link href="/projetos" className="text-sm text-rosa-700 hover:underline">Todos os projetos</Link>}>
          {(projetos.data ?? []).length === 0 ? <Vazio icone={FolderKanban} titulo="Nenhum projeto ativo ou em preparação">Os projetos iniciais estão cadastrados em planejamento. Atualize o status quando começarem.</Vazio> : (
            <div className="overflow-x-auto">
              <table className="tabela">
                <thead><tr><th>Projeto</th><th>Responsável</th><th>Status</th><th>Progresso</th><th>Próxima entrega</th></tr></thead>
                <tbody>
                  {projetos.data!.map((p) => (
                    <tr key={p.id}>
                      <td><Link href={`/projetos/${p.id}`} className="font-medium hover:text-rosa-700">{p.nome}</Link>
                        {p.tarefas_atrasadas > 0 && <p className="text-xs text-vermelho-700">{p.tarefas_atrasadas} tarefa(s) atrasada(s)</p>}</td>
                      <td className="text-tinta-suave">{p.responsavel_nome ?? "—"}</td>
                      <td><Selo valor={p.status}>{rotulo(PROJETO_STATUS, p.status)}</Selo></td>
                      <td><Barra valor={p.progresso_calculado} rotulo="Progresso calculado pelas tarefas" /></td>
                      <td className="tabular-nums text-tinta-suave">{f.data(p.proxima_entrega)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Cartao>

        <Cartao titulo="Atividade recente">
          {(atividade.data ?? []).length === 0 ? <Vazio icone={Activity} titulo="Sem alterações registradas" /> : (
            <ul className="divide-y divide-linha">
              {(atividade.data as { id: number; tabela: string; acao: string; autor: string; created_at: string }[]).map((a) => (
                <li key={a.id} className="px-5 py-2.5 text-sm">
                  <span className="font-medium">{a.autor}</span> <span className="text-tinta-suave">{ACAO[a.acao]} {(TABELAS[a.tabela] ?? a.tabela).toLowerCase()}</span>
                  <p className="text-xs text-tinta-fraca">{f.dataHora(a.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>

      <Cartao titulo="Evolução do núcleo · últimos 12 meses" className="mt-6">
        <div className="grid gap-6 p-5 md:grid-cols-3">
          <GraficoBarras titulo="Novas associadas por mês" unidade="associadas" dados={serie.map((x) => ({ rotulo: f.mesAno(x.mes), valor: Number(x.novas_associadas) }))} />
          <GraficoBarras titulo="Participações em eventos por mês" unidade="participações" dados={serie.map((x) => ({ rotulo: f.mesAno(x.mes), valor: Number(x.participacoes) }))} />
          <GraficoBarras titulo="Tarefas concluídas por mês" unidade="tarefas" dados={serie.map((x) => ({ rotulo: f.mesAno(x.mes), valor: Number(x.tarefas_concluidas) }))} />
        </div>
      </Cartao>
    </>
  );
}
