/** Gera CSV compatível com Excel em português (separador ";", BOM UTF-8) e protegido contra injeção de fórmulas. */
export function gerarCSV(cabecalho: string[], linhas: (string | number | boolean | null | undefined)[][]): string {
  const celula = (v: string | number | boolean | null | undefined) => {
    if (v === null || v === undefined) return "";
    let t = typeof v === "boolean" ? (v ? "Sim" : "Não") : String(v);
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return /[;"\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return "﻿" + [cabecalho, ...linhas].map((l) => l.map(celula).join(";")).join("\r\n");
}

export function respostaCSV(nome: string, conteudo: string): Response {
  return new Response(conteudo, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nome}"`,
      "Cache-Control": "no-store",
    },
  });
}
