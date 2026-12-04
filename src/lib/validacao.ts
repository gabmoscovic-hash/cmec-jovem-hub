import { z } from "zod";
import { localParaISO } from "@/lib/formato";

/** Construtores de campos: strings vazias viram null; mensagens em português. */
const vazioParaNulo = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : typeof v === "string" ? v.trim() : v);

export const v = {
  texto: (max = 2000) => z.preprocess(vazioParaNulo, z.string().max(max, `Use no máximo ${max} caracteres.`).nullable().optional()).transform((x) => x ?? null),
  obrigatorio: (rotulo: string, max = 300) =>
    z.preprocess((x) => (typeof x === "string" ? x.trim() : x), z.string({ error: `Informe ${rotulo}.` }).min(2, `Informe ${rotulo}.`).max(max, `Use no máximo ${max} caracteres.`)),
  email: () => z.preprocess(vazioParaNulo, z.email("Informe um e-mail válido.").nullable().optional()).transform((x) => x ?? null),
  url: () => z.preprocess(vazioParaNulo, z.url({ protocol: /^https?$/, error: "Informe um link começando com http:// ou https://." }).nullable().optional()).transform((x) => x ?? null),
  data: () => z.preprocess(vazioParaNulo, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.").nullable().optional()).transform((x) => x ?? null),
  dataObrigatoria: (rotulo: string) => z.string({ error: `Informe ${rotulo}.` }).regex(/^\d{4}-\d{2}-\d{2}$/, `Informe ${rotulo}.`),
  dataHora: () => z.preprocess(vazioParaNulo, z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Data e hora inválidas.").nullable().optional())
    .transform((x) => (x ? localParaISO(x) : null)),
  dataHoraObrigatoria: (rotulo: string) => z.string({ error: `Informe ${rotulo}.` }).regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, `Informe ${rotulo}.`).transform(localParaISO),
  id: () => z.preprocess(vazioParaNulo, z.uuid("Seleção inválida.").nullable().optional()).transform((x) => x ?? null),
  idObrigatorio: (rotulo: string) => z.uuid(`Selecione ${rotulo}.`),
  ids: () => z.array(z.uuid()).optional().default([]),
  opcao: <T extends readonly [string, ...string[]]>(valores: T, padrao?: T[number]) =>
    padrao ? z.enum(valores, { error: "Opção inválida." }).default(padrao) : z.enum(valores, { error: "Selecione uma opção." }),
  opcaoOpcional: <T extends readonly [string, ...string[]]>(valores: T) =>
    z.preprocess(vazioParaNulo, z.enum(valores, { error: "Opção inválida." }).nullable().optional()).transform((x) => x ?? null),
  inteiro: () => z.preprocess(vazioParaNulo, z.coerce.number().int("Use um número inteiro.").min(0, "Use um número positivo.").nullable().optional()).transform((x) => x ?? null),
  valor: () => z.preprocess((x) => (typeof x === "string" ? vazioParaNulo(x.replace(/\./g, "").replace(",", ".")) : x),
    z.coerce.number().min(0, "Use um valor positivo.").nullable().optional()).transform((x) => x ?? null),
  booleano: () => z.preprocess((x) => x === "on" || x === "true" || x === true, z.boolean()),
};

export const chaves = <T extends Record<string, string>>(m: T) => Object.keys(m) as [keyof T & string, ...(keyof T & string)[]];
