import type { Metadata } from "next";
import Link from "next/link";
import { Database } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { eGestao, podeEditarInternas } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { Aviso, CabecalhoPagina, Cartao, Selo, Vazio } from "@/components/ui/basicos";
import { BotaoAcao, Expansivel, Formulario, type CampoDef } from "@/components/ui/formulario";
import { Filtros, Paginacao, paginaAtual, param, termoSeguro, type Params } from "@/components/ui/listas";
import { excluirProspeccao, salvarProspeccao } from "@/app/acoes/modulos";

export const metadata: Metadata = { title: "Banco de dados" };

const campos: CampoDef[] = [
  { nome: "id", rotulo: "", tipo: "oculto" },
  { nome: "nome_completo", rotulo: "Nome completo", obrigatorio: true },
  { nome: "apelido", rotulo: "Apelido" },
  { nome: "faculdade", rotulo: "Faculdade / escola" },
  { nome: "cidade", rotulo: "Cidade" },
  { nome: "idade", rotulo: "Idade", tipo: "numero" },
  { nome: "indicacao", rotulo: "Indicação" },
  { nome: "quem_enviou", rotulo: "Quem enviou" },
  { nome: "email", rotulo: "E-mail", tipo: "email" },
  { nome: "telefone", rotulo: "Telefone", tipo: "tel" },
  { nome: "observacoes", rotulo: "Observações", tipo: "textarea", inteira: true },
];

export default async function BancoDeDados({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao(podeEditarInternas);
  const sp = await searchParams;
  const s = await criarClienteServidor();
  let q = s.from("prospeccao").select("*", { count: "exact" });
  const termo = param(sp, "q") ? termoSeguro(param(sp, "q")!) : null;
  if (termo) q = q.or(`nome_completo.ilike.%${termo}%,apelido.ilike.%${termo}%,faculdade.ilike.%${termo}%,cidade.ilike.%${termo}%`);
  if (param(sp, "faixa") === "menores") q = q.lt("idade", 18);
  if (param(sp, "faixa") === "essencia") q = q.gte("idade", 15).lte("idade", 18);
  if (param(sp, "faixa") === "lideranca") q = q.gte("idade", 19).lte("idade", 24);
  if (param(sp, "situacao") === "associadas") q = q.not("associada_id", "is", null);
  if (param(sp, "situacao") === "nao_associadas") q = q.is("associada_id", null);
  const { de, ate } = paginaAtual(sp);
  const { data, count, error } = await q.order("nome_completo").range(de, ate);
  const emEdicao = param(sp, "editar") ? (await s.from("prospeccao").select("*").eq("id", param(sp, "editar")!).maybeSingle()).data : null;

  return (
    <>
      <CabecalhoPagina titulo="Banco de dados das meninas"
        descricao="Todas as jovens da planilha de prospecção. Acesso restrito à presidência e a Relações Internas — contém contatos, inclusive de menores de idade." />
      <div className="mb-4"><Aviso tom="ambar">Use estes contatos apenas para atividades do CMEC Jovem. Não exporte nem compartilhe fora do Hub.</Aviso></div>

      {emEdicao && (
        <Cartao titulo={`Editar · ${emEdicao.nome_completo}`} className="mb-6" acao={<Link href="/banco-de-dados" className="text-sm text-tinta-suave hover:underline">Cancelar</Link>}>
          <Formulario acao={salvarProspeccao} campos={campos} valores={emEdicao} />
        </Cartao>
      )}

      <Cartao>
        <Filtros base="/banco-de-dados" params={sp} filtros={[
          { nome: "q", rotulo: "Buscar", tipo: "busca", placeholder: "Nome, apelido, faculdade ou cidade" },
          { nome: "faixa", rotulo: "Idade", tipo: "select", opcoes: [
            { valor: "essencia", rotulo: "15 a 18 (Essência)" }, { valor: "lideranca", rotulo: "19 a 24 (Liderança)" }, { valor: "menores", rotulo: "Menores de 18" }] },
          { nome: "situacao", rotulo: "Situação", tipo: "select", opcoes: [
            { valor: "associadas", rotulo: "Já são associadas" }, { valor: "nao_associadas", rotulo: "Ainda não associadas" }] },
        ]} />
        {error ? <p className="p-5 text-sm text-vermelho-700">Não foi possível carregar o banco de dados.</p> : !data?.length ? (
          <Vazio icone={Database} titulo="Nenhum registro encontrado">Os registros da planilha de prospecção são importados uma única vez pelo arquivo privado de dados.</Vazio>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead><tr><th>Nome</th><th>Idade</th><th className="hidden md:table-cell">Faculdade / escola</th><th className="hidden md:table-cell">Cidade</th><th className="hidden lg:table-cell">Indicação</th><th>Contato</th><th /></tr></thead>
              <tbody>{data.map((p) => (
                <tr key={p.id}>
                  <td>
                    <p className="font-medium">{p.nome_completo}{p.apelido && <span className="font-normal text-tinta-fraca"> ({p.apelido})</span>}</p>
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      {p.associada_id && <Link href={`/associadas/${p.associada_id}`}><Selo tom="verde">Associada</Selo></Link>}
                      {p.idade !== null && p.idade < 18 && <Selo tom="ambar">Menor de idade</Selo>}
                    </div>
                  </td>
                  <td className="tabular-nums">{p.idade ?? "—"}</td>
                  <td className="hidden text-tinta-suave md:table-cell">{p.faculdade ?? "—"}</td>
                  <td className="hidden text-tinta-suave md:table-cell">{p.cidade ?? "—"}</td>
                  <td className="hidden text-tinta-suave lg:table-cell">{p.indicacao ?? "—"}{p.quem_enviou && <p className="text-xs text-tinta-fraca">enviado por {p.quem_enviou}</p>}</td>
                  <td className="text-xs">{p.email && <p>{p.email}</p>}{p.telefone && <p className="tabular-nums">{p.telefone}</p>}</td>
                  <td className="whitespace-nowrap text-right">
                    <Link href={`/banco-de-dados?editar=${p.id}`} className="text-sm text-rosa-700 hover:underline">Editar</Link>
                    {eGestao(sessao) && <div className="mt-1"><BotaoAcao acao={excluirProspeccao} rotulo="Excluir" confirmar="Excluir registro?" campos={{ id: p.id }} variante="fantasma" /></div>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        <Paginacao base="/banco-de-dados" params={sp} total={count ?? 0} />
      </Cartao>

      {!emEdicao && <div className="mt-6"><Expansivel rotulo="+ Adicionar ao banco de dados"><Formulario acao={salvarProspeccao} campos={campos} resetarAoSucesso enviar="Adicionar" /></Expansivel></div>}
    </>
  );
}
