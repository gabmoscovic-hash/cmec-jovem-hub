import type { Metadata } from "next";
import Link from "next/link";
import { Bell } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import * as f from "@/lib/formato";
import { CabecalhoPagina, Cartao, Vazio } from "@/components/ui/basicos";
import { BotaoAcao } from "@/components/ui/formulario";
import { marcarLidas } from "@/app/acoes/notificacoes";

export const metadata: Metadata = { title: "Notificações" };

export default async function Notificacoes() {
  await exigirSessao();
  const s = await criarClienteServidor();
  const { data } = await s.from("notificacoes").select("*").order("created_at", { ascending: false }).limit(100);
  const naoLidas = (data ?? []).filter((n) => !n.lida_em).length;
  return (
    <>
      <CabecalhoPagina titulo="Notificações" descricao="Avisos internos do Hub (tarefas atribuídas, prazos e encaminhamentos). Nenhuma mensagem é enviada por e-mail ou WhatsApp."
        acoes={naoLidas > 0 && <BotaoAcao acao={marcarLidas} rotulo="Marcar todas como lidas" pequeno={false} />} />
      <Cartao>
        {!data?.length ? <Vazio icone={Bell} titulo="Nenhuma notificação" /> : (
          <ul className="divide-y divide-linha">{data.map((n) => (
            <li key={n.id} className={`flex flex-wrap items-center gap-3 px-5 py-3 ${n.lida_em ? "" : "bg-rosa-50/50"}`}>
              {!n.lida_em && <span className="size-2 rounded-full bg-rosa-600" aria-label="Não lida" />}
              <div className="min-w-0 flex-1">
                {n.link ? <Link href={n.link} className="text-sm font-medium hover:text-rosa-700">{n.titulo}</Link> : <p className="text-sm font-medium">{n.titulo}</p>}
                <p className="text-xs text-tinta-fraca">{f.dataHora(n.created_at)}</p>
              </div>
              {!n.lida_em && <BotaoAcao acao={marcarLidas} rotulo="Marcar como lida" campos={{ id: n.id }} variante="fantasma" />}
            </li>
          ))}</ul>
        )}
      </Cartao>
    </>
  );
}
