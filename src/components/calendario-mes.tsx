import Link from "next/link";
import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import * as f from "@/lib/formato";
import { FUSO, somarDias } from "@/lib/regras";

export type ItemCalendario = { id: string; quando: string; titulo: string; href: string; tom: "rosa" | "azul" | "neutro" };

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const diaLocal = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const COR = { rosa: "bg-rosa-100 text-rosa-700 hover:bg-rosa-200", azul: "bg-azul-50 text-azul-700 ring-1 ring-inset ring-azul-700/20 hover:bg-azul-50/70", neutro: "bg-fundo text-tinta-suave" };

/** Intervalo (em ISO, horário de Brasília) que a grade de 6 semanas do mês cobre. */
export function gradeDoMes(mes: string) {
  const primeiro = `${mes}-01`;
  const inicio = somarDias(primeiro, -new Date(`${primeiro}T12:00:00Z`).getUTCDay());
  const dias = Array.from({ length: 42 }, (_, i) => somarDias(inicio, i));
  return { dias, de: `${dias[0]}T00:00:00-03:00`, ate: `${dias[41]}T23:59:59-03:00` };
}

export function CalendarioMes({ mes, hoje, itens, base }: { mes: string; hoje: string; itens: ItemCalendario[]; base: string }) {
  const { dias } = gradeDoMes(mes);
  const [a, m] = mes.split("-").map(Number);
  const anterior = `${m === 1 ? a - 1 : a}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`;
  const proximo = `${m === 12 ? a + 1 : a}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}`;
  const titulo = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(a, m - 1, 15)));
  const porDia = new Map<string, ItemCalendario[]>();
  for (const i of itens) { const d = diaLocal(i.quando); porDia.set(d, [...(porDia.get(d) ?? []), i]); }
  const sep = base.includes("?") ? "&" : "?";
  return (
    <>
      <div className="flex items-center justify-between border-b border-linha px-4 py-3">
        <Link href={`${base}${sep}mes=${anterior}`} className="rounded-lg p-1.5 hover:bg-rosa-50" aria-label="Mês anterior"><ChevronLeft className="size-5" /></Link>
        <h2 className="text-sm font-semibold capitalize">{titulo}</h2>
        <Link href={`${base}${sep}mes=${proximo}`} className="rounded-lg p-1.5 hover:bg-rosa-50" aria-label="Próximo mês"><ChevronRight className="size-5" /></Link>
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[700px] grid-cols-7">
          {DIAS.map((d) => <div key={d} className="border-b border-linha px-2 py-1.5 text-center text-xs font-medium text-tinta-fraca">{d}</div>)}
          {dias.map((d) => {
            const fora = d.slice(0, 7) !== mes;
            return (
              <div key={d} className={clsx("min-h-24 border-b border-r border-linha p-1.5", fora && "bg-fundo/60", d === hoje && "bg-rosa-50/60")}>
                <p className={clsx("mb-1 text-xs tabular-nums", d === hoje ? "font-semibold text-rosa-700" : fora ? "text-tinta-fraca" : "text-tinta-suave")}>{Number(d.slice(8))}</p>
                <ul className="space-y-1">{(porDia.get(d) ?? []).map((i) => (
                  <li key={i.id}><Link href={i.href} className={clsx("block truncate rounded px-1.5 py-0.5 text-[11px]", COR[i.tom])} title={`${f.hora(i.quando)} ${i.titulo}`}>{f.hora(i.quando)} {i.titulo}</Link></li>
                ))}</ul>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
