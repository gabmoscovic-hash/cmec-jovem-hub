import { FUSO } from "./regras";

const dataFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric" });
const dataHoraFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const horaFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });
const numFmt = new Intl.NumberFormat("pt-BR");
const moedaFmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Datas "AAAA-MM-DD" são datas de calendário (sem fuso); timestamps são convertidos para o fuso institucional. */
export function data(v: string | null | undefined): string {
  if (!v) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [a, m, d] = v.split("-");
    return `${d}/${m}/${a}`;
  }
  return dataFmt.format(new Date(v));
}
export const dataHora = (v: string | null | undefined) => (v ? dataHoraFmt.format(new Date(v)) : "—");
export const hora = (v: string | null | undefined) => (v ? horaFmt.format(new Date(v)) : "—");
export const numero = (v: number | string | null | undefined) => (v === null || v === undefined || v === "" ? "—" : numFmt.format(Number(v)));
export const moeda = (v: number | string | null | undefined) => (v === null || v === undefined || v === "" ? "—" : moedaFmt.format(Number(v)));

/** Converte "AAAA-MM-DDTHH:mm" (horário de Brasília, sem horário de verão desde 2019) para ISO com fuso. */
export function localParaISO(v: string): string {
  return `${v.length === 16 ? `${v}:00` : v}-03:00`;
}

/** Converte timestamp para o valor de um <input type="datetime-local"> no fuso institucional. */
export function isoParaLocal(v: string | null | undefined): string {
  if (!v) return "";
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(v));
  const p = Object.fromEntries(partes.map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function saudacao(agora: Date = new Date()): string {
  const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: FUSO, hour: "2-digit", hourCycle: "h23" }).format(agora));
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

export function dataPorExtenso(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(agora);
}

export function mesAno(iso: string): string {
  const [a, m] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(a, m - 1, 15)));
}
