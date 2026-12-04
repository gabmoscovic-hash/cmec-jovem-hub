import type { Metadata } from "next";
import { MessageCircle } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { podeEditar, podeEditarInternas } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import * as f from "@/lib/formato";
import { agoraMs } from "@/lib/regras";
import { CabecalhoPagina, Cartao, Selo, Vazio } from "@/components/ui/basicos";
import { BotaoAcao } from "@/components/ui/formulario";
import { BotaoCopiar, GeradorWhatsApp, type SugestaoMensagem } from "@/components/gerador-whatsapp";
import { excluirMensagem, marcarMensagemEnviada, salvarMensagem } from "@/app/acoes/modulos";

export const metadata: Metadata = { title: "Grupo do WhatsApp" };

export default async function WhatsApp() {
  const sessao = await exigirSessao(podeEditar);
  const edita = podeEditarInternas(sessao);
  const s = await criarClienteServidor();
  const agora = new Date(agoraMs());
  const em30 = new Date(agora.getTime() + 30 * 864e5).toISOString();
  const [{ data: mensagens }, { data: eventos }, { data: reunioes }] = await Promise.all([
    s.from("whatsapp_mensagens").select("*").order("status").order("created_at", { ascending: false }).limit(100),
    s.from("eventos").select("nome, inicio, local").gte("inicio", agora.toISOString()).lte("inicio", em30).neq("status", "cancelado").order("inicio"),
    s.from("reunioes").select("titulo, data, local").gte("data", agora.toISOString()).lte("data", em30).order("data"),
  ]);
  const sugestoes: SugestaoMensagem[] = [
    ...(eventos ?? []).map((e) => ({ modelo: "lembrete" as const, titulo: e.nome, quando: e.inicio ? f.dataHora(e.inicio) : "", onde: e.local ?? "" })),
    ...(reunioes ?? []).map((r) => ({ modelo: "lembrete" as const, titulo: r.titulo, quando: f.dataHora(r.data), onde: r.local ?? "" })),
  ];
  const fila = (mensagens ?? []).filter((m) => m.status === "na_fila");
  const enviadas = (mensagens ?? []).filter((m) => m.status === "enviada");

  return (
    <>
      <CabecalhoPagina titulo="Grupo do WhatsApp" descricao="Nosso canal direto com as meninas. Gere lembretes e demandas, deixe na fila e marque como enviada depois de postar no grupo. O Hub não envia mensagens sozinho." />

      {edita && <Cartao id="gerar" titulo="Gerar mensagem" className="mb-6 scroll-mt-20"><GeradorWhatsApp acao={salvarMensagem} sugestoes={sugestoes} /></Cartao>}

      <Cartao titulo={`Fila para enviar (${fila.length})`} className="mb-6">
        {!fila.length ? <Vazio icone={MessageCircle} titulo="Nada na fila">{edita ? "Gere uma mensagem acima." : "Relações Internas organiza as mensagens do grupo."}</Vazio> : (
          <ul className="divide-y divide-linha">{fila.map((m) => (
            <li key={m.id} className="px-5 py-4">
              <div className="mb-2 flex flex-wrap items-center gap-2"><Selo tom="rosa">{m.tipo}</Selo>{m.enviar_em && <span className="text-xs text-tinta-fraca">Enviar: {m.enviar_em}</span>}</div>
              <pre className="whitespace-pre-wrap rounded-lg bg-fundo p-3 font-sans text-sm">{m.texto}</pre>
              <div className="mt-2 flex flex-wrap gap-2">
                <BotaoCopiar texto={m.texto} />
                {edita && <BotaoAcao acao={marcarMensagemEnviada} rotulo="Marcar como enviada" campos={{ id: m.id, enviada: "1" }} />}
                {edita && <BotaoAcao acao={excluirMensagem} rotulo="Excluir" confirmar="Excluir mensagem?" campos={{ id: m.id }} variante="fantasma" />}
              </div>
            </li>
          ))}</ul>
        )}
      </Cartao>

      <Cartao titulo="Enviadas">
        {!enviadas.length ? <p className="p-5 text-sm text-tinta-fraca">Nenhuma mensagem marcada como enviada.</p> : (
          <ul className="divide-y divide-linha">{enviadas.map((m) => (
            <li key={m.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3 text-sm">
              <div className="min-w-0 flex-1"><p className="font-medium">{m.tipo} <span className="font-normal text-tinta-fraca">· {f.data(m.enviada_em)}</span></p><p className="line-clamp-2 text-tinta-suave">{m.texto}</p></div>
              {edita && <BotaoAcao acao={marcarMensagemEnviada} rotulo="Voltar para a fila" campos={{ id: m.id, enviada: "0" }} variante="fantasma" />}
            </li>
          ))}</ul>
        )}
      </Cartao>
    </>
  );
}
