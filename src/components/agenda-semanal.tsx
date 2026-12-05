import { criarClienteServidor } from "@/lib/supabase/server";
import type { Sessao } from "@/lib/auth";
import { eGestao, podeEditar } from "@/lib/permissoes";
import { CARTAO_AREA, TOM_AREA } from "@/lib/cores-area";
import { AREA, DIA_SEMANA, rotulo } from "@/lib/rotulos";
import { Cartao, Selo } from "@/components/ui/basicos";
import { BotaoAcao, Expansivel, Formulario } from "@/components/ui/formulario";
import { excluirAgenda, salvarAgenda } from "@/app/acoes/modulos";

const DIAS = ["1", "2", "3", "4", "5", "6", "7"];

/** Cronograma semanal de cada integrante da diretoria: cada uma edita o seu; a presidência edita todos. */
export async function AgendaSemanal({ sessao }: { sessao: Sessao }) {
  const s = await criarClienteServidor();
  const [{ data: membros }, { data: itens }] = await Promise.all([
    s.from("membros_equipe").select("id, nome, cargo, area").eq("situacao", "ativa").order("nome"),
    s.from("agenda_semanal").select("*").order("dia_semana").order("ordem").order("created_at"),
  ]);
  const ordemArea: Record<string, number> = { presidencia: 0, relacoes_externas: 1, marketing: 2, relacoes_internas: 3 };
  const lista = [...(membros ?? [])].sort((a, b) => (ordemArea[a.area ?? ""] ?? 9) - (ordemArea[b.area ?? ""] ?? 9));
  const diasUsados = DIAS.filter((d) => Number(d) <= 5 || (itens ?? []).some((i) => String(i.dia_semana) === d));

  return (
    <Cartao titulo="Cronograma semanal da diretoria" className="mb-6">
      <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-4">
        {lista.map((m) => {
          const minha = m.id === sessao.membroId;
          const pode = eGestao(sessao) || (podeEditar(sessao) && minha);
          const doMembro = (itens ?? []).filter((i) => i.membro_id === m.id);
          return (
            <section key={m.id} className={`rounded-xl p-3 ring-1 ${CARTAO_AREA[m.area ?? ""] ?? "bg-fundo ring-linha"}${minha ? " ring-2" : ""}`}>
              <h3 className="text-sm font-semibold">{m.nome}</h3>
              <p className="mb-2 text-xs text-tinta-fraca">{m.area ? <Selo tom={TOM_AREA[m.area] ?? "neutro"}>{rotulo(AREA, m.area)}</Selo> : m.cargo}</p>
              <ul className="space-y-1.5 text-sm">{diasUsados.map((d) => {
                const doDia = doMembro.filter((i) => String(i.dia_semana) === d);
                if (!doDia.length) return null;
                return (
                  <li key={d}>
                    <span className="text-xs font-medium text-rosa-700">{DIA_SEMANA[d]}</span>
                    {doDia.map((i) => (
                      <div key={i.id} className="flex items-start justify-between gap-2">
                        <span>{i.atividade}</span>
                        {pode && <BotaoAcao acao={excluirAgenda} rotulo="×" confirmar="Remover?" campos={{ id: i.id }} variante="fantasma" />}
                      </div>
                    ))}
                  </li>
                );
              })}</ul>
              {!doMembro.length && <p className="text-xs text-tinta-fraca">Sem atividades na semana.</p>}
              {pode && (
                <div className="mt-3"><Expansivel rotulo="+ Atividade"><Formulario acao={salvarAgenda} resetarAoSucesso enviar="Adicionar" colunas={1} compacto={false} campos={[
                  { nome: "membro_id", rotulo: "", tipo: "oculto" },
                  { nome: "dia_semana", rotulo: "Dia", tipo: "select", semVazio: true, opcoes: DIAS.map((x) => ({ valor: x, rotulo: DIA_SEMANA[x] })) },
                  { nome: "atividade", rotulo: "Atividade", obrigatorio: true },
                ]} valores={{ membro_id: m.id, dia_semana: "1" }} /></Expansivel></div>
              )}
            </section>
          );
        })}
      </div>
      <p className="border-t border-linha px-5 py-3 text-xs text-tinta-fraca">Cada integrante edita o próprio cronograma; a presidência pode ajustar todos.</p>
    </Cartao>
  );
}
