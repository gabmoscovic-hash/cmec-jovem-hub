import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth";
import { podeVerAssociadas, podeEditarInternas } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesAssociadas, opcoesMembros, opcoesProjetos } from "@/lib/dados";
import * as f from "@/lib/formato";
import { TRILHA_STATUS, opcoes, rotulo } from "@/lib/rotulos";
import { Aviso, CabecalhoPagina, Cartao, Definicoes, Metrica, Selo } from "@/components/ui/basicos";
import { Expansivel, Formulario } from "@/components/ui/formulario";
import { SeletorRapido } from "@/components/ui/seletor-rapido";
import { inscreverNaTrilha, mudarStatusInscricao, registrarModulo, salvarModulo, salvarTrilha } from "@/app/acoes/trilhas";
import { camposTrilha } from "../campos";

export const metadata: Metadata = { title: "Trilha" };

const ESTADOS_MODULO = [{ valor: "presente", rotulo: "Presente" }, { valor: "concluido", rotulo: "Concluído" }];

export default async function DetalheTrilha({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string }> }) {
  const sessao = await exigirSessao();
  const { id } = await params;
  const { salvo } = await searchParams;
  const s = await criarClienteServidor();
  const { data: t } = await s.from("trilhas").select("*, membros_equipe(nome), projetos(id, nome)").eq("id", id).maybeSingle();
  if (!t) notFound();
  const edita = podeEditarInternas(sessao);
  const ve = podeVerAssociadas(sessao);
  const [{ data: modulos }, insc, membros, projetos, associadas] = await Promise.all([
    s.from("trilha_modulos").select("*").eq("trilha_id", id).order("ordem"),
    ve ? s.from("trilha_inscricoes").select("id, status, inscrita_em, concluida_em, associada_id, associadas(nome_completo, nome_preferencia), trilha_modulo_registros(modulo_id, presente, concluido_em)").eq("trilha_id", id) : Promise.resolve({ data: null }),
    edita ? opcoesMembros() : Promise.resolve([]), edita ? opcoesProjetos() : Promise.resolve([]),
    ve && edita ? opcoesAssociadas() : Promise.resolve([]),
  ]);
  const inscricoes = insc.data ?? [];
  const inscritas = new Set(inscricoes.map((i) => i.associada_id));
  const total = inscricoes.length;
  const concl = inscricoes.filter((i) => i.status === "concluida").length;
  const presentesAlgum = inscricoes.filter((i) => (i.trilha_modulo_registros as unknown as { presente: boolean }[]).some((r) => r.presente)).length;

  return (
    <>
      <CabecalhoPagina titulo={t.nome} trilha={[{ rotulo: "Trilhas", href: "/trilhas" }]} descricao={<Selo valor={t.status}>{rotulo(TRILHA_STATUS, t.status)}</Selo>} />
      {salvo && <div className="mb-4"><Aviso tom="verde">Trilha salva.</Aviso></div>}
      {insc.data && (
        <div className="mb-6 grid grid-cols-3 gap-3">
          <Metrica rotulo="Inscritas" valor={total} />
          <Metrica rotulo="Com presença em algum módulo" valor={presentesAlgum} />
          <Metrica rotulo="Concluíram" valor={concl} detalhe={(modulos ?? []).length ? `exige ${(modulos ?? []).length} módulo(s) concluído(s)` : "defina os módulos"} />
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {insc.data && (
            <Cartao titulo="Acompanhamento das participantes">
              {!inscricoes.length ? <p className="p-5 text-sm text-tinta-fraca">Nenhuma inscrição.</p> : (
                <div className="overflow-x-auto"><table className="tabela">
                  <thead><tr><th>Participante</th>{(modulos ?? []).map((m, i) => <th key={m.id} title={m.titulo}>M{i + 1}</th>)}<th>Situação</th></tr></thead>
                  <tbody>{inscricoes.map((i) => {
                    const a = i.associadas as unknown as { nome_completo: string; nome_preferencia: string | null };
                    const regs = i.trilha_modulo_registros as unknown as { modulo_id: string; presente: boolean; concluido_em: string | null }[];
                    return (
                      <tr key={i.id}>
                        <td><Link href={`/associadas/${i.associada_id}`} className="hover:text-rosa-700">{a.nome_preferencia || a.nome_completo}</Link><p className="text-xs text-tinta-fraca">inscrita em {f.data(i.inscrita_em)}</p></td>
                        {(modulos ?? []).map((m) => {
                          const r = regs.find((x) => x.modulo_id === m.id);
                          const valor = r?.concluido_em ? "concluido" : r?.presente ? "presente" : "";
                          return <td key={m.id}>{edita ? <SeletorRapido acao={registrarModulo} nome="estado" rotulo={`Módulo ${m.titulo}`} opcoes={ESTADOS_MODULO} valor={valor} campos={{ inscricao_id: i.id, modulo_id: m.id, trilha_id: id }} />
                            : valor ? <Selo valor={valor === "concluido" ? "concluida" : "em_andamento"}>{valor === "concluido" ? "Concluído" : "Presente"}</Selo> : "—"}</td>;
                        })}
                        <td>{edita ? <SeletorRapido acao={mudarStatusInscricao} nome="status" rotulo="Situação da inscrição" opcoes={opcoes.inscricaoStatus} valor={i.status} campos={{ id: i.id, trilha_id: id }} /> : rotulo({ inscrita: "Inscrita", em_andamento: "Em andamento", concluida: "Concluída", desistente: "Desistente" }, i.status)}</td>
                      </tr>
                    );
                  })}</tbody>
                </table></div>
              )}
              <p className="border-t border-linha px-5 py-3 text-xs text-tinta-fraca">Certificados não são emitidos pelo sistema: a emissão depende de critérios e de uma funcionalidade a ser definida.</p>
              {edita && <div className="border-t border-linha"><Formulario acao={inscreverNaTrilha} resetarAoSucesso enviar="Inscrever" colunas={1} campos={[
                { nome: "trilha_id", rotulo: "", tipo: "oculto" },
                { nome: "associadas", rotulo: "Inscrever associadas", tipo: "multiselect", opcoes: associadas.filter((o) => !inscritas.has(o.valor)) },
              ]} valores={{ trilha_id: id }} /></div>}
            </Cartao>
          )}
          <Cartao titulo="Sobre a trilha">
            <Definicoes itens={[["Objetivo", t.objetivo ?? "—"], ["Público-alvo", t.publico_alvo ?? "—"], ["Responsável", (t.membros_equipe as unknown as { nome: string } | null)?.nome ?? "—"],
              ["Projeto", (t.projetos as unknown as { id: string; nome: string } | null)?.nome ?? "—"], ["Competências trabalhadas", t.competencias ?? "—"],
              ["Critérios de conclusão", t.criterios_conclusao ?? "—"], ["Descrição", t.descricao ?? "—"]]} />
            {edita && <Expansivel rotulo="Editar trilha"><Formulario acao={salvarTrilha} campos={camposTrilha(membros, projetos)} valores={t} /></Expansivel>}
          </Cartao>
        </div>
        <Cartao titulo="Módulos">
          {!(modulos ?? []).length ? <p className="p-5 text-sm text-tinta-fraca">Nenhum módulo. A conclusão só pode ser registrada quando houver módulos.</p> : (
            <ol className="divide-y divide-linha">{modulos!.map((m, i) => (
              <li key={m.id} className="px-5 py-3 text-sm"><p className="font-medium">M{i + 1}. {m.titulo}</p>{m.descricao && <p className="text-xs text-tinta-suave">{m.descricao}</p>}{m.materiais && <p className="text-xs text-tinta-fraca">Materiais: {m.materiais}</p>}</li>
            ))}</ol>
          )}
          {edita && <div className="border-t border-linha"><Formulario acao={salvarModulo} resetarAoSucesso enviar="Adicionar módulo" colunas={1} campos={[
            { nome: "trilha_id", rotulo: "", tipo: "oculto" }, { nome: "titulo", rotulo: "Título", obrigatorio: true },
            { nome: "ordem", rotulo: "Ordem", tipo: "numero" }, { nome: "descricao", rotulo: "Descrição", tipo: "textarea" }, { nome: "materiais", rotulo: "Materiais" },
          ]} valores={{ trilha_id: id, ordem: (modulos?.length ?? 0) + 1 }} /></div>}
        </Cartao>
      </div>
    </>
  );
}
