import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { podeEditarEventos } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import * as f from "@/lib/formato";
import { FUSO, hojeISO, somarDias } from "@/lib/regras";
import { EVENTO_CATEGORIA, EVENTO_FORMATO, EVENTO_STATUS, opcoes, rotulo } from "@/lib/rotulos";
import { CabecalhoPagina, Cartao, LinkBotao, Selo, Vazio } from "@/components/ui/basicos";
import { Filtros, param, termoSeguro, type Params } from "@/components/ui/listas";

export const metadata: Metadata = { title: "Eventos" };

const diaLocal = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export default async function Eventos({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao();
  const sp = await searchParams;
  const visao = (["lista", "mes", "semana"] as const).find((v) => v === param(sp, "visao")) ?? "lista";
  const hoje = hojeISO();
  const s = await criarClienteServidor();

  let q = s.from("v_eventos").select("id, nome, inicio, fim, local, formato, categoria, status, responsavel_nome, projeto_nome, inscritas, presentes, capacidade");
  if (param(sp, "q")) q = q.ilike("nome", `%${termoSeguro(param(sp, "q")!)}%`);
  if (param(sp, "categoria")) q = q.eq("categoria", param(sp, "categoria")!);
  if (param(sp, "status")) q = q.eq("status", param(sp, "status")!);

  let titulo = ""; let anterior = ""; let proximo = ""; let dias: string[] = [];
  if (visao === "mes") {
    const mes = /^\d{4}-\d{2}$/.test(param(sp, "mes") ?? "") ? param(sp, "mes")! : hoje.slice(0, 7);
    const primeiro = `${mes}-01`;
    const dSemana = new Date(`${primeiro}T12:00:00Z`).getUTCDay();
    const inicioGrade = somarDias(primeiro, -dSemana);
    dias = Array.from({ length: 42 }, (_, i) => somarDias(inicioGrade, i));
    const [a, m] = mes.split("-").map(Number);
    anterior = `${m === 1 ? a - 1 : a}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`;
    proximo = `${m === 12 ? a + 1 : a}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}`;
    titulo = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(a, m - 1, 15)));
    q = q.gte("inicio", `${dias[0]}T00:00:00-03:00`).lte("inicio", `${dias[41]}T23:59:59-03:00`);
  } else if (visao === "semana") {
    const ref = /^\d{4}-\d{2}-\d{2}$/.test(param(sp, "semana") ?? "") ? param(sp, "semana")! : hoje;
    const ini = somarDias(ref, -new Date(`${ref}T12:00:00Z`).getUTCDay());
    dias = Array.from({ length: 7 }, (_, i) => somarDias(ini, i));
    anterior = somarDias(ini, -7); proximo = somarDias(ini, 7);
    titulo = `Semana de ${f.data(dias[0])} a ${f.data(dias[6])}`;
    q = q.gte("inicio", `${dias[0]}T00:00:00-03:00`).lte("inicio", `${dias[6]}T23:59:59-03:00`);
  } else if (param(sp, "periodo") === "passados") {
    q = q.lt("inicio", new Date().toISOString());
  } else {
    q = q.gte("inicio", `${hoje}T00:00:00-03:00`);
  }
  const semData = visao === "lista" && !param(sp, "periodo")
    ? (await s.from("v_eventos").select("id, nome, descricao, categoria, status, responsavel_nome").is("inicio", null).neq("status", "cancelado").order("nome")).data ?? []
    : [];
  const { data, error } = await q.order("inicio", { ascending: visao !== "lista" || param(sp, "periodo") !== "passados" }).limit(300);
  const eventos = data ?? [];
  const porDia = new Map<string, typeof eventos>();
  for (const e of eventos) { const d = diaLocal(e.inicio); porDia.set(d, [...(porDia.get(d) ?? []), e]); }
  const abas = [{ v: "lista", r: "Próximos" }, { v: "passados", r: "Realizados e passados" }, { v: "mes", r: "Calendário mensal" }, { v: "semana", r: "Semana" }];
  const ativa = visao === "lista" ? (param(sp, "periodo") === "passados" ? "passados" : "lista") : visao;

  return (
    <>
      <CabecalhoPagina titulo="Eventos" descricao="Reuniões, encontros, capacitações, visitas e palestras. Inscrição, presença e participantes únicas são registradas separadamente."
        acoes={podeEditarEventos(sessao) && <LinkBotao href="/eventos/novo" icone={Plus}>Registrar evento</LinkBotao>} />
      <nav className="mb-3 flex w-fit flex-wrap items-center gap-1 rounded-lg bg-superficie p-1 ring-1 ring-linha" aria-label="Visualização">
        {abas.map((a) => (
          <Link key={a.v} href={a.v === "lista" ? "/eventos" : a.v === "passados" ? "/eventos?periodo=passados" : `/eventos?visao=${a.v}`} aria-current={ativa === a.v ? "page" : undefined}
            className={clsx("rounded-md px-3 py-1.5 text-sm", ativa === a.v ? "bg-rosa-50 font-medium text-rosa-700" : "text-tinta-suave")}>{a.r}</Link>
        ))}
      </nav>
      <Cartao>
        {visao === "lista" ? (
          <Filtros base="/eventos" params={sp} extras={param(sp, "periodo") ? { periodo: "passados" } : undefined} filtros={[
            { nome: "q", rotulo: "Buscar", tipo: "busca", placeholder: "Nome do evento" },
            { nome: "categoria", rotulo: "Categoria", tipo: "select", opcoes: opcoes.eventoCategoria },
            { nome: "status", rotulo: "Status", tipo: "select", opcoes: opcoes.eventoStatus },
          ]} />
        ) : (
          <div className="flex items-center justify-between border-b border-linha px-4 py-3">
            <Link href={`/eventos?visao=${visao}&${visao === "mes" ? "mes" : "semana"}=${anterior}`} className="rounded-lg p-1.5 hover:bg-rosa-50" aria-label="Anterior"><ChevronLeft className="size-5" /></Link>
            <h2 className="text-sm font-semibold capitalize">{titulo}</h2>
            <Link href={`/eventos?visao=${visao}&${visao === "mes" ? "mes" : "semana"}=${proximo}`} className="rounded-lg p-1.5 hover:bg-rosa-50" aria-label="Próximo"><ChevronRight className="size-5" /></Link>
          </div>
        )}
        {error && <p className="p-5 text-sm text-vermelho-700">Não foi possível carregar os eventos.</p>}

        {semData.length > 0 && (
          <div className="border-b border-linha bg-fundo/50 px-5 py-4">
            <h2 className="mb-2 text-[13px] font-semibold text-tinta-suave">Em prospecção · ainda sem data</h2>
            <ul className="space-y-2">{semData.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0"><Link href={`/eventos/${e.id}`} className="font-medium hover:text-rosa-700">{e.nome}</Link>
                  {e.descricao && <p className="line-clamp-1 text-xs text-tinta-fraca">{e.descricao}</p>}</div>
                <Selo valor={e.status}>{rotulo(EVENTO_STATUS, e.status)}</Selo>
              </li>
            ))}</ul>
          </div>
        )}
        {visao === "lista" && !error && (!eventos.length ? (
          <Vazio icone={CalendarDays} titulo={param(sp, "periodo") ? "Nenhum evento passado registrado" : "Nenhum evento futuro registrado"} />
        ) : (
          <ul className="divide-y divide-linha">{eventos.map((e) => (
            <li key={e.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center">
              <div className="w-24 shrink-0">
                <p className="text-sm font-semibold tabular-nums">{f.data(e.inicio)}</p>
                <p className="text-xs text-tinta-fraca">{f.hora(e.inicio)}{e.fim && ` – ${f.hora(e.fim)}`}</p>
              </div>
              <div className="min-w-0 flex-1">
                <Link href={`/eventos/${e.id}`} className="font-medium hover:text-rosa-700">{e.nome}</Link>
                <p className="text-xs text-tinta-fraca">{rotulo(EVENTO_CATEGORIA, e.categoria)} · {rotulo(EVENTO_FORMATO, e.formato)}{e.local && ` · ${e.local}`}{e.projeto_nome && ` · ${e.projeto_nome}`} · {e.responsavel_nome ?? "sem responsável"}</p>
              </div>
              <div className="flex items-center gap-3 text-xs text-tinta-suave">
                <span>{e.inscritas} inscritas{e.capacidade ? ` / ${e.capacidade}` : ""}</span>
                {e.status === "realizado" && <span>{e.presentes} presentes</span>}
                <Selo valor={e.status}>{rotulo(EVENTO_STATUS, e.status)}</Selo>
              </div>
            </li>
          ))}</ul>
        ))}

        {visao !== "lista" && !error && (
          <div className="overflow-x-auto">
            <div className={clsx("grid min-w-[700px] grid-cols-7", visao === "semana" && "min-h-[320px]")}>
              {DIAS.map((d) => <div key={d} className="border-b border-linha px-2 py-1.5 text-center text-xs font-medium text-tinta-fraca">{d}</div>)}
              {dias.map((d) => {
                const fora = visao === "mes" && d.slice(0, 7) !== (param(sp, "mes") ?? hoje.slice(0, 7));
                return (
                  <div key={d} className={clsx("min-h-24 border-b border-r border-linha p-1.5", fora && "bg-fundo/60", d === hoje && "bg-rosa-50/60")}>
                    <p className={clsx("mb-1 text-xs tabular-nums", d === hoje ? "font-semibold text-rosa-700" : fora ? "text-tinta-fraca" : "text-tinta-suave")}>{visao === "semana" ? f.data(d) : Number(d.slice(8))}</p>
                    <ul className="space-y-1">{(porDia.get(d) ?? []).map((e) => (
                      <li key={e.id}><Link href={`/eventos/${e.id}`} className={clsx("block truncate rounded px-1.5 py-0.5 text-[11px]", e.status === "cancelado" ? "bg-fundo text-tinta-fraca line-through" : "bg-rosa-100 text-rosa-700 hover:bg-rosa-200")}
                        title={`${f.hora(e.inicio)} ${e.nome}`}>{f.hora(e.inicio)} {e.nome}</Link></li>
                    ))}</ul>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Cartao>
      {podeEditarEventos(sessao) && <div className="mt-6"><LinkBotao href="/eventos/novo" icone={Plus} variante="secundario">+ Registrar evento</LinkBotao></div>}
    </>
  );
}
