import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Link2, Paperclip } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { eGestao } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesEventos, opcoesProjetos } from "@/lib/dados";
import * as f from "@/lib/formato";
import { CLASSIFICACAO, DOCUMENTO_CATEGORIA, opcoes, rotulo } from "@/lib/rotulos";
import { CabecalhoPagina, Cartao, Selo, Vazio } from "@/components/ui/basicos";
import { BotaoAcao, Expansivel, Formulario, type CampoDef } from "@/components/ui/formulario";
import { Filtros, Paginacao, paginaAtual, param, termoSeguro, type Params } from "@/components/ui/listas";
import { excluirDocumento, salvarDocumento } from "@/app/acoes/institucional";

export const metadata: Metadata = { title: "Documentos" };

export default async function Documentos({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao();
  const sp = await searchParams;
  const edita = eGestao(sessao);
  const s = await criarClienteServidor();
  let q = s.from("documentos").select("id, nome, descricao, categoria, classificacao, storage_path, url_externa, created_at, updated_at, enviado_por, projetos(id, nome)", { count: "exact" });
  if (param(sp, "q")) q = q.or(`nome.ilike.%${termoSeguro(param(sp, "q")!)}%,descricao.ilike.%${termoSeguro(param(sp, "q")!)}%`);
  if (param(sp, "categoria")) q = q.eq("categoria", param(sp, "categoria")!);
  if (param(sp, "projeto")) q = q.eq("projeto_id", param(sp, "projeto")!);
  if (param(sp, "id")) q = q.eq("id", param(sp, "id")!);
  const { de, ate } = paginaAtual(sp);
  const [{ data, count }, projetos, eventos] = await Promise.all([q.order("updated_at", { ascending: false }).range(de, ate), opcoesProjetos(), opcoesEventos()]);
  const classificacoes = eGestao(sessao) ? opcoes.classificacao : opcoes.classificacao.filter((c) => c.valor !== "confidencial");
  const campos: CampoDef[] = [
    { nome: "nome", rotulo: "Nome", obrigatorio: true },
    { nome: "categoria", rotulo: "Categoria", tipo: "select", opcoes: opcoes.documentoCategoria, semVazio: true },
    { nome: "arquivo", rotulo: "Arquivo", tipo: "arquivo", ajuda: "PDF, Office, imagem ou texto, até 20 MB. Armazenado em área privada." },
    { nome: "url_externa", rotulo: "…ou link externo", tipo: "url", ajuda: "Ex.: pasta compartilhada. Verifique as permissões no serviço de origem." },
    { nome: "classificacao", rotulo: "Classificação de acesso", tipo: "select", opcoes: classificacoes, semVazio: true },
    { nome: "projeto_id", rotulo: "Projeto relacionado", tipo: "select", opcoes: projetos },
    { nome: "evento_id", rotulo: "Evento relacionado", tipo: "select", opcoes: eventos },
    { nome: "descricao", rotulo: "Descrição", tipo: "textarea" },
  ];

  return (
    <>
      <CabecalhoPagina titulo="Documentos e conhecimento" descricao="Documentos institucionais e operacionais. Regimentos e documentos normativos devem ser inseridos a partir de arquivos autorizados — o sistema não redige versões oficiais." />
      <Cartao>
        <Filtros base="/documentos" params={sp} filtros={[
          { nome: "q", rotulo: "Buscar", tipo: "busca", placeholder: "Nome ou descrição" },
          { nome: "categoria", rotulo: "Categoria", tipo: "select", opcoes: opcoes.documentoCategoria },
          { nome: "projeto", rotulo: "Projeto", tipo: "select", opcoes: projetos },
        ]} />
        {!data?.length ? <Vazio icone={FileText} titulo="Nenhum documento encontrado">Documentos confidenciais só aparecem para a presidência e a vice-presidência.</Vazio> : (
          <ul className="divide-y divide-linha">{data.map((d) => (
            <li key={d.id} className="flex flex-wrap items-start gap-3 px-5 py-3.5">
              {d.storage_path ? <Paperclip className="mt-0.5 size-4 text-tinta-fraca" aria-hidden /> : <Link2 className="mt-0.5 size-4 text-tinta-fraca" aria-hidden />}
              <div className="min-w-0 flex-1">
                <a href={`/documentos/${d.id}/baixar`} target="_blank" rel="noopener noreferrer" className="font-medium hover:text-rosa-700">{d.nome}</a>
                <p className="text-xs text-tinta-fraca">{rotulo(DOCUMENTO_CATEGORIA, d.categoria)} · atualizado em {f.data(d.updated_at)}
                  {(d.projetos as unknown as { id: string; nome: string } | null) && <> · <Link href={`/projetos/${(d.projetos as unknown as { id: string }).id}`} className="hover:text-rosa-700">{(d.projetos as unknown as { nome: string }).nome}</Link></>}</p>
                {d.descricao && <p className="mt-1 text-sm text-tinta-suave">{d.descricao}</p>}
              </div>
              <Selo valor={d.classificacao === "confidencial" ? "em_risco" : d.classificacao === "restrito" ? "atencao" : undefined}>{rotulo(CLASSIFICACAO, d.classificacao).split(" (")[0]}</Selo>
              {(eGestao(sessao) || d.enviado_por === sessao.userId) && <BotaoAcao acao={excluirDocumento} rotulo="Excluir" confirmar="Excluir documento?" campos={{ id: d.id }} variante="fantasma" />}
            </li>
          ))}</ul>
        )}
        <Paginacao base="/documentos" params={sp} total={count ?? 0} />
      </Cartao>
      {edita && <div className="mt-6"><Expansivel rotulo="+ Adicionar documento"><Formulario acao={salvarDocumento} campos={campos} resetarAoSucesso valores={{ categoria: "outros", classificacao: "interno" }} enviar="Salvar documento" /></Expansivel></div>}
    </>
  );
}
