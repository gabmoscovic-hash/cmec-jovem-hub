import Link from "next/link";
import { Search } from "lucide-react";
import type { Opcao } from "@/lib/rotulos";
import { classeBotao } from "./basicos";

export type Params = Record<string, string | string[] | undefined>;
export const param = (p: Params, k: string): string | undefined => {
  const v = p[k];
  return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
};

export const POR_PAGINA = 20;
export function paginaAtual(p: Params): { pagina: number; de: number; ate: number } {
  const pagina = Math.max(1, Number(param(p, "pagina")) || 1);
  return { pagina, de: (pagina - 1) * POR_PAGINA, ate: pagina * POR_PAGINA - 1 };
}

function urlCom(base: string, p: Params, mudancas: Record<string, string | undefined>) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) { const x = Array.isArray(v) ? v[0] : v; if (x) s.set(k, x); }
  for (const [k, v] of Object.entries(mudancas)) { if (v) s.set(k, v); else s.delete(k); }
  const q = s.toString();
  return q ? `${base}?${q}` : base;
}

export function Paginacao({ base, params, total }: { base: string; params: Params; total: number }) {
  const { pagina } = paginaAtual(params);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  return (
    <nav aria-label="Paginação" className="flex flex-wrap items-center justify-between gap-3 border-t border-linha px-4 py-3 text-sm text-tinta-suave">
      <span>{total === 0 ? "Nenhum resultado" : `${total} resultado${total === 1 ? "" : "s"} · página ${pagina} de ${paginas}`}</span>
      <div className="flex gap-2">
        {pagina > 1 ? <Link className={classeBotao("secundario", true)} href={urlCom(base, params, { pagina: String(pagina - 1) })}>Anterior</Link>
          : <span className={classeBotao("secundario", true) + " opacity-50"} aria-disabled>Anterior</span>}
        {pagina < paginas ? <Link className={classeBotao("secundario", true)} href={urlCom(base, params, { pagina: String(pagina + 1) })}>Próxima</Link>
          : <span className={classeBotao("secundario", true) + " opacity-50"} aria-disabled>Próxima</span>}
      </div>
    </nav>
  );
}

export type FiltroDef =
  | { nome: string; rotulo: string; tipo: "busca"; placeholder?: string }
  | { nome: string; rotulo: string; tipo: "select"; opcoes: Opcao[] }
  | { nome: string; rotulo: string; tipo: "data" }
  | { nome: string; rotulo: string; tipo: "texto" };

/** Filtros via URL (GET): funcionam sem JavaScript e são preservados ao navegar. */
export function Filtros({ base, params, filtros, extras }: { base: string; params: Params; filtros: FiltroDef[]; extras?: Record<string, string> }) {
  const ativos = filtros.some((f) => param(params, f.nome));
  return (
    <form action={base} method="get" className="flex flex-wrap items-end gap-3 border-b border-linha p-4" role="search">
      {Object.entries(extras ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {filtros.map((f) => (
        <div key={f.nome} className={f.tipo === "busca" ? "min-w-[200px] flex-1" : "min-w-[150px]"}>
          <label htmlFor={`f-${f.nome}`} className="mb-1 block text-xs font-medium text-tinta-fraca">{f.rotulo}</label>
          {f.tipo === "select" ? (
            <select id={`f-${f.nome}`} name={f.nome} defaultValue={param(params, f.nome) ?? ""} className="campo py-1.5 text-sm">
              <option value="">Todos</option>
              {f.opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
            </select>
          ) : f.tipo === "busca" ? (
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-tinta-fraca" aria-hidden />
              <input id={`f-${f.nome}`} name={f.nome} type="search" defaultValue={param(params, f.nome) ?? ""} placeholder={f.placeholder} className="campo py-1.5 pl-8 text-sm" />
            </div>
          ) : (
            <input id={`f-${f.nome}`} name={f.nome} type={f.tipo === "data" ? "date" : "text"} defaultValue={param(params, f.nome) ?? ""} className="campo py-1.5 text-sm" />
          )}
        </div>
      ))}
      <div className="flex gap-2">
        <button type="submit" className={classeBotao("secundario", true)}>Filtrar</button>
        {ativos && <Link href={extras ? urlCom(base, {}, extras) : base} className={classeBotao("fantasma", true)}>Limpar</Link>}
      </div>
    </form>
  );
}

/** Remove caracteres especiais de padrões ILIKE/PostgREST. */
export const termoSeguro = (t: string) => t.replace(/[%_,()*\\]/g, " ").trim().slice(0, 80);
