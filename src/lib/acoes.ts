import "server-only";
import { z } from "zod";
import { obterSessao, type Sessao } from "@/lib/auth";
import type { Acesso } from "@/lib/permissoes";

import type { EstadoForm } from "@/lib/estado-form";
export type { EstadoForm } from "@/lib/estado-form";

type PgErro = { code?: string; message?: string; details?: string };

/** Converte erros do Postgres/Supabase em mensagens compreensíveis (sem expor detalhes internos). */
export function mensagemErro(e: PgErro | null | undefined): string {
  if (!e) return "Não foi possível concluir a operação.";
  const msg = e.message ?? "";
  if (e.code === "42501" || /row-level security|permission denied/i.test(msg)) {
    return /row-level security|permission denied/i.test(msg) ? "Você não tem permissão para esta operação." : msg;
  }
  if (e.code === "P0001") return msg; // regras de negócio escritas em português no banco
  if (e.code === "23505") return "Já existe um registro com estes dados.";
  if (e.code === "23503") return "Este registro está vinculado a outros (participações, projetos ou eventos). Arquive em vez de excluir.";
  if (e.code === "23514") {
    if (/parceiros/.test(msg)) return "Para registrar a parceria como confirmada, informe a evidência (termo, ofício ou registro de reunião).";
    return "Algum valor informado não atende às regras do cadastro.";
  }
  if (e.code === "22P02" || e.code === "22007") return "Algum valor informado está em formato inválido.";
  console.error("[acao] erro inesperado", e.code);
  return "Não foi possível concluir a operação. Tente novamente.";
}

export function valoresDoForm(fd: FormData): Record<string, string> {
  const v: Record<string, string> = {};
  for (const [k, val] of fd.entries()) if (typeof val === "string" && !k.startsWith("$")) v[k] = val;
  return v;
}

/** Valida o FormData com Zod e devolve erros por campo. */
export function validar<T extends z.ZodType>(schema: T, fd: FormData):
  { ok: true; dados: z.infer<T> } | { ok: false; estado: EstadoForm } {
  const bruto: Record<string, unknown> = {};
  for (const k of new Set(fd.keys())) {
    if (k.startsWith("$")) continue;
    const todos = fd.getAll(k).filter((x) => typeof x === "string") as string[];
    bruto[k] = k.endsWith("[]") ? todos : todos[todos.length - 1];
  }
  const r = schema.safeParse(bruto);
  if (r.success) return { ok: true, dados: r.data };
  const erros: Record<string, string> = {};
  for (const issue of r.error.issues) {
    const campo = String(issue.path[0] ?? "_");
    erros[campo] ??= issue.message;
  }
  return { ok: false, estado: { ok: false, mensagem: "Revise os campos destacados.", erros, valores: valoresDoForm(fd) } };
}

/** Garante sessão e papel dentro de uma Server Action (que pode ser chamada diretamente por POST). */
export async function sessaoParaAcao(permitido: (a: Acesso) => boolean):
  Promise<{ ok: true; sessao: Sessao } | { ok: false; estado: EstadoForm }> {
  const s = await obterSessao();
  if (!s) return { ok: false, estado: { ok: false, mensagem: "Sua sessão expirou. Entre novamente." } };
  if (!permitido(s)) return { ok: false, estado: { ok: false, mensagem: "Você não tem permissão para esta operação." } };
  return { ok: true, sessao: s };
}

export const sucesso = (mensagem: string): EstadoForm => ({ ok: true, mensagem, marca: Date.now() });
export const falha = (mensagem: string, fd?: FormData): EstadoForm => ({ ok: false, mensagem, valores: fd ? valoresDoForm(fd) : undefined });
