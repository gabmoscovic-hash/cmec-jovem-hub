import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";
import { carregarRelatorio, DEFINICOES } from "@/lib/consultas/relatorios";
import * as f from "@/lib/formato";
import { periodoValido } from "@/lib/regras";
import { PARCERIA_ETAPA, PROJETO_STATUS, TAREFA_STATUS } from "@/lib/rotulos";
import { CabecalhoPagina, Cartao, LinkBotao, Metrica } from "@/components/ui/basicos";
import { GraficoBarras } from "@/components/graficos";
import { param, type Params } from "@/components/ui/listas";

export const metadata: Metadata = { title: "Indicadores" };

export default async function Relatorios({ searchParams }: { searchParams: Promise<Params> }) {
  await exigirSessao();
  const sp = await searchParams;
  const { inicio, fim } = periodoValido(param(sp, "inicio"), param(sp, "fim"));
  const supabase = await criarClienteServidor();
  const [r, redes] = await Promise.all([
    carregarRelatorio(inicio, fim),
    supabase.from("redes_registros").select("rede, mes, seguidores").order("mes", { ascending: false }),
  ]);
  const ultimaRede = (rede: string) => (redes.data ?? []).find((x) => x.rede === rede);
  const p = r.painel; const o = r.oper; const j = r.jornada;
  const qs = `inicio=${inicio}&fim=${fim}`;
  const dim = (d: string, max = 10) => r.dist.filter((x) => x.dimensao === d).sort((a, b) => b.total - a.total).slice(0, max).map((x) => ({ rotulo: x.categoria, valor: x.total }));
  const mapa = (m: Record<string, number> | undefined, rot: Record<string, string>) => Object.entries(rot).map(([k, v]) => ({ rotulo: v, valor: Number(m?.[k] ?? 0) }));

  return (
    <>
      <CabecalhoPagina titulo="Indicadores e relatórios" descricao="Indicadores calculados a partir dos registros do Hub, com definições explícitas. Nenhum valor é estimado."
        acoes={<>
          <a href={`/relatorios/exportar?${qs}`} className="inline-flex items-center gap-2 rounded-lg border border-linha-forte bg-superficie px-3.5 py-2 text-sm font-medium hover:bg-rosa-50"><Download className="size-4" aria-hidden />Exportar CSV</a>
          <LinkBotao href={`/relatorios/executivo?${qs}`} icone={FileText}>Relatório executivo</LinkBotao>
        </>} />

      <form method="get" className="mb-6 flex flex-wrap items-end gap-3" aria-label="Período">
        <div><label htmlFor="inicio" className="block text-xs text-tinta-fraca">Período de</label><input id="inicio" name="inicio" type="date" defaultValue={inicio} className="campo py-1.5 text-sm" /></div>
        <div><label htmlFor="fim" className="block text-xs text-tinta-fraca">até</label><input id="fim" name="fim" type="date" defaultValue={fim} className="campo py-1.5 text-sm" /></div>
        <button className="rounded-lg border border-linha-forte bg-superficie px-3 py-1.5 text-sm hover:bg-rosa-50">Aplicar</button>
        <span className="pb-2 text-xs text-tinta-fraca">Indicadores “no período” usam {f.data(inicio)} a {f.data(fim)}; os demais refletem a situação atual.</span>
      </form>
      {r.erro && <p className="mb-4 rounded-lg bg-vermelho-50 px-3 py-2 text-sm text-vermelho-700">Parte dos indicadores não pôde ser calculada.</p>}

      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-tinta-fraca">Redes sociais · @cmecjovemsp</h2>
        <Link href="/redes-sociais" className="text-sm text-rosa-700 hover:underline">Ver histórico</Link>
      </div>
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {([["instagram", "Instagram"], ["tiktok", "TikTok"], ["linkedin", "LinkedIn"]] as const).map(([k, nome]) => {
          const u = ultimaRede(k);
          return <Metrica key={k} rotulo={`${nome} · seguidores`} valor={u?.seguidores != null ? f.numero(u.seguidores) : "—"} detalhe={u ? `registro de ${f.mesAno(u.mes)}` : "ainda sem registro"} href="/redes-sociais" />;
        })}
      </div>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-tinta-fraca">Alcance</h2>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metrica rotulo="Associadas cadastradas" valor={f.numero(p.associadas_cadastradas ?? 0)} detalhe="situação atual" />
        <Metrica rotulo="Associadas ativas" valor={f.numero(p.associadas_ativas ?? 0)} detalhe="situação atual" />
        <Metrica rotulo="Novas no período" valor={f.numero(p.novas_no_periodo ?? 0)} />
        <Metrica rotulo="Participantes únicas" valor={f.numero(p.participantes_unicas ?? 0)} detalhe={`${f.numero(p.participacoes ?? 0)} participações no período`} />
      </div>
      <Cartao className="mb-6" titulo="Distribuição do público (cadastros não arquivados)">
        <div className="grid gap-6 p-5 md:grid-cols-2 xl:grid-cols-4">
          <GraficoBarras titulo="Por status" unidade="associadas" dados={dim("status")} horizontal />
          <GraficoBarras titulo="Por cidade (10 maiores)" unidade="associadas" dados={dim("cidade")} horizontal />
          <GraficoBarras titulo="Por faixa etária (calculada)" unidade="associadas" dados={dim("faixa_etaria")} horizontal />
          <GraficoBarras titulo="Por instituição (10 maiores)" unidade="associadas" dados={dim("instituicao")} horizontal />
        </div>
      </Cartao>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-tinta-fraca">Participação e evolução</h2>
      <Cartao className="mb-6" titulo="Últimos 12 meses">
        <div className="grid gap-6 p-5 md:grid-cols-2 xl:grid-cols-4">
          <GraficoBarras titulo="Novas associadas" unidade="associadas" dados={r.series.map((x) => ({ rotulo: f.mesAno(x.mes), valor: x.novas_associadas }))} />
          <GraficoBarras titulo="Participações em eventos" unidade="participações" dados={r.series.map((x) => ({ rotulo: f.mesAno(x.mes), valor: x.participacoes }))} />
          <GraficoBarras titulo="Participantes únicas por mês" unidade="pessoas" dados={r.series.map((x) => ({ rotulo: f.mesAno(x.mes), valor: x.participantes_unicas }))} />
          <GraficoBarras titulo="Eventos realizados" unidade="eventos" dados={r.series.map((x) => ({ rotulo: f.mesAno(x.mes), valor: x.eventos_realizados }))} />
        </div>
      </Cartao>
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Cartao titulo="Participação por projeto">
          {!(o.participacao_por_projeto ?? []).length ? <p className="p-5 text-sm text-tinta-fraca">Sem projetos.</p> : (
            <table className="tabela"><thead><tr><th>Projeto</th><th className="text-right">Participantes vinculadas</th><th className="text-right">Presentes únicas no período</th></tr></thead>
              <tbody>{o.participacao_por_projeto.map((x) => <tr key={x.nome}><td>{x.nome}</td><td className="text-right tabular-nums">{x.participantes_vinculadas}</td><td className="text-right tabular-nums">{x.presentes_unicas_periodo}</td></tr>)}</tbody></table>
          )}
        </Cartao>
        <Cartao titulo="Eventos no período">
          {!r.eventos.length ? <p className="p-5 text-sm text-tinta-fraca">Nenhum evento no período.</p> : (
            <table className="tabela"><thead><tr><th>Evento</th><th>Data</th><th className="text-right">Inscritas</th><th className="text-right">Presentes</th><th className="text-right">Externas</th></tr></thead>
              <tbody>{r.eventos.map((e) => <tr key={e.id}><td><Link href={`/eventos/${e.id}`} className="hover:text-rosa-700">{e.nome}</Link></td><td className="tabular-nums">{f.data(e.inicio)}</td>
                <td className="text-right tabular-nums">{e.inscritas}</td><td className="text-right tabular-nums">{e.presentes}</td><td className="text-right tabular-nums">{e.participantes_externos ?? "—"}</td></tr>)}</tbody></table>
          )}
        </Cartao>
      </div>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-tinta-fraca">Operação</h2>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metrica rotulo="Projetos concluídos no período" valor={o.projetos_concluidos_periodo ?? 0} />
        <Metrica rotulo="Entregas concluídas no período" valor={o.entregas_concluidas_periodo ?? 0} />
        <Metrica rotulo="Tarefas atrasadas" valor={o.tarefas_atrasadas ?? 0} alerta={(o.tarefas_atrasadas ?? 0) > 0} href="/tarefas?situacao=atrasadas" />
        <Metrica rotulo="Eventos realizados no período" valor={o.eventos_realizados_periodo ?? 0} />
        <Metrica rotulo="Parcerias em negociação" valor={o.parcerias_em_negociacao ?? 0} detalhe={`${o.parcerias_confirmadas ?? 0} confirmadas`} />
        <Metrica rotulo="Oportunidades vigentes" valor={o.oportunidades_vigentes ?? 0} detalhe={`${o.oportunidades_cadastradas_periodo ?? 0} publicadas no período`} />
        <Metrica rotulo="Conteúdos publicados" valor={o.conteudos_publicados_periodo ?? 0} detalhe="data planejada no período" />
        <Metrica rotulo="Trilhas: conclusões" valor={o.conclusoes_trilhas ?? 0} detalhe={`${o.inscricoes_trilhas ?? 0} inscrições`} />
      </div>
      <Cartao className="mb-6" titulo="Situação atual">
        <div className="grid gap-6 p-5 md:grid-cols-3">
          <GraficoBarras titulo="Projetos por status" unidade="projetos" dados={mapa(o.projetos_por_status, PROJETO_STATUS)} horizontal />
          <GraficoBarras titulo="Tarefas por status" unidade="tarefas" dados={mapa(o.tarefas_por_status, TAREFA_STATUS)} horizontal />
          <GraficoBarras titulo="Parcerias por etapa" unidade="organizações" dados={mapa(o.parcerias_por_etapa, PARCERIA_ETAPA)} horizontal />
        </div>
      </Cartao>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-tinta-fraca">Jornada e desenvolvimento</h2>
      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <Cartao titulo="Jovens por etapa" className="lg:col-span-2">
          <div className="p-5"><GraficoBarras titulo="Situação atual (não arquivadas)" unidade="jovens" horizontal dados={[...(j.por_etapa ?? []).map((e) => ({ rotulo: `${e.ordem}. ${e.nome}`, valor: Number(e.total) })), { rotulo: "Sem etapa", valor: Number(j.sem_etapa ?? 0) }]} /></div>
        </Cartao>
        <Cartao titulo="No período">
          <dl className="space-y-3 p-5 text-sm">
            {[["Ingressaram", j.ingressaram], ["Avançaram de etapa", j.avancaram], ["Movimentações registradas", j.movimentacoes], ["Em capacitações (total)", j.em_capacitacoes],
              ["Concluíram capacitações (total)", j.concluiram_capacitacoes], ["Com responsabilidades em projetos", j.com_responsabilidades]].map(([k, v]) => (
              <div key={k as string} className="flex justify-between"><dt className="text-tinta-suave">{k}</dt><dd className="font-semibold tabular-nums">{f.numero((v as number) ?? 0)}</dd></div>
            ))}
          </dl>
          <p className="border-t border-linha px-5 py-3 text-xs text-tinta-fraca">Os registros mostram participação e progressão, sem afirmar causalidade entre atividades e resultados de desenvolvimento.</p>
        </Cartao>
      </div>

      <Cartao titulo="Definições dos indicadores">
        <dl className="grid gap-x-6 gap-y-3 p-5 sm:grid-cols-2">{DEFINICOES.map(([k, v]) => <div key={k}><dt className="text-sm font-medium">{k}</dt><dd className="text-sm text-tinta-suave">{v}</dd></div>)}</dl>
      </Cartao>
    </>
  );
}
