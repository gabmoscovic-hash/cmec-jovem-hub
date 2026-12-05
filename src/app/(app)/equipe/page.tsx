import type { Metadata } from "next";
import Link from "next/link";
import { UserCog } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { podeGerirEquipe } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import * as f from "@/lib/formato";
import { AREA, SITUACAO_MEMBRO, opcoes, rotulo } from "@/lib/rotulos";
import { TOM_AREA } from "@/lib/cores-area";
import { Aviso, CabecalhoPagina, Cartao, Selo, Vazio } from "@/components/ui/basicos";
import { BotaoAcao, Expansivel, Formulario, type CampoDef } from "@/components/ui/formulario";
import { param, type Params } from "@/components/ui/listas";
import { excluirMandato, salvarMandato, salvarMembro } from "@/app/acoes/equipe";

export const metadata: Metadata = { title: "Equipe" };

export default async function Equipe({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao();
  const sp = await searchParams;
  const gere = podeGerirEquipe(sessao);
  const s = await criarClienteServidor();
  const [{ data: membros }, { data: tarefas }, { data: mandatos }, { data: projetos }] = await Promise.all([
    s.from("membros_equipe").select("*").order("situacao").order("nome"),
    s.from("v_tarefas").select("responsavel_id, status, atrasada").not("status", "in", "(concluida,cancelada)"),
    s.from("mandatos").select("*, membros_equipe(nome)").order("inicio", { ascending: false, nullsFirst: false }),
    s.from("projetos").select("id, nome, responsavel_id").is("arquivado_em", null),
  ]);
  const carga = new Map<string, { abertas: number; atrasadas: number; bloqueadas: number }>();
  for (const t of tarefas ?? []) {
    if (!t.responsavel_id) continue;
    const c = carga.get(t.responsavel_id) ?? { abertas: 0, atrasadas: 0, bloqueadas: 0 };
    c.abertas++; if (t.atrasada) c.atrasadas++; if (t.status === "bloqueada") c.bloqueadas++;
    carga.set(t.responsavel_id, c);
  }
  const semResp = (tarefas ?? []).filter((t) => !t.responsavel_id).length;
  const opcoesMembros = (membros ?? []).map((m) => ({ valor: m.id, rotulo: `${m.nome} — ${m.cargo}` }));
  const emEdicao = membros?.find((m) => m.id === param(sp, "editar"));
  const campos: CampoDef[] = [
    { nome: "id", rotulo: "", tipo: "oculto" },
    { nome: "nome", rotulo: "Nome", obrigatorio: true },
    { nome: "cargo", rotulo: "Cargo ou função", obrigatorio: true },
    { nome: "email", rotulo: "E-mail institucional ou profissional", tipo: "email" },
    { nome: "area", rotulo: "Área da diretoria", tipo: "select", opcoes: opcoes.area, ajuda: "Define o que a integrante pode editar no Hub (com o acesso dela)." },
    { nome: "area_atuacao", rotulo: "Área de atuação (texto livre)" },
    { nome: "data_inicio", rotulo: "Data de início", tipo: "data" },
    { nome: "data_fim", rotulo: "Data de término", tipo: "data" },
    { nome: "situacao", rotulo: "Situação", tipo: "select", opcoes: opcoes.situacaoMembro, semVazio: true },
    { nome: "sucessora_id", rotulo: "Sucessão / substituição", tipo: "select", opcoes: opcoesMembros.filter((o) => o.valor !== emEdicao?.id) },
    { nome: "descricao", rotulo: "Descrição", tipo: "textarea", ajuda: "Apresentação da integrante: formação, interesses, o que faz no CMEC Jovem." },
    { nome: "responsabilidades", rotulo: "Responsabilidades", tipo: "textarea" },
  ];

  return (
    <>
      <CabecalhoPagina titulo="Equipe e responsabilidades" descricao="Integrantes da equipe estadual, cargos, mandatos e distribuição de tarefas. Novos cargos são configuráveis e não pressupõem aprovação institucional." />
      {param(sp, "salvo") && <div className="mb-4"><Aviso tom="verde">Integrante atualizada.</Aviso></div>}

      {gere && emEdicao && (
        <Cartao titulo={`Editar · ${emEdicao.nome}`} className="mb-6" acao={<Link href="/equipe" className="text-sm text-tinta-suave hover:underline">Cancelar</Link>}>
          <Formulario acao={salvarMembro} campos={campos} valores={emEdicao} />
        </Cartao>
      )}

      <Cartao titulo="Integrantes" acao={semResp > 0 && <Link href="/tarefas?responsavel=nenhuma" className="text-sm text-ambar-700 hover:underline">{semResp} tarefa(s) sem responsável</Link>}>
        {!membros?.length ? <Vazio icone={UserCog} titulo="Nenhuma integrante cadastrada" /> : (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead><tr><th>Nome</th><th>Cargo e descrição</th><th>Situação</th><th>Projetos sob responsabilidade</th><th className="text-right">Tarefas abertas</th><th className="text-right">Atrasadas</th><th>Início</th>{gere && <th />}</tr></thead>
              <tbody>{membros.map((m) => {
                const c = carga.get(m.id);
                const proj = (projetos ?? []).filter((p) => p.responsavel_id === m.id);
                return (
                  <tr key={m.id}>
                    <td><p className="flex items-center gap-2 font-medium">{m.nome}{m.area && m.area !== "presidencia" && <Selo tom={TOM_AREA[m.area] ?? "neutro"}>{rotulo(AREA, m.area)}</Selo>}</p>{m.email && <p className="text-xs text-tinta-fraca">{m.email}</p>}{!m.perfil_id && <p className="text-xs text-tinta-fraca">Sem conta vinculada</p>}</td>
                    <td className="max-w-xs"><p>{m.cargo}</p>{m.descricao ? <p className="mt-0.5 whitespace-pre-line text-xs text-tinta-suave">{m.descricao}</p> : gere && <Link href={`/equipe?editar=${m.id}`} className="text-xs text-rosa-700 hover:underline">+ adicionar descrição</Link>}</td>
                    <td><Selo valor={m.situacao}>{rotulo(SITUACAO_MEMBRO, m.situacao)}</Selo></td>
                    <td className="text-tinta-suave">{proj.length ? proj.map((p) => <Link key={p.id} href={`/projetos/${p.id}`} className="block hover:text-rosa-700">{p.nome}</Link>) : "—"}</td>
                    <td className="text-right tabular-nums"><Link href={`/tarefas?responsavel=${m.id}`} className="hover:text-rosa-700">{c?.abertas ?? 0}</Link></td>
                    <td className="text-right tabular-nums">{c?.atrasadas ? <span className="text-vermelho-700">{c.atrasadas}</span> : 0}</td>
                    <td className="tabular-nums text-tinta-suave">{f.data(m.data_inicio)}</td>
                    {gere && <td><Link href={`/equipe?editar=${m.id}`} className="text-sm text-rosa-700 hover:underline">Editar</Link></td>}
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        )}
        <p className="border-t border-linha px-5 py-3 text-xs text-tinta-fraca">A quantidade de tarefas ajuda a distribuir o trabalho; não é, isoladamente, medida de produtividade.</p>
      </Cartao>

      {gere && !emEdicao && <div className="mt-6"><Expansivel rotulo="Cadastrar integrante"><Formulario acao={salvarMembro} campos={campos} resetarAoSucesso enviar="Cadastrar" /></Expansivel></div>}

      <Cartao titulo="Histórico de mandatos" className="mt-6">
        {!mandatos?.length ? <p className="p-5 text-sm text-tinta-fraca">Nenhum mandato registrado. Registre cargos e períodos quando forem confirmados institucionalmente.</p> : (
          <ul className="divide-y divide-linha">{mandatos.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
              <span><strong>{(m.membros_equipe as unknown as { nome: string }).nome}</strong> · {m.cargo} · {f.data(m.inicio)} a {m.fim ? f.data(m.fim) : "atual"}{m.observacao && <span className="text-tinta-fraca"> · {m.observacao}</span>}</span>
              {gere && <BotaoAcao acao={excluirMandato} rotulo="Remover" confirmar="Remover registro?" campos={{ id: m.id }} variante="fantasma" />}
            </li>
          ))}</ul>
        )}
        {gere && <div className="border-t border-linha"><Formulario acao={salvarMandato} resetarAoSucesso enviar="Registrar mandato" colunas={3} campos={[
          { nome: "membro_id", rotulo: "Integrante", tipo: "select", opcoes: opcoesMembros, obrigatorio: true },
          { nome: "cargo", rotulo: "Cargo", obrigatorio: true },
          { nome: "inicio", rotulo: "Início", tipo: "data" },
          { nome: "fim", rotulo: "Término", tipo: "data" },
          { nome: "observacao", rotulo: "Observação", inteira: true },
        ]} /></div>}
      </Cartao>
    </>
  );
}
