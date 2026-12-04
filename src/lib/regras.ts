/**
 * Regras de negócio puras (espelham as do banco e são testadas em tests/unit).
 */
export const FUSO = "America/Sao_Paulo";

/** Data de hoje (AAAA-MM-DD) no fuso institucional. */
export function hojeISO(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

export function somarDias(dataISO: string, dias: number): string {
  const d = new Date(`${dataISO}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function idade(nascimentoISO: string, hoje: string = hojeISO()): number {
  const [an, mn, dn] = nascimentoISO.split("-").map(Number);
  const [ah, mh, dh] = hoje.split("-").map(Number);
  let i = ah - an;
  if (mh < mn || (mh === mn && dh < dn)) i -= 1;
  return i;
}

export type FaixaEtaria = "Não informada" | "Abaixo de 15" | "15 a 18" | "19 a 24" | "25 ou mais";
export function faixaEtaria(nascimentoISO: string | null | undefined, hoje: string = hojeISO()): FaixaEtaria {
  if (!nascimentoISO) return "Não informada";
  const i = idade(nascimentoISO, hoje);
  if (i < 15) return "Abaixo de 15";
  if (i <= 18) return "15 a 18";
  if (i <= 24) return "19 a 24";
  return "25 ou mais";
}

export function eMenor(nascimentoISO: string | null | undefined, publicoMenor = false, hoje: string = hojeISO()): boolean {
  if (publicoMenor) return true;
  return nascimentoISO ? idade(nascimentoISO, hoje) < 18 : false;
}

export type TarefaStatus = "a_fazer" | "em_andamento" | "aguardando_terceiros" | "bloqueada" | "concluida" | "cancelada";
/** Atrasada: prazo vencido e não concluída/cancelada. */
export function tarefaAtrasada(status: TarefaStatus, prazo: string | null | undefined, hoje: string = hojeISO()): boolean {
  return Boolean(prazo) && (prazo as string) < hoje && status !== "concluida" && status !== "cancelada";
}

/**
 * Progresso calculado do projeto: concluídas / aplicáveis (canceladas não contam).
 * Nunca 100% enquanto houver entrega obrigatória pendente.
 */
export function progressoProjeto(tarefas: { status: TarefaStatus }[], entregasObrigatoriasPendentes: number): number | null {
  const aplicaveis = tarefas.filter((t) => t.status !== "cancelada");
  if (aplicaveis.length === 0) return null;
  const concluidas = aplicaveis.filter((t) => t.status === "concluida").length;
  if (concluidas === aplicaveis.length && entregasObrigatoriasPendentes > 0) return 99;
  return Math.floor((100 * concluidas) / aplicaveis.length);
}

export type SituacaoOportunidade = "rascunho" | "aberta" | "encerrada" | "cancelada" | "prazo_encerrado";
export function situacaoOportunidade(status: Exclude<SituacaoOportunidade, "prazo_encerrado">, prazo: string | null, hoje: string = hojeISO()): SituacaoOportunidade {
  if (status === "aberta" && prazo && prazo < hoje) return "prazo_encerrado";
  return status;
}

/** Participações (presenças) x pessoas únicas. */
export function contarParticipacao(registros: { associadaId: string; presente: boolean }[]) {
  const presentes = registros.filter((r) => r.presente);
  return { participacoes: presentes.length, participantesUnicas: new Set(presentes.map((r) => r.associadaId)).size };
}

export type EtapaParceria = "identificado" | "primeiro_contato" | "em_conversa" | "proposta" | "negociacao" | "confirmada" | "manutencao" | "encerrado";
export function parceriaConfirmada(etapa: EtapaParceria, evidencia: string | null | undefined): boolean {
  return (etapa === "confirmada" || etapa === "manutencao") && Boolean(evidencia?.trim());
}

/** Período padrão de análise: mês corrente. */
export function periodoPadrao(hoje: string = hojeISO()): { inicio: string; fim: string } {
  return { inicio: `${hoje.slice(0, 8)}01`, fim: hoje };
}

export function periodoValido(inicio?: string, fim?: string): { inicio: string; fim: string } {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  const padrao = periodoPadrao();
  const i = inicio && re.test(inicio) ? inicio : padrao.inicio;
  const f = fim && re.test(fim) ? fim : padrao.fim;
  return i <= f ? { inicio: i, fim: f } : { inicio: f, fim: i };
}

/** Instante atual (ms). Componentes de servidor rodam uma vez por requisição. */
export const agoraMs = () => Date.now();
