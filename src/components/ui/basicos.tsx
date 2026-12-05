import Link from "next/link";
import clsx from "clsx";
import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { TOM, type Tom } from "@/lib/rotulos";

type Variante = "primario" | "secundario" | "fantasma" | "perigo";
const estiloBotao: Record<Variante, string> = {
  primario: "bg-rosa-600 text-white hover:bg-rosa-700 shadow-sm",
  secundario: "border border-linha-forte bg-superficie text-tinta hover:bg-rosa-50",
  fantasma: "text-tinta-suave hover:bg-rosa-50 hover:text-tinta",
  perigo: "border border-vermelho-700/30 bg-superficie text-vermelho-700 hover:bg-vermelho-50",
};
export const classeBotao = (v: Variante = "primario", pequeno = false) =>
  clsx("inline-flex items-center justify-center gap-2 rounded-lg font-medium transition disabled:cursor-not-allowed disabled:opacity-60",
    pequeno ? "px-2.5 py-1.5 text-[13px]" : "px-3.5 py-2 text-sm", estiloBotao[v]);

export function Botao({ variante = "primario", pequeno, className, ...p }: ComponentProps<"button"> & { variante?: Variante; pequeno?: boolean }) {
  return <button {...p} className={clsx(classeBotao(variante, pequeno), className)} />;
}

export function LinkBotao({ variante = "primario", pequeno, className, icone: Icone, children, ...p }:
  ComponentProps<typeof Link> & { variante?: Variante; pequeno?: boolean; icone?: LucideIcon }) {
  return (
    <Link {...p} className={clsx(classeBotao(variante, pequeno), className)}>
      {Icone && <Icone className="size-4" aria-hidden />}
      {children}
    </Link>
  );
}

export function Cartao({ className, children, titulo, acao, ...p }: ComponentProps<"section"> & { titulo?: ReactNode; acao?: ReactNode }) {
  return (
    <section {...p} className={clsx("rounded-xl border border-linha bg-superficie", className)}>
      {(titulo || acao) && (
        <header className="flex items-center justify-between gap-3 border-b border-linha px-5 py-3.5">
          {titulo && <h2 className="text-[15px] font-semibold text-tinta">{titulo}</h2>}
          {acao}
        </header>
      )}
      {children}
    </section>
  );
}

const estiloTom: Record<Tom, string> = {
  neutro: "bg-fundo text-tinta-suave ring-linha-forte",
  rosa: "bg-rosa-50 text-rosa-700 ring-rosa-200",
  verde: "bg-verde-50 text-verde-700 ring-verde-700/20",
  ambar: "bg-ambar-50 text-ambar-700 ring-ambar-700/20",
  vermelho: "bg-vermelho-50 text-vermelho-700 ring-vermelho-700/20",
  azul: "bg-azul-50 text-azul-700 ring-azul-700/20",
  roxo: "bg-roxo-50 text-roxo-700 ring-roxo-700/20",
};
export function Selo({ children, tom, valor }: { children: ReactNode; tom?: Tom; valor?: string | null }) {
  const t = tom ?? (valor ? TOM[valor] : undefined) ?? "neutro";
  return <span className={clsx("inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", estiloTom[t])}>{children}</span>;
}

export function CabecalhoPagina({ titulo, descricao, acoes, trilha }: { titulo: string; descricao?: ReactNode; acoes?: ReactNode; trilha?: { rotulo: string; href: string }[] }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {trilha && (
          <nav aria-label="Navegação estrutural" className="mb-1.5 flex flex-wrap items-center gap-1 text-[13px] text-tinta-fraca">
            {trilha.map((t) => (
              <span key={t.href} className="flex items-center gap-1">
                <Link href={t.href} className="hover:text-rosa-700">{t.rotulo}</Link>
                <span aria-hidden>/</span>
              </span>
            ))}
          </nav>
        )}
        <h1 className="text-2xl font-semibold tracking-tight text-tinta">{titulo}</h1>
        {descricao && <p className="mt-1 max-w-2xl text-sm text-tinta-suave">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </div>
  );
}

export function Vazio({ icone: Icone, titulo, children, acao }: { icone?: LucideIcon; titulo: string; children?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {Icone && <div className="mb-3 rounded-full bg-rosa-50 p-3 text-rosa-600"><Icone className="size-5" aria-hidden /></div>}
      <p className="font-medium text-tinta">{titulo}</p>
      {children && <p className="mt-1 max-w-md text-sm text-tinta-suave">{children}</p>}
      {acao && <div className="mt-4">{acao}</div>}
    </div>
  );
}

export function Metrica({ rotulo, valor, detalhe, href, icone: Icone, alerta }:
  { rotulo: string; valor: number | string; detalhe?: string; href?: string; icone?: LucideIcon; alerta?: boolean }) {
  const corpo = (
    <>
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-tinta-suave">{rotulo}</span>
        {Icone && <Icone className={clsx("size-4", alerta ? "text-vermelho-700" : "text-rosa-500")} aria-hidden />}
      </div>
      <div className={clsx("mt-2 text-[28px] font-semibold leading-none tracking-tight tabular-nums", alerta ? "text-vermelho-700" : "text-tinta")}>{valor}</div>
      {detalhe && <p className="mt-2 text-xs text-tinta-fraca">{detalhe}</p>}
    </>
  );
  const cls = "block rounded-xl border border-linha bg-superficie p-4 transition";
  return href ? <Link href={href} className={clsx(cls, "hover:border-rosa-300 hover:shadow-sm")}>{corpo}</Link> : <div className={cls}>{corpo}</div>;
}

export function Definicoes({ itens }: { itens: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 p-5 sm:grid-cols-2">
      {itens.map(([k, val]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs font-medium text-tinta-fraca">{k}</dt>
          <dd className="mt-0.5 whitespace-pre-line break-words text-sm text-tinta">{val ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Aviso({ tom = "rosa", children }: { tom?: "rosa" | "ambar" | "vermelho" | "verde"; children: ReactNode }) {
  const c = { rosa: "border-rosa-200 bg-rosa-50 text-rosa-700", ambar: "border-ambar-700/20 bg-ambar-50 text-ambar-700", vermelho: "border-vermelho-700/20 bg-vermelho-50 text-vermelho-700", verde: "border-verde-700/20 bg-verde-50 text-verde-700" }[tom];
  return <div role="status" className={clsx("rounded-lg border px-4 py-3 text-sm", c)}>{children}</div>;
}

export function Barra({ valor, rotulo }: { valor: number | null; rotulo?: string }) {
  if (valor === null) return <span className="text-xs text-tinta-fraca">Sem tarefas</span>;
  return (
    <div className="flex items-center gap-2" title={rotulo}>
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-rosa-100" role="progressbar" aria-valuenow={valor} aria-valuemin={0} aria-valuemax={100} aria-label={rotulo ?? "Progresso"}>
        <div className="h-full rounded-full bg-rosa-500" style={{ width: `${valor}%` }} />
      </div>
      <span className="text-xs tabular-nums text-tinta-suave">{valor}%</span>
    </div>
  );
}
