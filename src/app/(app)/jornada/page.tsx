import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { Route } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { podeEditarAssociadas, podeVerAssociadas } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { configuracao, etapasJornada, opcoesMembros } from "@/lib/dados";
import * as f from "@/lib/formato";
import { agoraMs, hojeISO, periodoValido } from "@/lib/regras";
import { Aviso, CabecalhoPagina, Cartao, Metrica, Selo, Vazio } from "@/components/ui/basicos";
import { param, type Params } from "@/components/ui/listas";
import { SeletorRapido } from "@/components/ui/seletor-rapido";
import { moverEtapa } from "@/app/acoes/associadas";

export const metadata: Metadata = { title: "Jornada da Associada" };

const TRILHAS = [
  { codigo: "essencia", nome: "Trilha Essência", faixa: "Prioritariamente 15 a 18 anos", programa: "Em Busca do Primeiro Passo",
    descricao: "Despertar o interesse pelo empreendedorismo, fortalecer a autoconfiança, desenvolver habilidades de liderança e preparar para os primeiros desafios acadêmicos, profissionais e empreendedores." },
  { codigo: "lideranca", nome: "Trilha Liderança", faixa: "Prioritariamente 19 a 24 anos", programa: "Como Empreender na Prática",
    descricao: "Consolidar competências de liderança, incentivar o empreendedorismo, fortalecer negócios existentes e preparar futuras lideranças para o CMEC." },
];

type PorEtapa = { id: string; nome: string; ordem: number; total: number; dias_medios_na_etapa: number | null; sem_acompanhamento_recente: number; acoes_vencidas: number };

export default async function Jornada({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao(podeVerAssociadas);
  const edita = podeEditarAssociadas(sessao);
  const sp = await searchParams;
  const { inicio, fim } = periodoValido(param(sp, "inicio"), param(sp, "fim"));
  const visao = param(sp, "visao") === "lista" ? "lista" : "pipeline";
  const responsavel = param(sp, "responsavel");
  const s = await criarClienteServidor();
  const dias = await configuracao<number>("dias_sem_acompanhamento", 30);
  const [etapas, membros, ind] = await Promise.all([
    etapasJornada(), opcoesMembros(),
    s.rpc("indicadores_jornada", { p_inicio: inicio, p_fim: fim, p_dias_sem_acompanhamento: dias }),
  ]);
  let q = s.from("associadas")
    .select("id, nome_completo, nome_preferencia, trilha, etapa_id, etapa_desde, ultimo_acompanhamento_em, proxima_acao, proxima_acao_em, publico_menor, membros_equipe(nome), status_associada(nome, codigo)")
    .is("arquivada_em", null).order("etapa_desde", { ascending: true, nullsFirst: true }).limit(500);
  if (responsavel) q = q.eq("responsavel_id", responsavel);
  if (param(sp, "sem_acompanhamento")) q = q.or(`ultimo_acompanhamento_em.is.null,ultimo_acompanhamento_em.lt.${new Date(agoraMs() - dias * 864e5).toISOString()}`);
  const { data: lista } = await q;
  const j = (ind.data ?? {}) as { por_etapa?: PorEtapa[]; sem_etapa?: number; ingressaram?: number; avancaram?: number; movimentacoes?: number; em_capacitacoes?: number; concluiram_capacitacoes?: number; com_responsabilidades?: number };
  const limite = agoraMs() - dias * 864e5;
  const semAcomp = (x: { ultimo_acompanhamento_em: string | null }) => !x.ultimo_acompanhamento_em || new Date(x.ultimo_acompanhamento_em).getTime() < limite;
  const opcoesEtapa = etapas.filter((e) => e.ativo).map((e) => ({ valor: e.id, rotulo: `${e.ordem}. ${e.nome}` }));
  const hoje = hojeISO();
  const linkVisao = (v: string) => `/jornada?${new URLSearchParams({ ...Object.fromEntries(Object.entries(sp).filter(([, x]) => typeof x === "string")) as Record<string, string>, visao: v })}`;
  const total = (j.por_etapa ?? []).reduce((a, e) => a + Number(e.total), 0) + Number(j.sem_etapa ?? 0);

  return (
    <>
      <CabecalhoPagina titulo="Jornada da Associada Jovem"
        descricao="Duas trilhas e uma Escada da Liderança em cinco degraus: Descobrir, Desenvolver, Empreender, Liderar e Transformar (Documento 03)." />

      <div className="mb-6 grid gap-3 md:grid-cols-2">
        {TRILHAS.map((t) => (
          <section key={t.codigo} className="rounded-xl border border-linha bg-superficie p-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-[15px] font-semibold">{t.nome}</h2>
              <span className="text-xs text-tinta-fraca">{t.faixa}</span>
            </div>
            <p className="mt-1 text-sm text-tinta-suave">{t.descricao}</p>
            <p className="mt-2 text-xs text-tinta-fraca">Programa: <strong className="text-tinta">{t.programa}</strong> · {(lista ?? []).filter((a) => a.trilha === t.codigo).length} associada(s)</p>
          </section>
        ))}
      </div>

      <form method="get" className="mb-4 flex flex-wrap items-end gap-3" aria-label="Filtros da jornada">
        <input type="hidden" name="visao" value={visao} />
        <div><label htmlFor="inicio" className="block text-xs text-tinta-fraca">Período de</label><input id="inicio" name="inicio" type="date" defaultValue={inicio} className="campo py-1.5 text-sm" /></div>
        <div><label htmlFor="fim" className="block text-xs text-tinta-fraca">até</label><input id="fim" name="fim" type="date" defaultValue={fim} className="campo py-1.5 text-sm" /></div>
        <div><label htmlFor="responsavel" className="block text-xs text-tinta-fraca">Responsável</label>
          <select id="responsavel" name="responsavel" defaultValue={responsavel ?? ""} className="campo py-1.5 text-sm"><option value="">Todas</option>{membros.map((m) => <option key={m.valor} value={m.valor}>{m.rotulo}</option>)}</select></div>
        <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" name="sem_acompanhamento" value="1" defaultChecked={Boolean(param(sp, "sem_acompanhamento"))} className="accent-rosa-600" /> Sem acompanhamento há {dias}+ dias</label>
        <button className="rounded-lg border border-linha-forte bg-superficie px-3 py-1.5 text-sm hover:bg-rosa-50">Aplicar</button>
      </form>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metrica rotulo="Ingressaram no período" valor={f.numero(j.ingressaram ?? 0)} detalhe="pela data de entrada (ou cadastro)" />
        <Metrica rotulo="Avançaram de etapa" valor={f.numero(j.avancaram ?? 0)} detalhe={`pessoas distintas · ${j.movimentacoes ?? 0} movimentações`} />
        <Metrica rotulo="Em capacitações" valor={f.numero(j.em_capacitacoes ?? 0)} detalhe={`${j.concluiram_capacitacoes ?? 0} concluíram ao menos uma trilha`} />
        <Metrica rotulo="Com responsabilidades" valor={f.numero(j.com_responsabilidades ?? 0)} detalhe="coordenadoras ou lideranças em projetos" />
      </div>

      <div className="mb-3 flex items-center gap-1 rounded-lg bg-superficie p-1 ring-1 ring-linha w-fit" role="tablist" aria-label="Visualização">
        {(["pipeline", "lista"] as const).map((v) => (
          <Link key={v} href={linkVisao(v)} role="tab" aria-selected={visao === v}
            className={clsx("rounded-md px-3 py-1.5 text-sm", visao === v ? "bg-rosa-50 font-medium text-rosa-700" : "text-tinta-suave hover:text-tinta")}>
            {v === "pipeline" ? "Pipeline" : "Lista e indicadores"}
          </Link>
        ))}
      </div>

      {total === 0 && <Cartao><Vazio icone={Route} titulo="Nenhuma associada na jornada ainda">Ao cadastrar uma associada, defina a etapa da jornada para acompanhá-la aqui.</Vazio></Cartao>}

      {total > 0 && visao === "pipeline" && (
        <div className="-mx-4 overflow-x-auto px-4 pb-2">
          <div className="flex gap-3" style={{ minWidth: `${(etapas.length + 1) * 260}px` }}>
            {[...etapas.filter((e) => e.ativo).map((e) => ({ id: e.id as string | null, nome: `${e.ordem}. ${e.nome}`, descricao: e.descricao })), { id: null, nome: "Sem etapa definida", descricao: null }].map((col) => {
              const itens = (lista ?? []).filter((a) => a.etapa_id === col.id);
              if (col.id === null && itens.length === 0) return null;
              return (
                <section key={col.id ?? "sem"} className="w-64 shrink-0 rounded-xl bg-rosa-50/50 p-2 ring-1 ring-linha" aria-label={col.nome}>
                  <header className="flex items-center justify-between px-2 py-1.5">
                    <h2 className="text-[13px] font-semibold" title={col.descricao ?? undefined}>{col.nome}</h2>
                    <span className="rounded-full bg-superficie px-2 text-xs tabular-nums text-tinta-suave ring-1 ring-linha">{itens.length}</span>
                  </header>
                  <ul className="space-y-2">
                    {itens.map((a) => (
                      <li key={a.id} className="rounded-lg bg-superficie p-3 text-sm ring-1 ring-linha">
                        <Link href={`/associadas/${a.id}`} className="font-medium hover:text-rosa-700">{a.nome_preferencia || a.nome_completo}</Link>
                        <p className="mt-0.5 text-xs text-tinta-fraca">{(a.membros_equipe as unknown as { nome: string } | null)?.nome ?? "Sem responsável"}{a.etapa_desde && ` · na etapa desde ${f.data(a.etapa_desde)}`}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {semAcomp(a) && <Selo tom="ambar">Sem acompanhamento recente</Selo>}
                          {a.proxima_acao_em && a.proxima_acao_em < hoje && <Selo tom="vermelho">Ação vencida</Selo>}
                        </div>
                        {a.proxima_acao && <p className="mt-1.5 text-xs text-tinta-suave">Próxima: {a.proxima_acao}</p>}
                        {edita && <div className="mt-2"><SeletorRapido acao={moverEtapa} nome="etapa_id" rotulo="Mover para a etapa" opcoes={opcoesEtapa} valor={a.etapa_id} campos={{ associada_id: a.id }} /></div>}
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {total > 0 && visao === "lista" && (
        <div className="space-y-6">
          <Cartao titulo="Indicadores por etapa">
            <div className="overflow-x-auto">
              <table className="tabela">
                <thead><tr><th>Etapa</th><th className="text-right">Jovens</th><th className="text-right">Tempo médio na etapa atual</th><th className="text-right">Sem acompanhamento recente</th><th className="text-right">Próximas ações vencidas</th></tr></thead>
                <tbody>
                  {(j.por_etapa ?? []).map((e) => (
                    <tr key={e.id}><td>{e.ordem}. {e.nome}</td><td className="text-right tabular-nums">{e.total}</td>
                      <td className="text-right tabular-nums">{e.dias_medios_na_etapa === null ? "—" : `${f.numero(e.dias_medios_na_etapa)} dias`}</td>
                      <td className="text-right tabular-nums">{e.sem_acompanhamento_recente}</td><td className="text-right tabular-nums">{e.acoes_vencidas}</td></tr>
                  ))}
                  <tr><td className="text-tinta-fraca">Sem etapa definida</td><td className="text-right tabular-nums">{j.sem_etapa ?? 0}</td><td /><td /><td /></tr>
                </tbody>
              </table>
            </div>
            <p className="border-t border-linha px-5 py-3 text-xs text-tinta-fraca">
              Tempo médio: dias desde a entrada na etapa atual. “Sem acompanhamento recente”: nenhum registro de acompanhamento nos últimos {dias} dias — é um sinal para contato, não uma avaliação da jovem.
            </p>
          </Cartao>
          <Cartao titulo={`Jovens (${lista?.length ?? 0})`}>
            <div className="overflow-x-auto">
              <table className="tabela">
                <thead><tr><th>Nome</th><th>Etapa</th><th>Desde</th><th>Responsável</th><th>Último acompanhamento</th><th>Próxima ação</th></tr></thead>
                <tbody>{(lista ?? []).map((a) => (
                  <tr key={a.id}>
                    <td><Link href={`/associadas/${a.id}`} className="font-medium hover:text-rosa-700">{a.nome_preferencia || a.nome_completo}</Link></td>
                    <td>{etapas.find((e) => e.id === a.etapa_id)?.nome ?? "—"}</td>
                    <td className="tabular-nums">{f.data(a.etapa_desde)}</td>
                    <td>{(a.membros_equipe as unknown as { nome: string } | null)?.nome ?? <Selo tom="ambar">Sem responsável</Selo>}</td>
                    <td className="tabular-nums">{a.ultimo_acompanhamento_em ? f.data(a.ultimo_acompanhamento_em) : <span className="text-tinta-fraca">Nenhum</span>}</td>
                    <td className="text-tinta-suave">{a.proxima_acao ?? "—"}{a.proxima_acao_em && <span className={a.proxima_acao_em < hoje ? "text-vermelho-700" : ""}> · {f.data(a.proxima_acao_em)}</span>}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </Cartao>
        </div>
      )}
      {(lista?.length ?? 0) >= 500 && <div className="mt-4"><Aviso tom="ambar">Exibindo as 500 primeiras jovens. Use os filtros para refinar.</Aviso></div>}
    </>
  );
}
