import type { Metadata } from "next";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { podeEditarParcerias, podeVerAssociadas } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesMembros } from "@/lib/dados";
import { CIDADES_SP } from "@/lib/cidades-sp";
import { CIDADE_STATUS, opcoes, rotulo } from "@/lib/rotulos";
import { CabecalhoPagina, Cartao, Metrica, Selo, Vazio } from "@/components/ui/basicos";
import { BotaoAcao, Expansivel, Formulario, type CampoDef } from "@/components/ui/formulario";
import { param, termoSeguro, type Params } from "@/components/ui/listas";
import { excluirCidade, salvarCidade } from "@/app/acoes/modulos";

export const metadata: Metadata = { title: "Cidades de SP" };

const TOM_STATUS: Record<string, "neutro" | "ambar" | "verde"> = { em_prospeccao: "neutro", contato: "ambar", nucleo_ativo: "verde" };
const normal = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default async function Cidades({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao();
  const sp = await searchParams;
  const edita = podeEditarParcerias(sessao);
  const s = await criarClienteServidor();
  const [{ data: atuacao }, membros, contagem] = await Promise.all([
    s.from("cidades_atuacao").select("*, membros_equipe(nome)").order("cidade"),
    opcoesMembros(),
    podeVerAssociadas(sessao)
      ? s.from("associadas").select("cidade").is("arquivada_em", null).not("cidade", "is", null)
      : Promise.resolve({ data: [] as { cidade: string }[] }),
  ]);
  const porCidade = new Map<string, number>();
  for (const a of contagem.data ?? []) porCidade.set(normal(a.cidade), (porCidade.get(normal(a.cidade)) ?? 0) + 1);
  const mapa = new Map((atuacao ?? []).map((c) => [c.cidade, c]));
  const termo = param(sp, "q") ? normal(termoSeguro(param(sp, "q")!)) : "";
  const soAtuacao = param(sp, "atuacao") === "1";
  const lista = CIDADES_SP.filter((c) => (!termo || normal(c).includes(termo)) && (!soAtuacao || mapa.has(c) || porCidade.has(normal(c))));
  const editar = param(sp, "editar") ? mapa.get(param(sp, "editar")!) : undefined;
  const opcoesCidades = CIDADES_SP.map((c) => ({ valor: c, rotulo: c }));
  const campos: CampoDef[] = [
    { nome: "id", rotulo: "", tipo: "oculto" },
    { nome: "cidade", rotulo: "Município", tipo: "select", opcoes: opcoesCidades, obrigatorio: true },
    { nome: "status", rotulo: "Situação", tipo: "select", opcoes: opcoes.cidadeStatus, semVazio: true },
    { nome: "associadas", rotulo: "Associadas na cidade (contagem manual)", tipo: "numero", ajuda: "A contagem pelos cadastros aparece ao lado, quando a cidade estiver preenchida." },
    { nome: "responsavel_id", rotulo: "Responsável", tipo: "select", opcoes: membros },
    { nome: "observacoes", rotulo: "Observações", tipo: "textarea", inteira: true },
  ];

  return (
    <>
      <CabecalhoPagina titulo="Cidades do estado de São Paulo"
        descricao="Os 645 municípios de SP. Marque onde o CMEC Jovem está prospectando, em contato ou com núcleo ativo." />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metrica rotulo="Municípios" valor="645" />
        <Metrica rotulo="Em prospecção" valor={String((atuacao ?? []).filter((c) => c.status === "em_prospeccao").length)} />
        <Metrica rotulo="Em contato" valor={String((atuacao ?? []).filter((c) => c.status === "contato").length)} />
        <Metrica rotulo="Núcleos ativos" valor={String((atuacao ?? []).filter((c) => c.status === "nucleo_ativo").length)} />
      </div>

      {edita && editar && (
        <Cartao titulo={`Editar · ${editar.cidade}`} className="mb-6" acao={<Link href="/cidades" className="text-sm text-tinta-suave hover:underline">Cancelar</Link>}>
          <Formulario acao={salvarCidade} campos={campos} valores={editar} />
          <div className="border-t border-linha px-5 py-3"><BotaoAcao acao={excluirCidade} rotulo="Remover da atuação" confirmar="Remover esta cidade da lista de atuação?" campos={{ id: editar.id }} variante="fantasma" /></div>
        </Cartao>
      )}

      <Cartao>
        <form method="get" className="flex flex-wrap items-end gap-3 border-b border-linha p-4" role="search">
          <div className="min-w-[220px] flex-1"><label htmlFor="q" className="mb-1 block text-xs font-medium text-tinta-fraca">Buscar município</label>
            <input id="q" name="q" type="search" defaultValue={param(sp, "q") ?? ""} className="campo py-1.5 text-sm" /></div>
          <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" name="atuacao" value="1" defaultChecked={soAtuacao} className="accent-rosa-600" /> Só cidades com atuação ou associadas</label>
          <button className="rounded-lg border border-linha-forte bg-superficie px-3 py-1.5 text-sm hover:bg-rosa-50">Filtrar</button>
        </form>
        {!lista.length ? <Vazio icone={MapPin} titulo="Nenhum município encontrado" /> : (
          <div className="max-h-[640px] overflow-auto">
            <table className="tabela">
              <thead className="sticky top-0 bg-superficie"><tr><th>Município</th><th>Situação</th><th className="text-right">Associadas</th><th className="hidden md:table-cell">Responsável</th>{edita && <th />}</tr></thead>
              <tbody>{lista.map((c) => {
                const a = mapa.get(c);
                const cad = porCidade.get(normal(c)) ?? 0;
                return (
                  <tr key={c}>
                    <td className="font-medium">{c}{a?.observacoes && <p className="text-xs font-normal text-tinta-fraca">{a.observacoes}</p>}</td>
                    <td>{a ? <Selo tom={TOM_STATUS[a.status]}>{rotulo(CIDADE_STATUS, a.status)}</Selo> : <span className="text-xs text-tinta-fraca">—</span>}</td>
                    <td className="text-right tabular-nums">{a?.associadas || cad || "—"}{cad > 0 && a && a.associadas !== cad && <span className="block text-[11px] text-tinta-fraca">{cad} nos cadastros</span>}</td>
                    <td className="hidden text-tinta-suave md:table-cell">{(a?.membros_equipe as unknown as { nome: string } | null)?.nome ?? "—"}</td>
                    {edita && <td className="text-right">{a
                      ? <Link href={`/cidades?editar=${encodeURIComponent(c)}`} className="text-sm text-rosa-700 hover:underline">Editar</Link>
                      : <BotaoAcao acao={salvarCidade} rotulo="+ Prospectar" campos={{ cidade: c, status: "em_prospeccao", associadas: String(cad) }} variante="fantasma" />}</td>}
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        )}
        <p className="border-t border-linha px-5 py-3 text-xs text-tinta-fraca">{lista.length} de 645 municípios. A cidade de cada associada é preenchida no cadastro dela.</p>
      </Cartao>

      {edita && !editar && <div className="mt-6"><Expansivel rotulo="+ Adicionar cidade de atuação"><Formulario acao={salvarCidade} campos={campos} resetarAoSucesso enviar="Adicionar" valores={{ status: "em_prospeccao" }} /></Expansivel></div>}
    </>
  );
}
