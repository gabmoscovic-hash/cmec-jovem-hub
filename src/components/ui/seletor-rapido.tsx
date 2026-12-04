"use client";

import { useActionState } from "react";
import { LoaderCircle } from "lucide-react";
import { ESTADO_INICIAL, type AcaoForm } from "@/lib/estado-form";
import type { Opcao } from "@/lib/rotulos";

/** Troca rápida de um valor (etapa, status, presença) com um único select. */
export function SeletorRapido({ acao, nome, opcoes, valor, rotulo, campos }:
  { acao: AcaoForm; nome: string; opcoes: Opcao[]; valor?: string | null; rotulo: string; campos: Record<string, string> }) {
  const [estado, despachar, pendente] = useActionState(acao, ESTADO_INICIAL);
  return (
    <form action={despachar} className="flex items-center gap-1.5">
      {Object.entries(campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <label className="sr-only" htmlFor={`${nome}-${Object.values(campos).join("-")}`}>{rotulo}</label>
      <select id={`${nome}-${Object.values(campos).join("-")}`} name={nome} defaultValue={valor ?? ""} disabled={pendente}
        onChange={(e) => e.currentTarget.form?.requestSubmit()} className="campo h-8 py-0 pr-7 text-xs">
        <option value="">—</option>
        {opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
      </select>
      <noscript><button type="submit" className="text-xs">OK</button></noscript>
      {pendente && <LoaderCircle className="size-3.5 animate-spin text-tinta-fraca" aria-label="Salvando" />}
      {!estado.ok && estado.mensagem && <span role="alert" className="text-xs text-vermelho-700">{estado.mensagem}</span>}
    </form>
  );
}
