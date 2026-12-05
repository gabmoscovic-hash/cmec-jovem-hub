"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import clsx from "clsx";
import {
  CalendarDays, ChartColumn, FileText, FolderKanban, GraduationCap, Handshake, LayoutDashboard, ListChecks,
  Megaphone, Menu, NotebookPen, Route, Settings, Sparkles, UserCog, Users, X, Database, MessageCircle, MapPin, AtSign, KeyRound, Bird, type LucideIcon,
} from "lucide-react";
import type { GrupoNav } from "./navegacao";
import { AREA_DA_ABA, LEGENDA_AREAS, PONTO_AREA } from "@/lib/cores-area";

const ICONES: Record<string, LucideIcon> = {
  CalendarDays, ChartColumn, FileText, FolderKanban, GraduationCap, Handshake, LayoutDashboard, ListChecks,
  Megaphone, NotebookPen, Route, Settings, Sparkles, UserCog, Users, Database, MessageCircle, MapPin, AtSign, KeyRound, Bird,
};

function Marca() {
  return (
    <Link href="/" className="flex items-center gap-2.5 px-2">
      <span className="grid size-8 place-items-center rounded-lg bg-rosa-600 text-[13px] font-bold tracking-tight text-white" aria-hidden>CJ</span>
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold text-tinta">CMEC Jovem Hub</span>
        <span className="block text-[11px] text-tinta-fraca">Núcleo Estadual · SP</span>
      </span>
    </Link>
  );
}

function Lista({ grupos, ativo }: { grupos: GrupoNav[]; ativo: (h: string) => boolean }) {
  return (
    <nav aria-label="Navegação principal" className="space-y-5">
      {grupos.filter((g) => g.itens.length).map((g) => (
        <div key={g.titulo || "inicio"}>
          {g.titulo && <p className="mb-1 px-3 text-[11px] font-medium uppercase tracking-wider text-tinta-fraca">{g.titulo}</p>}
          <ul className="space-y-0.5">
            {g.itens.map((i) => {
              const Icone = ICONES[i.icone];
              const sel = ativo(i.href);
              return (
                <li key={i.href}>
                  <Link href={i.href} aria-current={sel ? "page" : undefined}
                    className={clsx("flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition",
                      sel ? "bg-rosa-50 font-medium text-rosa-700" : "text-tinta-suave hover:bg-fundo hover:text-tinta")}>
                    <Icone className={clsx("size-[18px]", sel ? "text-rosa-600" : "text-tinta-fraca")} aria-hidden />
                    <span className="flex-1">{i.rotulo}</span>
                    {AREA_DA_ABA[i.href] && <span className={clsx("size-2 rounded-full", PONTO_AREA[AREA_DA_ABA[i.href]])} aria-hidden />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <div className="mx-3 border-t border-linha pt-3">
        <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-tinta-fraca">Áreas</p>
        <ul className="space-y-1 text-xs text-tinta-suave">
          {LEGENDA_AREAS.map((l) => (
            <li key={l.area} className="flex items-center gap-2">
              <span className={clsx("size-2 rounded-full", PONTO_AREA[l.area])} aria-hidden />
              {l.rotulo} · {l.pessoa}
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

export function BarraLateral({ grupos }: { grupos: GrupoNav[] }) {
  const caminho = usePathname();
  const [aberta, setAberta] = useState(false);
  const ativo = (h: string) => (h === "/" ? caminho === "/" : caminho === h || caminho.startsWith(`${h}/`));

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fecha o menu móvel ao navegar
  useEffect(() => setAberta(false), [caminho]);
  useEffect(() => {
    if (!aberta) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberta(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberta]);

  return (
    <>
      <aside className="nao-imprimir fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-linha bg-superficie px-3 py-5 lg:flex">
        <Marca />
        <div className="mt-6 flex-1 overflow-y-auto"><Lista grupos={grupos} ativo={ativo} /></div>
      </aside>

      <button type="button" onClick={() => setAberta(true)} aria-label="Abrir menu" aria-expanded={aberta}
        className="nao-imprimir fixed left-3 top-3 z-30 rounded-lg border border-linha bg-superficie p-2 text-tinta lg:hidden">
        <Menu className="size-5" aria-hidden />
      </button>
      {aberta && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-tinta/30" onClick={() => setAberta(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-superficie px-3 py-5 shadow-xl">
            <div className="flex items-center justify-between">
              <Marca />
              <button type="button" onClick={() => setAberta(false)} aria-label="Fechar menu" className="rounded-lg p-1.5 text-tinta-suave hover:bg-fundo">
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <div className="mt-6 flex-1 overflow-y-auto"><Lista grupos={grupos} ativo={ativo} /></div>
          </div>
        </div>
      )}
    </>
  );
}
