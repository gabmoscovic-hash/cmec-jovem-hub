import type { Metadata } from "next";
import Link from "next/link";
import { Megaphone } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { eGestao, podeEditarMarketing } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesEventos, opcoesMembros, opcoesProjetos } from "@/lib/dados";
import * as f from "@/lib/formato";
import { CANAL, CONTEUDO_STATUS, opcoes, rotulo } from "@/lib/rotulos";
import { Aviso, CabecalhoPagina, Cartao, Definicoes, Selo, Vazio } from "@/components/ui/basicos";
import { Expansivel, Formulario, type CampoDef } from "@/components/ui/formulario";
import { Filtros, param, termoSeguro, type Params } from "@/components/ui/listas";
import { SeletorRapido } from "@/components/ui/seletor-rapido";
import { mudarStatusConteudo, salvarConteudo } from "@/app/acoes/institucional";

export const metadata: Metadata = { title: "Comunicação" };

export default async function Comunicacao({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao();
  const sp = await searchParams;
  const edita = podeEditarMarketing(sessao);
  const s = await criarClienteServidor();
  let q = s.from("conteudos").select("id, titulo, canal, formato, status, data_planejada, link_publicacao, membros_equipe(nome), projetos(nome)");
  if (param(sp, "q")) q = q.ilike("titulo", `%${termoSeguro(param(sp, "q")!)}%`);
  if (param(sp, "canal")) q = q.eq("canal", param(sp, "canal")!);
  if (param(sp, "status")) q = q.eq("status", param(sp, "status")!);
  if (param(sp, "mes")) q = q.gte("data_planejada", `${param(sp, "mes")}-01`).lte("data_planejada", `${param(sp, "mes")}-31`);
  const idSel = param(sp, "id");
  const [{ data }, membros, projetos, eventos, sel, hist] = await Promise.all([
    q.order("data_planejada", { ascending: true, nullsFirst: false }).limit(300),
    opcoesMembros(), opcoesProjetos(), opcoesEventos(),
    idSel ? s.from("conteudos").select("*").eq("id", idSel).maybeSingle() : Promise.resolve({ data: null }),
    idSel && eGestao(sessao) ? s.from("auditoria").select("id, campos_alterados, created_at, acao").eq("tabela", "conteudos").eq("registro_id", idSel).order("created_at", { ascending: false }).limit(15) : Promise.resolve({ data: null }),
  ]);
  const campos: CampoDef[] = [
    { nome: "id", rotulo: "", tipo: "oculto" },
    { nome: "titulo", rotulo: "Título do conteúdo", obrigatorio: true, inteira: true },
    { nome: "canal", rotulo: "Canal", tipo: "select", opcoes: opcoes.canal, semVazio: true },
    { nome: "formato", rotulo: "Formato", placeholder: "Carrossel, reels, artigo…" },
    { nome: "status", rotulo: "Status", tipo: "select", opcoes: opcoes.conteudoStatus, semVazio: true, ajuda: "“Publicado” é registro manual — o sistema não publica nos canais." },
    { nome: "data_planejada", rotulo: "Data planejada", tipo: "data" },
    { nome: "responsavel_id", rotulo: "Responsável", tipo: "select", opcoes: membros },
    { nome: "publico_alvo", rotulo: "Público-alvo" },
    { nome: "projeto_id", rotulo: "Projeto", tipo: "select", opcoes: projetos },
    { nome: "evento_id", rotulo: "Evento", tipo: "select", opcoes: eventos },
    { nome: "objetivo", rotulo: "Objetivo", tipo: "textarea" },
    { nome: "texto", rotulo: "Texto", tipo: "textarea" },
    { nome: "link_material", rotulo: "Link do arquivo ou material", tipo: "url" },
    { nome: "link_publicacao", rotulo: "Link da publicação final", tipo: "url" },
    { nome: "resultados", rotulo: "Resultados (registro manual)", tipo: "textarea", ajuda: "Ex.: alcance e interações informados pela plataforma." },
    { nome: "observacoes", rotulo: "Observações", tipo: "textarea" },
  ];
  const meses = new Map<string, NonNullable<typeof data>>();
  for (const c of data ?? []) { const m = c.data_planejada?.slice(0, 7) ?? "sem-data"; meses.set(m, [...(meses.get(m) ?? []), c]); }
  const c = sel.data;

  return (
    <>
      <CabecalhoPagina titulo="Comunicação" descricao="Calendário editorial das redes sociais, comunidade e canais institucionais. O Hub registra o planejamento; não há publicação automática configurada." />
      {c && (
        <Cartao className="mb-6 border-rosa-200" titulo={c.titulo} acao={<Link href="/comunicacao" className="text-sm text-tinta-suave hover:underline">Fechar</Link>}>
          {param(sp, "salvo") && <div className="px-5 pt-4"><Aviso tom="verde">Conteúdo salvo.</Aviso></div>}
          <Definicoes itens={[["Canal", rotulo(CANAL, c.canal)], ["Status", rotulo(CONTEUDO_STATUS, c.status)], ["Data planejada", f.data(c.data_planejada)], ["Formato", c.formato ?? "—"],
            ["Objetivo", c.objetivo ?? "—"], ["Texto", c.texto ?? "—"], ["Material", c.link_material ?? "—"], ["Publicação", c.link_publicacao ?? "—"], ["Resultados", c.resultados ?? "—"]]} />
          {hist.data && hist.data.length > 0 && <div className="border-t border-linha px-5 py-3 text-xs text-tinta-suave"><p className="mb-1 font-semibold">Histórico de revisões</p>
            {hist.data.map((h) => <p key={h.id}>{f.dataHora(h.created_at)} · {h.acao === "INSERT" ? "criado" : h.campos_alterados.join(", ")}</p>)}</div>}
          {edita && <div className="border-t border-linha"><Expansivel rotulo="Editar conteúdo"><Formulario acao={salvarConteudo} campos={campos} valores={c} /></Expansivel></div>}
        </Cartao>
      )}
      <Cartao>
        <Filtros base="/comunicacao" params={sp} filtros={[
          { nome: "q", rotulo: "Buscar", tipo: "busca", placeholder: "Título" },
          { nome: "canal", rotulo: "Canal", tipo: "select", opcoes: opcoes.canal },
          { nome: "status", rotulo: "Status", tipo: "select", opcoes: opcoes.conteudoStatus },
          { nome: "mes", rotulo: "Mês (AAAA-MM)", tipo: "texto" },
        ]} />
        {!data?.length ? <Vazio icone={Megaphone} titulo="Nenhum conteúdo planejado" /> : (
          <div className="divide-y divide-linha">
            {[...meses.entries()].map(([mes, itens]) => (
              <section key={mes}>
                <h2 className="bg-fundo px-5 py-2 text-xs font-semibold uppercase tracking-wide text-tinta-fraca">{mes === "sem-data" ? "Sem data definida" : new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${mes}-15T12:00:00Z`))}</h2>
                <ul className="divide-y divide-linha">{itens.map((x) => (
                  <li key={x.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <span className="w-12 text-sm font-semibold tabular-nums">{x.data_planejada ? f.data(x.data_planejada).slice(0, 5) : "—"}</span>
                    <div className="min-w-0 flex-1">
                      <Link href={`/comunicacao?id=${x.id}`} className="text-sm font-medium hover:text-rosa-700">{x.titulo}</Link>
                      <p className="text-xs text-tinta-fraca">{rotulo(CANAL, x.canal)}{x.formato && ` · ${x.formato}`} · {(x.membros_equipe as unknown as { nome: string } | null)?.nome ?? "sem responsável"}{(x.projetos as unknown as { nome: string } | null)?.nome && ` · ${(x.projetos as unknown as { nome: string }).nome}`}</p>
                    </div>
                    {edita ? <SeletorRapido acao={mudarStatusConteudo} nome="status" rotulo="Status editorial" opcoes={opcoes.conteudoStatus} valor={x.status} campos={{ id: x.id }} /> : <Selo valor={x.status}>{rotulo(CONTEUDO_STATUS, x.status)}</Selo>}
                  </li>
                ))}</ul>
              </section>
            ))}
          </div>
        )}
      </Cartao>
      {edita && <div className="mt-6"><Expansivel rotulo="+ Planejar conteúdo"><Formulario acao={salvarConteudo} campos={campos} resetarAoSucesso valores={{ canal: "instagram", status: "ideia", responsavel_id: sessao.membroId }} enviar="Adicionar ao calendário" /></Expansivel></div>}
    </>
  );
}
