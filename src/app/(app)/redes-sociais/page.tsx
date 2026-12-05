import type { Metadata } from "next";
import { AtSign } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { podeEditarMarketing } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import * as f from "@/lib/formato";
import { REDE, opcoes, rotulo } from "@/lib/rotulos";
import { CabecalhoPagina, Cartao, Vazio } from "@/components/ui/basicos";
import { BotaoAcao, Expansivel, Formulario, type CampoDef } from "@/components/ui/formulario";
import { GraficoBarras } from "@/components/graficos";
import { excluirRegistroRede, salvarRegistroRede } from "@/app/acoes/modulos";

export const metadata: Metadata = { title: "Redes sociais" };

const PERFIS = [
  { rede: "instagram", url: "https://www.instagram.com/cmecjovemsp/" },
  { rede: "tiktok", url: "https://www.tiktok.com/@cmecjovemsp" },
  { rede: "linkedin", url: "https://www.linkedin.com/search/results/all/?keywords=cmecjovemsp" },
] as const;

const LINKS_OFICIAIS = [
  { nome: "Linktree", url: "https://linktr.ee/cmecjovemsp" },
  { nome: "Instagram", url: "https://www.instagram.com/cmecjovemsp/" },
  { nome: "TikTok", url: "https://www.tiktok.com/@cmecjovemsp" },
  { nome: "Facebook", url: "https://www.facebook.com/Cmecjovemsp" },
] as const;

const campos: CampoDef[] = [
  { nome: "rede", rotulo: "Rede", tipo: "select", opcoes: opcoes.rede, obrigatorio: true },
  { nome: "mes", rotulo: "Mês de referência (AAAA-MM)", obrigatorio: true, placeholder: "2026-12", ajuda: "Registrar de novo o mesmo mês substitui os números." },
  { nome: "seguidores", rotulo: "Seguidores no fim do mês", tipo: "numero" },
  { nome: "publicacoes", rotulo: "Publicações no mês", tipo: "numero" },
  { nome: "alcance", rotulo: "Alcance no mês", tipo: "numero" },
  { nome: "engajamento", rotulo: "Engajamento (%)", tipo: "valor" },
  { nome: "observacoes", rotulo: "Observações", inteira: true },
];

const mesLegivel = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });

export default async function RedesSociais() {
  const sessao = await exigirSessao();
  const edita = podeEditarMarketing(sessao);
  const s = await criarClienteServidor();
  const { data } = await s.from("redes_registros").select("*").order("mes", { ascending: false });
  const registros = data ?? [];
  const mesAtual = new Date().toISOString().slice(0, 7);

  return (
    <>
      <CabecalhoPagina titulo="Redes sociais" descricao="Instagram, TikTok e LinkedIn @cmecjovemsp. Os números são registrados mensalmente por Marketing (não há integração automática com as plataformas)." />

      <nav aria-label="Links oficiais" className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-tinta-fraca">Links oficiais:</span>
        {LINKS_OFICIAIS.map((l) => (
          <a key={l.nome} href={l.url} target="_blank" rel="noreferrer"
             className="rounded-full border border-linha bg-superficie px-3 py-1 text-rosa-700 hover:bg-rosa-50">{l.nome} ↗</a>
        ))}
      </nav>

      <div className="mb-6 grid gap-3 md:grid-cols-3">
        {PERFIS.map((p) => {
          const hist = registros.filter((r) => r.rede === p.rede);
          const ult = hist[0];
          const ant = hist[1];
          const delta = ult?.seguidores != null && ant?.seguidores != null ? ult.seguidores - ant.seguidores : null;
          return (
            <section key={p.rede} className="rounded-xl border border-linha bg-superficie p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold">{rotulo(REDE, p.rede)}</h2>
                <a href={p.url} target="_blank" rel="noreferrer" className="text-xs text-rosa-700 hover:underline">@cmecjovemsp ↗</a>
              </div>
              {ult ? (
                <>
                  <p className="mt-3 text-[28px] font-semibold leading-none tabular-nums">{f.numero(ult.seguidores ?? 0)}</p>
                  <p className="mt-1 text-xs text-tinta-fraca">seguidores · {mesLegivel(ult.mes)}{delta !== null && <span className={delta >= 0 ? " text-verde-700" : " text-vermelho-700"}> · {delta >= 0 ? "+" : ""}{f.numero(delta)} no mês</span>}</p>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div><dt className="text-tinta-fraca">Posts</dt><dd className="font-medium tabular-nums">{ult.publicacoes ?? "—"}</dd></div>
                    <div><dt className="text-tinta-fraca">Alcance</dt><dd className="font-medium tabular-nums">{ult.alcance != null ? f.numero(ult.alcance) : "—"}</dd></div>
                    <div><dt className="text-tinta-fraca">Engaj.</dt><dd className="font-medium tabular-nums">{ult.engajamento != null ? `${String(ult.engajamento).replace(".", ",")}%` : "—"}</dd></div>
                  </dl>
                </>
              ) : <p className="mt-3 text-sm text-tinta-fraca">Nenhum número registrado ainda.</p>}
            </section>
          );
        })}
      </div>

      {registros.length > 0 && (
        <Cartao className="mb-6">
          <div className="grid gap-6 p-5 lg:grid-cols-3">
            {PERFIS.map((p) => (
              <GraficoBarras key={p.rede} titulo={`${rotulo(REDE, p.rede)} · seguidores por mês`} unidade="seguidores"
                dados={registros.filter((r) => r.rede === p.rede).slice(0, 12).reverse().map((r) => ({ rotulo: mesLegivel(r.mes), valor: r.seguidores ?? 0 }))} />
            ))}
          </div>
        </Cartao>
      )}

      <Cartao titulo="Histórico mensal">
        {!registros.length ? <Vazio icone={AtSign} titulo="Nenhum registro ainda">{edita ? "Registre os números do mês no formulário abaixo." : "Marketing registra os números todo mês."}</Vazio> : (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead><tr><th>Mês</th><th>Rede</th><th className="text-right">Seguidores</th><th className="text-right">Publicações</th><th className="text-right">Alcance</th><th className="text-right">Engajamento</th>{edita && <th />}</tr></thead>
              <tbody>{registros.map((r) => (
                <tr key={r.id}>
                  <td className="tabular-nums">{mesLegivel(r.mes)}</td>
                  <td>{rotulo(REDE, r.rede)}{r.observacoes && <p className="text-xs text-tinta-fraca">{r.observacoes}</p>}</td>
                  <td className="text-right tabular-nums">{r.seguidores != null ? f.numero(r.seguidores) : "—"}</td>
                  <td className="text-right tabular-nums">{r.publicacoes ?? "—"}</td>
                  <td className="text-right tabular-nums">{r.alcance != null ? f.numero(r.alcance) : "—"}</td>
                  <td className="text-right tabular-nums">{r.engajamento != null ? `${String(r.engajamento).replace(".", ",")}%` : "—"}</td>
                  {edita && <td className="text-right"><BotaoAcao acao={excluirRegistroRede} rotulo="Remover" confirmar="Remover?" campos={{ id: r.id }} variante="fantasma" /></td>}
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Cartao>

      {edita && <div id="registrar" className="mt-6 scroll-mt-20"><Expansivel rotulo="+ Registrar números do mês"><Formulario acao={salvarRegistroRede} campos={campos} resetarAoSucesso enviar="Registrar" valores={{ mes: mesAtual, rede: "instagram" }} /></Expansivel></div>}
    </>
  );
}
