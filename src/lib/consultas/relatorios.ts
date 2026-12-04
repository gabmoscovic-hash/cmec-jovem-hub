import "server-only";
import { criarClienteServidor } from "@/lib/supabase/server";

export type Painel = Record<string, number>;
export type Operacionais = {
  projetos_por_status: Record<string, number>; projetos_concluidos_periodo: number; entregas_concluidas_periodo: number;
  tarefas_por_status: Record<string, number>; tarefas_atrasadas: number; eventos_realizados_periodo: number; eventos_proximos: number;
  parcerias_por_etapa: Record<string, number>; parcerias_em_negociacao: number; parcerias_confirmadas: number;
  oportunidades_vigentes: number; oportunidades_cadastradas_periodo: number; conteudos_publicados_periodo: number;
  inscricoes_trilhas: number; conclusoes_trilhas: number;
  participacao_por_projeto: { nome: string; participantes_vinculadas: number; presentes_unicas_periodo: number }[];
};
export type Jornada = {
  por_etapa: { id: string; nome: string; ordem: number; total: number; dias_medios_na_etapa: number | null; sem_acompanhamento_recente: number }[];
  sem_etapa: number; ingressaram: number; avancaram: number; movimentacoes: number; em_capacitacoes: number; concluiram_capacitacoes: number; com_responsabilidades: number;
};
export type Serie = { mes: string; novas_associadas: number; participacoes: number; participantes_unicas: number; tarefas_concluidas: number; eventos_realizados: number };
export type Distribuicao = { dimensao: string; categoria: string; total: number };

/** Todas as consultas consolidadas de um período — mesma fonte para tela, CSV e relatório executivo. */
export async function carregarRelatorio(inicio: string, fim: string) {
  const s = await criarClienteServidor();
  const [painel, oper, jornada, series, dist, eventos] = await Promise.all([
    s.rpc("indicadores_painel", { p_inicio: inicio, p_fim: fim }),
    s.rpc("indicadores_operacionais", { p_inicio: inicio, p_fim: fim }),
    s.rpc("indicadores_jornada", { p_inicio: inicio, p_fim: fim, p_dias_sem_acompanhamento: 30 }),
    s.rpc("series_mensais", { p_meses: 12 }),
    s.rpc("distribuicoes_associadas"),
    s.from("v_eventos").select("id, nome, inicio, status, inscritas, presentes, participantes_externos")
      .gte("inicio", `${inicio}T00:00:00-03:00`).lte("inicio", `${fim}T23:59:59-03:00`).neq("status", "cancelado").order("inicio"),
  ]);
  const erro = painel.error ?? oper.error ?? jornada.error ?? series.error ?? dist.error ?? eventos.error;
  return {
    erro: Boolean(erro),
    painel: (painel.data ?? {}) as Painel,
    oper: (oper.data ?? {}) as Operacionais,
    jornada: (jornada.data ?? {}) as Jornada,
    series: ((series.data ?? []) as Serie[]).map((x) => ({ ...x, novas_associadas: Number(x.novas_associadas), participacoes: Number(x.participacoes), participantes_unicas: Number(x.participantes_unicas), tarefas_concluidas: Number(x.tarefas_concluidas), eventos_realizados: Number(x.eventos_realizados) })),
    dist: ((dist.data ?? []) as Distribuicao[]).map((d) => ({ ...d, total: Number(d.total) })),
    eventos: eventos.data ?? [],
  };
}

export const DEFINICOES: [string, string][] = [
  ["Associadas ativas", "Cadastros não arquivados cujo status está configurado como “conta como ativa”."],
  ["Associadas cadastradas", "Todos os cadastros não arquivados, em qualquer status."],
  ["Novas no período", "Cadastros com data de entrada no período (ou data de cadastro, quando a entrada não foi informada)."],
  ["Participações", "Presenças registradas em eventos iniciados no período. Uma pessoa em dois eventos = 2 participações."],
  ["Participantes únicas", "Associadas distintas com ao menos uma presença no período. Cada pessoa conta uma vez."],
  ["Tarefas atrasadas", "Prazo anterior a hoje e status diferente de concluída/cancelada."],
  ["Parcerias confirmadas", "Etapa “confirmada” ou “em manutenção”, sempre com registro comprobatório."],
  ["Oportunidades vigentes", "Status “aberta” e prazo não vencido (ou sem prazo)."],
  ["Avançaram na jornada", "Pessoas distintas que mudaram para uma etapa de ordem maior no período."],
  ["Conclusão de trilha", "Inscrição concluída com todos os módulos concluídos. Inscrição e presença não equivalem a conclusão."],
];
