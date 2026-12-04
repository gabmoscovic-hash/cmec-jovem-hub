import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { carregarRelatorio, DEFINICOES } from "@/lib/consultas/relatorios";
import { configuracao } from "@/lib/dados";
import { criarClienteServidor } from "@/lib/supabase/server";
import * as f from "@/lib/formato";
import { periodoValido } from "@/lib/regras";
import { PROJETO_STATUS, rotulo } from "@/lib/rotulos";
import { BotaoImprimir } from "@/components/botao-imprimir";
import { param, type Params } from "@/components/ui/listas";

export const metadata: Metadata = { title: "Relatório executivo" };

function Linha({ k, v }: { k: string; v: number | string | undefined }) {
  return <tr><td className="py-1.5 pr-4 text-tinta-suave">{k}</td><td className="py-1.5 text-right font-semibold tabular-nums">{typeof v === "number" || v === undefined ? f.numero(v ?? 0) : v}</td></tr>;
}

export default async function RelatorioExecutivo({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao();
  const sp = await searchParams;
  const { inicio, fim } = periodoValido(param(sp, "inicio"), param(sp, "fim"));
  const [r, nome] = await Promise.all([carregarRelatorio(inicio, fim), configuracao<string>("nome_nucleo", "CMEC Jovem — Estado de São Paulo")]);
  const s = await criarClienteServidor();
  const { data: projetos } = await s.from("v_projetos").select("nome, status, progresso_calculado, responsavel_nome, entregas_obrigatorias_pendentes").is("arquivado_em", null).order("nome");
  const p = r.painel; const o = r.oper; const j = r.jornada;
  const ausentes: string[] = [];
  if (!p.associadas_cadastradas) ausentes.push("Não há associadas cadastradas no sistema; indicadores de alcance aparecem zerados.");
  if (!r.eventos.length) ausentes.push("Nenhum evento registrado no período.");
  if ((r.dist.find((d) => d.dimensao === "faixa_etaria" && d.categoria === "Não informada")?.total ?? 0) > 0) ausentes.push("Há cadastros sem data de nascimento: a distribuição por faixa etária é parcial.");
  if ((projetos ?? []).some((x) => x.progresso_calculado === null)) ausentes.push("Projetos sem tarefas cadastradas não têm progresso calculado.");

  return (
    <article className="mx-auto max-w-3xl rounded-xl border border-linha bg-superficie p-8 print:border-0 print:p-0">
      <div className="nao-imprimir mb-6 flex justify-end"><BotaoImprimir /></div>
      <header className="border-b-2 border-rosa-500 pb-4">
        <p className="text-xs font-medium uppercase tracking-wider text-rosa-700">Relatório executivo</p>
        <h1 className="mt-1 text-2xl font-semibold">{nome}</h1>
        <p className="mt-1 text-sm text-tinta-suave">Núcleo Jovem do Conselho da Mulher Empreendedora e da Cultura · vinculado ao CMEC Mulher</p>
        <p className="mt-3 text-sm">Período analisado: <strong>{f.data(inicio)} a {f.data(fim)}</strong> · Gerado em {f.dataHora(new Date().toISOString())} por {sessao.nome}</p>
      </header>

      <section className="mt-6">
        <h2 className="mb-2 font-semibold">1. Alcance e participação</h2>
        <table className="w-full text-sm"><tbody>
          <Linha k="Associadas cadastradas (situação atual)" v={p.associadas_cadastradas} /><Linha k="Associadas ativas (situação atual)" v={p.associadas_ativas} />
          <Linha k="Novas associadas no período" v={p.novas_no_periodo} /><Linha k="Participações em eventos no período" v={p.participacoes} />
          <Linha k="Participantes únicas no período" v={p.participantes_unicas} /><Linha k="Eventos realizados no período" v={o.eventos_realizados_periodo} />
        </tbody></table>
      </section>

      <section className="mt-6">
        <h2 className="mb-2 font-semibold">2. Projetos e execução</h2>
        <table className="w-full text-sm"><thead><tr className="border-b border-linha text-left text-xs text-tinta-fraca"><th className="py-1">Projeto</th><th>Status</th><th>Responsável</th><th className="text-right">Progresso calculado</th></tr></thead>
          <tbody>{(projetos ?? []).map((x) => <tr key={x.nome} className="border-b border-linha/60"><td className="py-1.5">{x.nome}</td><td>{rotulo(PROJETO_STATUS, x.status)}</td><td>{x.responsavel_nome ?? "—"}</td>
            <td className="text-right tabular-nums">{x.progresso_calculado === null ? "—" : `${x.progresso_calculado}%`}{x.entregas_obrigatorias_pendentes > 0 && <span className="text-xs text-tinta-fraca"> ({x.entregas_obrigatorias_pendentes} entrega(s) pendente(s))</span>}</td></tr>)}</tbody></table>
        <table className="mt-3 w-full text-sm"><tbody>
          <Linha k="Projetos concluídos no período" v={o.projetos_concluidos_periodo} /><Linha k="Entregas concluídas no período" v={o.entregas_concluidas_periodo} /><Linha k="Tarefas atrasadas hoje" v={o.tarefas_atrasadas} />
        </tbody></table>
      </section>

      <section className="mt-6">
        <h2 className="mb-2 font-semibold">3. Jornada e desenvolvimento</h2>
        <table className="w-full text-sm"><tbody>
          {(j.por_etapa ?? []).map((e) => <Linha key={e.id} k={`Na etapa ${e.ordem}. ${e.nome}`} v={Number(e.total)} />)}
          <Linha k="Avançaram de etapa no período (pessoas)" v={j.avancaram} /><Linha k="Inscrições em trilhas (total)" v={o.inscricoes_trilhas} />
          <Linha k="Conclusões de trilhas (total)" v={o.conclusoes_trilhas} /><Linha k="Com responsabilidades em projetos" v={j.com_responsabilidades} />
        </tbody></table>
      </section>

      <section className="mt-6">
        <h2 className="mb-2 font-semibold">4. Relacionamento institucional e comunicação</h2>
        <table className="w-full text-sm"><tbody>
          <Linha k="Parcerias confirmadas (com registro)" v={o.parcerias_confirmadas} /><Linha k="Parcerias em negociação" v={o.parcerias_em_negociacao} />
          <Linha k="Oportunidades vigentes" v={o.oportunidades_vigentes} /><Linha k="Conteúdos publicados no período" v={o.conteudos_publicados_periodo} />
        </tbody></table>
      </section>

      <section className="mt-6 quebra-pagina">
        <h2 className="mb-2 font-semibold">5. Observações sobre os dados</h2>
        {ausentes.length ? <ul className="list-disc space-y-1 pl-5 text-sm text-tinta-suave">{ausentes.map((a) => <li key={a}>{a}</li>)}</ul> : <p className="text-sm text-tinta-suave">Sem lacunas identificadas automaticamente.</p>}
        <p className="mt-2 text-sm text-tinta-suave">Todos os números foram calculados a partir dos registros do CMEC Jovem Hub na data de geração; não há estimativas. O relatório não contém dados pessoais nem identifica individualmente participantes menores de idade.</p>
      </section>

      <section className="mt-6">
        <h2 className="mb-2 font-semibold">6. Definições</h2>
        <dl className="space-y-1.5 text-xs">{DEFINICOES.map(([k, v]) => <div key={k}><dt className="inline font-semibold">{k}: </dt><dd className="inline text-tinta-suave">{v}</dd></div>)}</dl>
      </section>
    </article>
  );
}
