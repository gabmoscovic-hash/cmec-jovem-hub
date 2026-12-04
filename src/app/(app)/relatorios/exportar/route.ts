import { obterSessao } from "@/lib/auth";
import { carregarRelatorio } from "@/lib/consultas/relatorios";
import { gerarCSV, respostaCSV } from "@/lib/csv";
import { hojeISO, periodoValido } from "@/lib/regras";
import { PARCERIA_ETAPA, PROJETO_STATUS, TAREFA_STATUS } from "@/lib/rotulos";

/** Indicadores consolidados (somente agregados, sem dados pessoais). */
export async function GET(request: Request) {
  const s = await obterSessao();
  if (!s || s.papel === "sem_acesso") return new Response("Sem permissão.", { status: 403 });
  const u = new URL(request.url).searchParams;
  const { inicio, fim } = periodoValido(u.get("inicio") ?? undefined, u.get("fim") ?? undefined);
  const r = await carregarRelatorio(inicio, fim);
  if (r.erro) return new Response("Não foi possível gerar a exportação.", { status: 500 });
  const l: (string | number)[][] = [];
  const add = (grupo: string, ind: string, v: number | undefined, ref: string) => l.push([grupo, ind, Number(v ?? 0), ref]);
  const per = `${inicio} a ${fim}`;
  add("Alcance", "Associadas cadastradas (não arquivadas)", r.painel.associadas_cadastradas, "situação atual");
  add("Alcance", "Associadas ativas", r.painel.associadas_ativas, "situação atual");
  add("Alcance", "Novas associadas", r.painel.novas_no_periodo, per);
  add("Participação", "Participações em eventos", r.painel.participacoes, per);
  add("Participação", "Participantes únicas", r.painel.participantes_unicas, per);
  for (const [k, v] of Object.entries(PROJETO_STATUS)) add("Projetos", `Projetos — ${v}`, r.oper.projetos_por_status?.[k], "situação atual");
  add("Projetos", "Projetos concluídos", r.oper.projetos_concluidos_periodo, per);
  add("Projetos", "Entregas concluídas", r.oper.entregas_concluidas_periodo, per);
  for (const [k, v] of Object.entries(TAREFA_STATUS)) add("Tarefas", `Tarefas — ${v}`, r.oper.tarefas_por_status?.[k], "situação atual");
  add("Tarefas", "Tarefas atrasadas", r.oper.tarefas_atrasadas, "situação atual");
  add("Eventos", "Eventos realizados", r.oper.eventos_realizados_periodo, per);
  for (const [k, v] of Object.entries(PARCERIA_ETAPA)) add("Parcerias", `Parcerias — ${v}`, r.oper.parcerias_por_etapa?.[k], "situação atual");
  add("Oportunidades", "Oportunidades vigentes", r.oper.oportunidades_vigentes, "situação atual");
  add("Comunicação", "Conteúdos publicados", r.oper.conteudos_publicados_periodo, per);
  add("Trilhas", "Inscrições em trilhas", r.oper.inscricoes_trilhas, "total");
  add("Trilhas", "Conclusões de trilhas", r.oper.conclusoes_trilhas, "total");
  add("Jornada", "Ingressaram", r.jornada.ingressaram, per);
  add("Jornada", "Avançaram de etapa (pessoas)", r.jornada.avancaram, per);
  for (const e of r.jornada.por_etapa ?? []) add("Jornada", `Na etapa ${e.ordem}. ${e.nome}`, e.total, "situação atual");
  for (const d of r.dist) add(`Distribuição — ${d.dimensao}`, d.categoria, d.total, "situação atual");
  for (const m of r.series) {
    add("Série mensal", `${m.mes.slice(0, 7)} — novas associadas`, m.novas_associadas, "mês");
    add("Série mensal", `${m.mes.slice(0, 7)} — participações`, m.participacoes, "mês");
    add("Série mensal", `${m.mes.slice(0, 7)} — participantes únicas`, m.participantes_unicas, "mês");
  }
  const csv = gerarCSV(["Grupo", "Indicador", "Valor", "Referência"], [[`CMEC Jovem Hub — indicadores gerados em ${hojeISO()}`, `Período: ${per}`, "", ""], ...l]);
  return respostaCSV(`indicadores-${inicio}-a-${fim}.csv`, csv);
}
