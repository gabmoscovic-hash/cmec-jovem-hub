"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import clsx from "clsx";
import { LoaderCircle } from "lucide-react";
import { ESTADO_INICIAL, type AcaoForm } from "@/lib/estado-form";
import type { Opcao } from "@/lib/rotulos";
import { classeBotao } from "./basicos";

export type CampoDef = {
  nome: string;
  rotulo: string;
  tipo?: "texto" | "textarea" | "email" | "tel" | "url" | "data" | "datahora" | "numero" | "valor" | "select" | "checkbox" | "multiselect" | "oculto" | "titulo" | "arquivo";
  opcoes?: Opcao[];
  obrigatorio?: boolean;
  ajuda?: string;
  placeholder?: string;
  inteira?: boolean;
  semVazio?: boolean;
};
export type ValorCampo = string | number | boolean | string[] | null | undefined;

function BotaoEnviar({ rotulo, variante = "primario" }: { rotulo: string; variante?: "primario" | "secundario" }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={classeBotao(variante)} aria-live="polite">
      {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {pending ? "Salvando…" : rotulo}
    </button>
  );
}

/**
 * Formulário padrão: validação no navegador (atributos HTML) e no servidor (Zod),
 * mensagens por campo, prevenção de envio duplicado e preservação dos dados em caso de erro.
 */
export function Formulario({ acao, campos, valores = {}, enviar = "Salvar", resetarAoSucesso = false, colunas = 2, rodape, compacto }:
  { acao: AcaoForm; campos: CampoDef[]; valores?: Record<string, ValorCampo>; enviar?: string; resetarAoSucesso?: boolean; colunas?: 1 | 2 | 3; rodape?: React.ReactNode; compacto?: boolean }) {
  const [estado, despachar] = useActionState(acao, ESTADO_INICIAL);
  const [versao, setVersao] = useState(0);
  const ultimaMarca = useRef<number | undefined>(undefined);
  const base = useId();

  useEffect(() => {
    if (resetarAoSucesso && estado.ok && estado.marca && estado.marca !== ultimaMarca.current) {
      ultimaMarca.current = estado.marca;
      setVersao((x) => x + 1);
    }
  }, [estado, resetarAoSucesso]);

  const valor = (c: CampoDef): ValorCampo => (!estado.ok && estado.valores && c.tipo !== "checkbox" && c.tipo !== "multiselect" && estado.valores[c.nome] !== undefined ? estado.valores[c.nome] : valores[c.nome]);
  const grade = { 1: "sm:grid-cols-1", 2: "sm:grid-cols-2", 3: "sm:grid-cols-3" }[colunas];

  return (
    <form action={despachar} key={versao} noValidate={false} className={clsx("space-y-4", compacto ? "" : "p-5")}>
      <div className={clsx("grid gap-4", grade)}>
        {campos.map((c) => {
          const id = `${base}-${c.nome}`;
          const erro = estado.erros?.[c.nome];
          const v = valor(c);
          if (c.tipo === "titulo") return <h3 key={c.nome} className="border-b border-linha pb-1.5 pt-2 text-[13px] font-semibold uppercase tracking-wide text-tinta-fraca sm:col-span-full">{c.rotulo}</h3>;
          if (c.tipo === "oculto") return <input key={c.nome} type="hidden" name={c.nome} value={String(v ?? "")} />;
          const comum = { id, name: c.nome, required: c.obrigatorio, "aria-invalid": erro ? true : undefined, "aria-describedby": erro || c.ajuda ? `${id}-d` : undefined };
          let controle: React.ReactNode;
          switch (c.tipo) {
            case "textarea":
              controle = <textarea {...comum} rows={compacto ? 2 : 3} defaultValue={String(v ?? "")} placeholder={c.placeholder} className="campo" />; break;
            case "select":
              controle = (
                <select {...comum} defaultValue={String(v ?? "")} className="campo">
                  {!c.semVazio && <option value="">{c.obrigatorio ? "Selecione…" : "—"}</option>}
                  {c.opcoes?.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
                </select>); break;
            case "multiselect": {
              const sel = new Set(Array.isArray(v) ? v : []);
              controle = (
                <fieldset className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-linha-forte p-2" aria-describedby={comum["aria-describedby"]}>
                  <legend className="sr-only">{c.rotulo}</legend>
                  {c.opcoes?.length ? c.opcoes.map((o) => (
                    <label key={o.valor} className="flex items-center gap-2 rounded px-1 py-0.5 text-sm hover:bg-rosa-50">
                      <input type="checkbox" name={`${c.nome}[]`} value={o.valor} defaultChecked={sel.has(o.valor)} className="accent-rosa-600" />
                      {o.rotulo}
                    </label>
                  )) : <p className="px-1 text-sm text-tinta-fraca">Nenhuma opção cadastrada.</p>}
                </fieldset>); break;
            }
            case "arquivo":
              controle = <input {...comum} type="file" className="campo file:mr-3 file:rounded-md file:border-0 file:bg-rosa-50 file:px-3 file:py-1 file:text-sm file:text-rosa-700" />; break;
            case "checkbox":
              return (
                <div key={c.nome} className={clsx(c.inteira && "sm:col-span-full")}>
                  <label htmlFor={id} className="flex items-start gap-2.5 text-sm text-tinta">
                    <input id={id} name={c.nome} type="checkbox" defaultChecked={Boolean(v)} className="mt-0.5 size-4 accent-rosa-600" />
                    <span>{c.rotulo}{c.ajuda && <span className="block text-xs text-tinta-fraca">{c.ajuda}</span>}</span>
                  </label>
                </div>);
            default: {
              const tipo = { texto: "text", email: "email", tel: "tel", url: "url", data: "date", datahora: "datetime-local", numero: "number", valor: "text" }[c.tipo ?? "texto"];
              controle = <input {...comum} type={tipo} defaultValue={v === null || v === undefined ? "" : String(v)} placeholder={c.placeholder}
                inputMode={c.tipo === "valor" ? "decimal" : undefined} min={c.tipo === "numero" ? 0 : undefined} className="campo" />;
            }
          }
          return (
            <div key={c.nome} className={clsx("min-w-0", (c.inteira || c.tipo === "textarea" || c.tipo === "multiselect") && "sm:col-span-full")}>
              <label htmlFor={id} className="mb-1 block text-[13px] font-medium text-tinta">
                {c.rotulo}{c.obrigatorio && <span className="text-rosa-600" aria-hidden> *</span>}
                {c.obrigatorio && <span className="sr-only"> (obrigatório)</span>}
              </label>
              {controle}
              {(erro || c.ajuda) && <p id={`${id}-d`} className={clsx("mt-1 text-xs", erro ? "text-vermelho-700" : "text-tinta-fraca")}>{erro ?? c.ajuda}</p>}
            </div>
          );
        })}
      </div>
      {estado.mensagem && (
        <p role={estado.ok ? "status" : "alert"} className={clsx("rounded-lg px-3 py-2 text-sm", estado.ok ? "bg-verde-50 text-verde-700" : "bg-vermelho-50 text-vermelho-700")}>
          {estado.mensagem}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <BotaoEnviar rotulo={enviar} />
        {rodape}
      </div>
    </form>
  );
}

/** Botão de ação única (arquivar, excluir, gerar tarefa…) com confirmação em duas etapas. */
export function BotaoAcao({ acao, rotulo, confirmar, campos = {}, variante = "secundario", pequeno = true }:
  { acao: AcaoForm; rotulo: string; confirmar?: string; campos?: Record<string, string>; variante?: "primario" | "secundario" | "perigo" | "fantasma"; pequeno?: boolean }) {
  const [estado, despachar, pendente] = useActionState(acao, ESTADO_INICIAL);
  const [confirmando, setConfirmando] = useState(false);
  return (
    <form action={despachar} className="inline-flex flex-wrap items-center gap-2" onSubmit={() => setConfirmando(false)}>
      {Object.entries(campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {confirmar && !confirmando ? (
        <button type="button" className={classeBotao(variante, pequeno)} onClick={() => setConfirmando(true)}>{rotulo}</button>
      ) : (
        <>
          {confirmar && <span className="text-xs text-tinta-suave">{confirmar}</span>}
          <button type="submit" disabled={pendente} className={classeBotao(confirmar ? "perigo" : variante, pequeno)}>
            {pendente && <LoaderCircle className="size-3.5 animate-spin" aria-hidden />}{confirmar ? "Confirmar" : rotulo}
          </button>
          {confirmar && <button type="button" className={classeBotao("fantasma", pequeno)} onClick={() => setConfirmando(false)}>Cancelar</button>}
        </>
      )}
      {estado.mensagem && <span role={estado.ok ? "status" : "alert"} className={clsx("text-xs", estado.ok ? "text-verde-700" : "text-vermelho-700")}>{estado.mensagem}</span>}
    </form>
  );
}

/** Painel recolhível para formulários de criação rápida. */
export function Expansivel({ rotulo, children, aberto = false }: { rotulo: string; children: React.ReactNode; aberto?: boolean }) {
  return (
    <details open={aberto} className="group rounded-xl border border-linha bg-superficie">
      <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-[15px] font-semibold text-tinta">
        {rotulo}
        <span className="text-sm font-normal text-rosa-600 group-open:hidden">Abrir</span>
        <span className="hidden text-sm font-normal text-tinta-fraca group-open:inline">Fechar</span>
      </summary>
      <div className="border-t border-linha">{children}</div>
    </details>
  );
}
