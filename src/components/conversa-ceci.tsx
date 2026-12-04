"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Send } from "lucide-react";
import clsx from "clsx";
import type { MensagemCeci } from "@/lib/ceci-tipos";

const SUGESTOES = ["Tenho uma ideia, por onde começo?", "Me ajuda com meu pitch", "Como precificar meu produto?", "Como abrir um MEI?", "Qual meu próximo degrau?"];
const BOAS_VINDAS: MensagemCeci = { papel: "ceci", texto: "Oi, tudo bem? Eu sou a Ceci, a corujinha do CMEC Jovem! 🦉\nEm que posso te ajudar hoje?" };

export function ConversaCeci({ nome }: { nome: string }) {
  const [mensagens, setMensagens] = useState<MensagemCeci[]>([BOAS_VINDAS]);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => { fim.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [mensagens, enviando]);

  async function enviar(t: string) {
    const conteudo = t.trim();
    if (!conteudo || enviando) return;
    const nova = [...mensagens, { papel: "eu" as const, texto: conteudo.slice(0, 2000) }];
    setMensagens(nova); setTexto(""); setErro(null); setEnviando(true);
    try {
      const r = await fetch("/api/ceci", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mensagens: nova.slice(1) }) });
      const d = (await r.json().catch(() => ({}))) as { texto?: string; erro?: string };
      if (!r.ok || !d.texto) setErro(d.erro ?? "Não foi possível falar com a Ceci agora.");
      else setMensagens((m) => [...m, { papel: "ceci", texto: d.texto! }]);
    } catch {
      setErro("Sem conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section aria-label="Conversa com a Ceci" className="flex min-h-[520px] flex-col rounded-xl border border-linha bg-superficie">
      <header className="flex items-center gap-3 border-b border-linha px-5 py-3.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/ceci.svg" alt="" width={36} height={40} />
        <div><p className="text-[15px] font-semibold">Ceci</p><p className="text-xs text-verde-700">● online para você, {nome}</p></div>
      </header>
      <div className="flex-1 space-y-3 overflow-y-auto p-5" aria-live="polite">
        {mensagens.map((m, i) => (
          <div key={i} className={clsx("flex", m.papel === "eu" ? "justify-end" : "justify-start")}>
            <p className={clsx("max-w-[80%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-sm leading-relaxed", m.papel === "eu" ? "bg-rosa-600 text-white" : "bg-rosa-50 text-tinta")}>{m.texto}</p>
          </div>
        ))}
        {enviando && <p className="flex items-center gap-2 text-sm text-tinta-fraca"><LoaderCircle className="size-4 animate-spin" aria-hidden />A Ceci está pensando…</p>}
        {erro && <p role="alert" className="rounded-lg bg-ambar-50 px-3 py-2 text-sm text-ambar-700">{erro}</p>}
        <div ref={fim} />
      </div>
      {mensagens.length <= 2 && (
        <div className="flex flex-wrap gap-1.5 px-5 pb-3">
          {SUGESTOES.map((s) => (
            <button key={s} type="button" onClick={() => enviar(s)} disabled={enviando}
              className="rounded-full bg-rosa-50 px-3 py-1.5 text-xs text-rosa-700 ring-1 ring-rosa-200 hover:bg-rosa-100 disabled:opacity-50">{s}</button>
          ))}
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); enviar(texto); }} className="flex gap-2 border-t border-linha p-4">
        <label htmlFor="msg-ceci" className="sr-only">Mensagem para a Ceci</label>
        <input id="msg-ceci" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={2000} placeholder="Escreva para a Ceci…" className="campo flex-1" autoComplete="off" />
        <button type="submit" disabled={enviando || !texto.trim()} className="inline-flex items-center gap-1.5 rounded-lg bg-rosa-600 px-4 text-sm font-medium text-white hover:bg-rosa-700 disabled:opacity-50">
          <Send className="size-4" aria-hidden />Enviar
        </button>
      </form>
    </section>
  );
}
