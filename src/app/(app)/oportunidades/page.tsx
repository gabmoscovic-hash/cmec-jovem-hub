import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { podeVerAssociadas, podeEditarParcerias } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesAssociadas } from "@/lib/dados";
import * as f from "@/lib/formato";
import { hojeISO } from "@/lib/regras";
import { OPORTUNIDADE_CATEGORIA, OPORTUNIDADE_STATUS, opcoes, rotulo } from "@/lib/rotulos";
import { Aviso, CabecalhoPagina, Cartao, Definicoes, Selo, Vazio } from "@/components/ui/basicos";
import { Expansivel, Formulario, type CampoDef } from "@/components/ui/formulario";
import { Filtros, Paginacao, paginaAtual, param, termoSeguro, type Params } from "@/components/ui/listas";
import { SeletorRapido } from "@/components/ui/seletor-rapido";
import { encaminharOportunidade, registrarInteresse, salvarOportunidade } from "@/app/acoes/institucional";

export const metadata: Metadata = { title: "Oportunidades" };

const campos: CampoDef[] = [
  { nome: "id", rotulo: "", tipo: "oculto" },
  { nome: "titulo", rotulo: "Título", obrigatorio: true, inteira: true },
  { nome: "categoria", rotulo: "Categoria", tipo: "select", opcoes: opcoes.oportunidadeCategoria, semVazio: true },
  { nome: "status", rotulo: "Status", tipo: "select", opcoes: opcoes.oportunidadeStatus, semVazio: true },
  { nome: "organizacao", rotulo: "Organização responsável" },
  { nome: "link", rotulo: "Link externo", tipo: "url", ajuda: "Cadastrado manualmente; não há integração automática." },
  { nome: "publicada_em", rotulo: "Data de publicação", tipo: "data" },
  { nome: "prazo", rotulo: "Prazo", tipo: "data" },
  { nome: "publico_elegivel", rotulo: "Público elegível", inteira: true },
  { nome: "descricao", rotulo: "Descrição", tipo: "textarea" },
  { nome: "criterios_elegibilidade", rotulo: "Critérios de elegibilidade", tipo: "textarea" },
  { nome: "observacoes", rotulo: "Observações", tipo: "textarea" },
];

export default async function Oportunidades({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao();
  const sp = await searchParams;
  const edita = podeEditarParcerias(sessao);
  const s = await criarClienteServidor();
  let q = s.from("v_oportunidades").select("id, titulo, categoria, organizacao, prazo, status, situacao_atual, encaminhamentos, publicada_em", { count: "exact" });
  if (param(sp, "q")) q = q.ilike("titulo", `%${termoSeguro(param(sp, "q")!)}%`);
  if (param(sp, "categoria")) q = q.eq("categoria", param(sp, "categoria")!);
  const sit = param(sp, "situacao") ?? "vigentes";
  if (sit === "vigentes") q = q.eq("situacao_atual", "aberta");
  else if (sit !== "todas") q = q.eq("situacao_atual", sit);
  const { de, ate } = paginaAtual(sp);
  const idSel = param(sp, "id");
  const [{ data, count }, sel, encs, associadas] = await Promise.all([
    q.order("prazo", { ascending: true, nullsFirst: false }).range(de, ate),
    idSel ? s.from("v_oportunidades").select("*").eq("id", idSel).maybeSingle() : Promise.resolve({ data: null }),
    idSel && podeVerAssociadas(sessao) ? s.from("oportunidade_encaminhamentos").select("associada_id, encaminhada_em, manifestou_interesse, associadas(nome_completo, nome_preferencia)").eq("oportunidade_id", idSel) : Promise.resolve({ data: null }),
    idSel && edita ? opcoesAssociadas() : Promise.resolve([]),
  ]);
  const o = sel.data;
  const hoje = hojeISO();

  return (
    <>
      <CabecalhoPagina titulo="Oportunidades" descricao="Eventos, cursos, mentorias, programas e processos seletivos relevantes para as jovens. Oportunidades com prazo vencido não aparecem como vigentes." />
      {o && (
        <Cartao className="mb-6 border-rosa-200" titulo={o.titulo} acao={<Link href="/oportunidades" className="text-sm text-tinta-suave hover:underline">Fechar</Link>}>
          {param(sp, "salvo") && <div className="px-5 pt-4"><Aviso tom="verde">Oportunidade salva.</Aviso></div>}
          <Definicoes itens={[["Situação", <Selo key="s" valor={o.situacao_atual}>{rotulo(OPORTUNIDADE_STATUS, o.situacao_atual)}</Selo>], ["Categoria", rotulo(OPORTUNIDADE_CATEGORIA, o.categoria)],
            ["Organização", o.organizacao ?? "—"], ["Prazo", f.data(o.prazo)], ["Publicada em", f.data(o.publicada_em)],
            ["Link", o.link ? <a key="l" href={o.link} target="_blank" rel="noopener noreferrer" className="break-all text-rosa-700 hover:underline">{o.link}</a> : "—"],
            ["Público elegível", o.publico_elegivel ?? "—"], ["Critérios", o.criterios_elegibilidade ?? "—"], ["Descrição", o.descricao ?? "—"], ["Observações", o.observacoes ?? "—"]]} />
          {encs.data && (
            <div className="border-t border-linha p-5">
              <h3 className="mb-2 text-[13px] font-semibold text-tinta-suave">Encaminhada para</h3>
              {!encs.data.length ? <p className="text-sm text-tinta-fraca">Ainda não encaminhada.</p> : (
                <ul className="space-y-2 text-sm">{encs.data.map((e) => {
                  const a = e.associadas as unknown as { nome_completo: string; nome_preferencia: string | null };
                  return <li key={e.associada_id} className="flex flex-wrap items-center gap-3"><Link href={`/associadas/${e.associada_id}`} className="hover:text-rosa-700">{a.nome_preferencia || a.nome_completo}</Link>
                    <span className="text-xs text-tinta-fraca">{f.data(e.encaminhada_em)}</span>
                    {edita && <SeletorRapido acao={registrarInteresse} nome="interesse" rotulo="Manifestou interesse?" valor={e.manifestou_interesse === null ? "" : e.manifestou_interesse ? "sim" : "nao"}
                      opcoes={[{ valor: "sim", rotulo: "Manifestou interesse" }, { valor: "nao", rotulo: "Sem interesse" }]} campos={{ oportunidade_id: o.id, associada_id: e.associada_id }} />}</li>;
                })}</ul>
              )}
              {edita && <Formulario compacto acao={encaminharOportunidade} resetarAoSucesso enviar="Registrar encaminhamento" colunas={1} campos={[
                { nome: "oportunidade_id", rotulo: "", tipo: "oculto" },
                { nome: "associadas", rotulo: "Encaminhar para", tipo: "multiselect", opcoes: associadas.filter((x) => !encs.data!.some((e) => e.associada_id === x.valor)) },
              ]} valores={{ oportunidade_id: o.id }} />}
            </div>
          )}
          {edita && <div className="border-t border-linha"><Expansivel rotulo="Editar oportunidade"><Formulario acao={salvarOportunidade} campos={campos} valores={o} /></Expansivel></div>}
        </Cartao>
      )}

      <Cartao>
        <Filtros base="/oportunidades" params={sp} filtros={[
          { nome: "q", rotulo: "Buscar", tipo: "busca", placeholder: "Título" },
          { nome: "categoria", rotulo: "Categoria", tipo: "select", opcoes: opcoes.oportunidadeCategoria },
          { nome: "situacao", rotulo: "Situação", tipo: "select", opcoes: [{ valor: "todas", rotulo: "Todas" }, { valor: "prazo_encerrado", rotulo: "Prazo encerrado" }, { valor: "rascunho", rotulo: "Rascunho" }, { valor: "encerrada", rotulo: "Encerrada" }, { valor: "cancelada", rotulo: "Cancelada" }] },
        ]} />
        {!data?.length ? <Vazio icone={Sparkles} titulo={sit === "vigentes" ? "Nenhuma oportunidade vigente" : "Nenhuma oportunidade encontrada"} /> : (
          <div className="overflow-x-auto"><table className="tabela">
            <thead><tr><th>Oportunidade</th><th>Categoria</th><th>Prazo</th><th>Situação</th><th className="text-right">Encaminhamentos</th></tr></thead>
            <tbody>{data.map((x) => (
              <tr key={x.id}>
                <td><Link href={`/oportunidades?id=${x.id}`} className="font-medium hover:text-rosa-700">{x.titulo}</Link>{x.organizacao && <p className="text-xs text-tinta-fraca">{x.organizacao}</p>}</td>
                <td className="text-tinta-suave">{rotulo(OPORTUNIDADE_CATEGORIA, x.categoria)}</td>
                <td className="tabular-nums">{f.data(x.prazo)}</td>
                <td><Selo valor={x.situacao_atual}>{rotulo(OPORTUNIDADE_STATUS, x.situacao_atual)}</Selo></td>
                <td className="text-right tabular-nums">{x.encaminhamentos}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        <Paginacao base="/oportunidades" params={sp} total={count ?? 0} />
      </Cartao>
      {edita && <div id="nova-oportunidade" className="mt-6 scroll-mt-20"><Expansivel rotulo="+ Publicar oportunidade" aberto={Boolean(param(sp, "nova"))}>
        <Formulario acao={salvarOportunidade} campos={campos} resetarAoSucesso valores={{ status: "aberta", categoria: "outro", publicada_em: hoje }} enviar="Cadastrar" />
      </Expansivel></div>}
    </>
  );
}
