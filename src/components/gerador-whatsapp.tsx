"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { Copy, LoaderCircle } from "lucide-react";
import { ESTADO_INICIAL, type AcaoForm } from "@/lib/estado-form";
import { classeBotao } from "@/components/ui/basicos";

const MODELOS = {
  lembrete: {
    rotulo: "Lembrete de evento",
    montar: (c: Campos) => `Oii, meninas! 💗\n\nPassando para lembrar: *${c.titulo || "[nome do evento]"}*${c.quando ? ` é ${c.quando}` : ""}${c.onde ? `, ${c.onde}` : ""}.\n${c.detalhes ? `\n${c.detalhes}\n` : ""}\nContamos com vocês!\nCMEC Jovem SP`,
  },
  demanda: {
    rotulo: "Demanda / pedido",
    montar: (c: Campos) => `Oii, meninas! Tudo bem?\n\nPrecisamos de uma ajudinha de vocês: *${c.titulo || "[o que precisamos]"}*${c.quando ? ` até ${c.quando}` : ""}.\n${c.detalhes ? `\n${c.detalhes}\n` : ""}\nQualquer dúvida, é só chamar!\nCMEC Jovem SP`,
  },
  aviso: {
    rotulo: "Aviso geral",
    montar: (c: Campos) => `📣 *${c.titulo || "[assunto]"}*\n\n${c.detalhes || "[detalhes]"}${c.quando ? `\n\n🗓️ ${c.quando}` : ""}${c.onde ? `\n📍 ${c.onde}` : ""}\n\nCMEC Jovem SP`,
  },
  boas_vindas: {
    rotulo: "Boas-vindas",
    montar: (c: Campos) => `Sejam muito bem-vindas ao CMEC Jovem SP${c.titulo ? `, ${c.titulo}` : ""}! 💗\n\nEste grupo é o nosso canal direto: aqui avisamos sobre encontros, oportunidades e demandas.\n${c.detalhes ? `\n${c.detalhes}\n` : ""}\nQue bom ter vocês com a gente!`,
  },
} as const;
type Modelo = keyof typeof MODELOS;
type Campos = { titulo: string; quando: string; onde: string; detalhes: string };
export type SugestaoMensagem = { modelo: Modelo; titulo: string; quando: string; onde: string };

export function GeradorWhatsApp({ acao, sugestoes }: { acao: AcaoForm; sugestoes: SugestaoMensagem[] }) {
  const [modelo, setModelo] = useState<Modelo>("lembrete");
  const [c, setC] = useState<Campos>({ titulo: "", quando: "", onde: "", detalhes: "" });
  const [enviarEm, setEnviarEm] = useState("");
  const gerado = useMemo(() => MODELOS[modelo].montar(c), [modelo, c]);
  const [texto, setTexto] = useState(gerado);
  const [editado, setEditado] = useState(false);
  const [estado, despachar, pendente] = useActionState(acao, ESTADO_INICIAL);
  const textoFinal = editado ? texto : gerado;

  useEffect(() => {
    if (estado.ok && estado.marca) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- limpa o gerador após salvar
      setC({ titulo: "", quando: "", onde: "", detalhes: "" }); setEditado(false); setEnviarEm("");
    }
  }, [estado]);

  const campo = (k: keyof Campos, rotulo: string, area = false) => (
    <label className="block text-sm">
      <span className="mb-1 block text-[13px] font-medium text-tinta-suave">{rotulo}</span>
      {area
        ? <textarea rows={3} className="campo" value={c[k]} onChange={(e) => { setC({ ...c, [k]: e.target.value }); setEditado(false); }} />
        : <input className="campo" value={c[k]} onChange={(e) => { setC({ ...c, [k]: e.target.value }); setEditado(false); }} />}
    </label>
  );

  return (
    <div className="grid gap-5 p-5 lg:grid-cols-2">
      <div className="space-y-3">
        {sugestoes.length > 0 && (
          <div>
            <p className="mb-1 text-[13px] font-medium text-tinta-suave">Sugestões a partir da agenda</p>
            <div className="flex flex-wrap gap-1.5">{sugestoes.map((s, i) => (
              <button key={i} type="button" className="rounded-full bg-rosa-50 px-2.5 py-1 text-xs text-rosa-700 ring-1 ring-rosa-200 hover:bg-rosa-100"
                onClick={() => { setModelo(s.modelo); setC({ titulo: s.titulo, quando: s.quando, onde: s.onde, detalhes: "" }); setEditado(false); }}>
                {s.titulo}
              </button>
            ))}</div>
          </div>
        )}
        <label className="block text-sm">
          <span className="mb-1 block text-[13px] font-medium text-tinta-suave">Tipo de mensagem</span>
          <select className="campo" value={modelo} onChange={(e) => { setModelo(e.target.value as Modelo); setEditado(false); }}>
            {Object.entries(MODELOS).map(([k, m]) => <option key={k} value={k}>{m.rotulo}</option>)}
          </select>
        </label>
        {campo("titulo", modelo === "boas_vindas" ? "Nome(s) das novas associadas (opcional)" : modelo === "demanda" ? "O que precisamos" : "Título / assunto")}
        <div className="grid gap-3 sm:grid-cols-2">{campo("quando", "Quando (ex.: quinta, 12/12, às 19h)")}{campo("onde", "Onde / link")}</div>
        {campo("detalhes", "Detalhes", true)}
      </div>
      <form action={despachar} className="space-y-3">
        <input type="hidden" name="tipo" value={MODELOS[modelo].rotulo} />
        <label className="block text-sm">
          <span className="mb-1 flex items-center justify-between text-[13px] font-medium text-tinta-suave">Prévia (pode editar)
            <button type="button" className="inline-flex items-center gap-1 text-xs text-rosa-700 hover:underline" onClick={() => navigator.clipboard?.writeText(textoFinal)}><Copy className="size-3.5" aria-hidden />Copiar</button>
          </span>
          <textarea name="texto" rows={12} className="campo font-mono text-[13px]" value={textoFinal} onChange={(e) => { setTexto(e.target.value); setEditado(true); }} required />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-[13px] font-medium text-tinta-suave">Enviar quando</span>
          <input name="enviar_em" className="campo" placeholder="Ex.: segunda de manhã, 2 dias antes do evento" value={enviarEm} onChange={(e) => setEnviarEm(e.target.value)} />
        </label>
        <div className="flex items-center gap-3">
          <button type="submit" disabled={pendente} className={classeBotao("primario")}>{pendente && <LoaderCircle className="size-4 animate-spin" aria-hidden />}Adicionar à fila</button>
          {estado.mensagem && <span role={estado.ok ? "status" : "alert"} className={estado.ok ? "text-sm text-verde-700" : "text-sm text-vermelho-700"}>{estado.mensagem}</span>}
        </div>
      </form>
    </div>
  );
}

export function BotaoCopiar({ texto }: { texto: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className={classeBotao("secundario", true)} onClick={async () => { await navigator.clipboard?.writeText(texto); setOk(true); setTimeout(() => setOk(false), 1500); }}>
      <Copy className="size-3.5" aria-hidden />{ok ? "Copiado!" : "Copiar"}
    </button>
  );
}
