import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { eGestao, podeVerAssociadas, podeEditarAssociadas } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { etapasJornada, opcoesProjetos } from "@/lib/dados";
import * as f from "@/lib/formato";
import { eMenor, faixaEtaria, hojeISO } from "@/lib/regras";
import { TRILHA_JOVEM, ACOMPANHAMENTO_TIPO, EVENTO_STATUS, FUNCAO_PARTICIPANTE, INSCRICAO_STATUS, opcoes, rotulo } from "@/lib/rotulos";
import { Aviso, CabecalhoPagina, Cartao, Definicoes, LinkBotao, Selo, Vazio } from "@/components/ui/basicos";
import { BotaoAcao, Expansivel, Formulario } from "@/components/ui/formulario";
import { anonimizarAssociada, arquivarAssociada, encerrarVinculoProjeto, excluirAssociada, moverEtapa, registrarAcompanhamento, vincularProjeto } from "@/app/acoes/associadas";

export const metadata: Metadata = { title: "Perfil da associada" };

type Rel<T> = T | null;

export default async function PerfilAssociada({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string }> }) {
  const sessao = await exigirSessao(podeVerAssociadas);
  const { id } = await params;
  const { salvo } = await searchParams;
  const s = await criarClienteServidor();
  const { data: a } = await s.from("associadas")
    .select("*, status_associada(codigo, nome), etapas_jornada(id, nome, ordem), membros_equipe(nome)").eq("id", id).maybeSingle();
  if (!a) notFound();

  const [podePessoais, dp, acomp, hist, projetos, eventos, trilhas, oport, audit, etapas, listaProjetos] = await Promise.all([
    s.rpc("pode_ver_dados_pessoais", { p_associada: id }),
    s.from("associadas_dados_pessoais").select("*").eq("associada_id", id).maybeSingle(),
    s.from("acompanhamentos").select("*").eq("associada_id", id).order("data", { ascending: false }).limit(30),
    s.from("jornada_historico").select("id, movido_em, etapa_anterior:etapa_anterior_id(nome), etapa_nova:etapa_nova_id(nome)").eq("associada_id", id).order("movido_em", { ascending: false }),
    s.from("projeto_participantes").select("projeto_id, funcao, desde, ate, projetos(nome, status)").eq("associada_id", id).order("desde", { ascending: false }),
    s.from("evento_participantes").select("evento_id, inscrita, presente, eventos(nome, inicio, status)").eq("associada_id", id),
    s.from("trilha_inscricoes").select("id, status, inscrita_em, concluida_em, trilhas(id, nome)").eq("associada_id", id),
    s.from("oportunidade_encaminhamentos").select("oportunidade_id, encaminhada_em, manifestou_interesse, oportunidades(titulo, prazo)").eq("associada_id", id),
    eGestao(sessao) ? s.from("auditoria").select("id, acao, campos_alterados, created_at, tabela").eq("registro_id", id).order("created_at", { ascending: false }).limit(20) : Promise.resolve({ data: null }),
    etapasJornada(), opcoesProjetos(),
  ]);
  const st = a.status_associada as Rel<{ codigo: string; nome: string }>;
  const etapa = a.etapas_jornada as Rel<{ id: string; nome: string; ordem: number }>;
  const nome = a.nome_preferencia || a.nome_completo;
  const pessoais = podePessoais.data === true;
  const edita = podeEditarAssociadas(sessao) && !a.anonimizada_em;
  const d = dp.data;
  const menor = eMenor(d?.data_nascimento, a.publico_menor);
  const eventosOrd = (eventos.data ?? []).sort((x, y) => String((y.eventos as unknown as { inicio: string })?.inicio).localeCompare(String((x.eventos as unknown as { inicio: string })?.inicio)));

  return (
    <>
      <CabecalhoPagina titulo={nome} trilha={[{ rotulo: "Associadas", href: "/associadas" }]}
        descricao={<span className="flex flex-wrap items-center gap-2">
          {st && <Selo valor={st.codigo}>{st.nome}</Selo>}
          {a.trilha && <Selo tom="rosa">{rotulo(TRILHA_JOVEM, a.trilha)}</Selo>}
          {etapa && <Selo tom="rosa">Degrau: {etapa.nome}</Selo>}
          {menor && <Selo tom="ambar">Menor de idade · dados protegidos</Selo>}
          {a.arquivada_em && <Selo tom="neutro">Arquivada em {f.data(a.arquivada_em)}</Selo>}
          {a.anonimizada_em && <Selo tom="neutro">Anonimizada</Selo>}
        </span>}
        acoes={edita && <>
          <LinkBotao href={`/associadas/${id}/editar`} variante="secundario" icone={Pencil}>Editar</LinkBotao>
          <BotaoAcao acao={arquivarAssociada} rotulo={a.arquivada_em ? "Reativar" : "Arquivar"} campos={{ id, arquivar: a.arquivada_em ? "0" : "1" }} pequeno={false}
            confirmar={a.arquivada_em ? undefined : "Arquivar este cadastro?"} />
        </>} />

      {salvo && <div className="mb-4"><Aviso tom="verde">Cadastro salvo.</Aviso></div>}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Cartao titulo="Sobre ela" acao={edita && <Link href={`/associadas/${id}/editar`} className="text-sm text-rosa-700 hover:underline">Editar perfil</Link>}>
            <Definicoes itens={[
              ["Tem empresa?", a.possui_empresa === true ? `Sim${a.empresa ? ` — ${a.empresa}` : ""}` : a.possui_empresa === false ? "Não" : "A preencher"],
              ["Mercado de interesse", a.area_interesse ?? "A preencher"],
            ]} />
            <p className="whitespace-pre-line border-t border-linha px-5 py-4 text-sm text-tinta-suave">{a.sobre || "Nenhuma descrição ainda."}</p>
          </Cartao>

          <Cartao titulo="Informações cadastrais">
            <Definicoes itens={[
              ["Nome completo", a.nome_completo], ["Nome de preferência", a.nome_preferencia ?? "—"],
              ["Cidade / UF", [a.cidade, a.estado].filter(Boolean).join(" / ") || "—"], ["Data de entrada", f.data(a.data_entrada)],
              ["Curso", a.curso ?? "—"],
              ["Semestre / etapa de formação", a.etapa_formacao ?? "—"], ["Faculdade / escola", a.instituicao_ensino ?? "—"],
              ["Origem do contato", a.origem_contato ?? "—"], ["Responsável pelo acompanhamento", (a.membros_equipe as Rel<{ nome: string }>)?.nome ?? "—"],
              ["Interesses de desenvolvimento", a.interesses_desenvolvimento ?? "—"], ["Experiência com empreendedorismo", a.experiencia_empreendedorismo ?? "—"],
              ["Experiência em liderança", a.experiencia_lideranca ?? "—"], ["Última atualização", f.dataHora(a.updated_at)],
            ]} />
          </Cartao>

          <Cartao titulo="Contato e consentimentos">
            {!pessoais ? (
              <p className="p-5 text-sm text-tinta-suave">Dados de contato restritos à presidência, a Relações Internas e à responsável pelo acompanhamento.</p>
            ) : !d ? <p className="p-5 text-sm text-tinta-suave">Nenhum dado de contato registrado.</p> : (
              <Definicoes itens={[
                ["E-mail", d.email ?? "—"], ["Telefone", d.telefone ?? "—"],
                ["Faixa etária (calculada)", faixaEtaria(d.data_nascimento)], ["Data de nascimento", f.data(d.data_nascimento)],
                ["Comunicações", d.consentimento_comunicacao ? "Autorizado" : "Não registrado"], ["Uso de imagem", d.consentimento_uso_imagem ? "Autorizado" : "Não registrado"],
                ["Autorização de responsável legal", d.autorizacao_responsavel_legal ? "Registrada" : "Não registrada"], ["Consentimentos registrados em", f.dataHora(d.consentimentos_registrados_em)],
                ["Observações administrativas", d.observacoes_administrativas ?? "—"],
              ]} />
            )}
          </Cartao>

          <Cartao titulo="Acompanhamento">
            {pessoais && edita && (
              <div className="border-b border-linha"><Formulario acao={registrarAcompanhamento} resetarAoSucesso enviar="Registrar acompanhamento" campos={[
                { nome: "associada_id", rotulo: "", tipo: "oculto" },
                { nome: "tipo", rotulo: "Tipo", tipo: "select", opcoes: opcoes.acompanhamentoTipo, semVazio: true },
                { nome: "proxima_acao_em", rotulo: "Data da próxima ação", tipo: "data" },
                { nome: "resumo", rotulo: "Resumo do contato", tipo: "textarea", obrigatorio: true, ajuda: "Registre fatos e encaminhamentos — evite avaliações pessoais." },
                { nome: "proxima_acao", rotulo: "Próxima ação", inteira: true },
              ]} valores={{ associada_id: id }} /></div>
            )}
            {!pessoais ? <p className="p-5 text-sm text-tinta-suave">O acompanhamento de participantes menores de idade é restrito.</p>
              : !(acomp.data ?? []).length ? <Vazio titulo="Nenhum acompanhamento registrado" /> : (
                <ul className="divide-y divide-linha">
                  {acomp.data!.map((c) => (
                    <li key={c.id} className="px-5 py-3 text-sm">
                      <div className="flex items-center gap-2 text-xs text-tinta-fraca"><Selo>{rotulo(ACOMPANHAMENTO_TIPO, c.tipo)}</Selo>{f.dataHora(c.data)}</div>
                      <p className="mt-1 whitespace-pre-line">{c.resumo}</p>
                      {c.proxima_acao && <p className="mt-1 text-xs text-tinta-suave">Próxima ação: {c.proxima_acao}{c.proxima_acao_em && ` · ${f.data(c.proxima_acao_em)}`}</p>}
                    </li>
                  ))}
                </ul>
              )}
          </Cartao>

          <Cartao titulo="Histórico de participação">
            <div className="grid gap-0 divide-y divide-linha">
              <div className="p-5">
                <h3 className="mb-2 text-[13px] font-semibold text-tinta-suave">Eventos</h3>
                {!eventosOrd.length ? <p className="text-sm text-tinta-fraca">Nenhum evento registrado.</p> : (
                  <ul className="space-y-1.5 text-sm">{eventosOrd.map((e) => {
                    const ev = e.eventos as unknown as { nome: string; inicio: string; status: string };
                    return <li key={e.evento_id} className="flex flex-wrap items-center gap-2"><Link className="hover:text-rosa-700" href={`/eventos/${e.evento_id}`}>{ev.nome}</Link>
                      <span className="text-xs text-tinta-fraca">{f.data(ev.inicio)} · {rotulo(EVENTO_STATUS, ev.status)}</span>
                      {e.presente ? <Selo tom="verde">Presente</Selo> : e.inscrita ? <Selo tom="azul">Inscrita</Selo> : null}</li>;
                  })}</ul>
                )}
              </div>
              <div className="p-5">
                <h3 className="mb-2 text-[13px] font-semibold text-tinta-suave">Trilhas e capacitações</h3>
                {!(trilhas.data ?? []).length ? <p className="text-sm text-tinta-fraca">Nenhuma inscrição em trilhas.</p> : (
                  <ul className="space-y-1.5 text-sm">{trilhas.data!.map((t) => {
                    const tr = t.trilhas as unknown as { id: string; nome: string };
                    return <li key={t.id} className="flex flex-wrap items-center gap-2"><Link className="hover:text-rosa-700" href={`/trilhas/${tr.id}`}>{tr.nome}</Link>
                      <Selo valor={t.status}>{rotulo(INSCRICAO_STATUS, t.status)}</Selo>
                      <span className="text-xs text-tinta-fraca">inscrita em {f.data(t.inscrita_em)}{t.concluida_em && ` · concluída em ${f.data(t.concluida_em)}`}</span></li>;
                  })}</ul>
                )}
              </div>
              <div className="p-5">
                <h3 className="mb-2 text-[13px] font-semibold text-tinta-suave">Oportunidades encaminhadas</h3>
                {!(oport.data ?? []).length ? <p className="text-sm text-tinta-fraca">Nenhuma oportunidade encaminhada.</p> : (
                  <ul className="space-y-1.5 text-sm">{oport.data!.map((o) => {
                    const op = o.oportunidades as unknown as { titulo: string; prazo: string | null };
                    return <li key={o.oportunidade_id}>{op.titulo} <span className="text-xs text-tinta-fraca">· encaminhada em {f.data(o.encaminhada_em)}
                      {o.manifestou_interesse === true && " · manifestou interesse"}{o.manifestou_interesse === false && " · sem interesse"}</span></li>;
                  })}</ul>
                )}
              </div>
            </div>
          </Cartao>
        </div>

        <div className="space-y-6">
          <Cartao titulo="Jornada">
            <div className="space-y-3 p-5 text-sm">
              <p>Etapa atual: <strong>{etapa?.nome ?? "Não definida"}</strong>{a.etapa_desde && <span className="text-tinta-fraca"> · desde {f.data(a.etapa_desde)}</span>}</p>
              <p>Último acompanhamento: <strong>{a.ultimo_acompanhamento_em ? f.data(a.ultimo_acompanhamento_em) : "nenhum"}</strong></p>
              {a.proxima_acao && <p>Próxima ação: {a.proxima_acao}{a.proxima_acao_em && <span className={a.proxima_acao_em < hojeISO() ? " text-vermelho-700" : " text-tinta-fraca"}> · {f.data(a.proxima_acao_em)}</span>}</p>}
            </div>
            {edita && (
              <div className="border-t border-linha"><Formulario acao={moverEtapa} enviar="Atualizar jornada" colunas={1} campos={[
                { nome: "associada_id", rotulo: "", tipo: "oculto" },
                { nome: "etapa_id", rotulo: "Mover para a etapa", tipo: "select", opcoes: etapas.filter((e) => e.ativo).map((e) => ({ valor: e.id, rotulo: `${e.ordem}. ${e.nome}` })) },
                { nome: "proxima_acao", rotulo: "Próxima ação recomendada" },
                { nome: "proxima_acao_em", rotulo: "Data", tipo: "data" },
              ]} valores={{ associada_id: id, etapa_id: etapa?.id, proxima_acao: a.proxima_acao, proxima_acao_em: a.proxima_acao_em }} /></div>
            )}
            <div className="border-t border-linha p-5">
              <h3 className="mb-2 text-[13px] font-semibold text-tinta-suave">Movimentações</h3>
              {!(hist.data ?? []).length ? <p className="text-sm text-tinta-fraca">Nenhuma movimentação.</p> : (
                <ol className="space-y-2 text-sm">{hist.data!.map((h) => (
                  <li key={h.id}><span className="text-tinta-fraca">{f.data(h.movido_em)}</span> · {(h.etapa_anterior as unknown as { nome: string } | null)?.nome ?? "Início"} → <strong>{(h.etapa_nova as unknown as { nome: string } | null)?.nome ?? "Sem etapa"}</strong></li>
                ))}</ol>
              )}
            </div>
          </Cartao>

          <Cartao titulo="Projetos e programas">
            {!(projetos.data ?? []).length ? <p className="p-5 text-sm text-tinta-fraca">Sem vínculos com projetos.</p> : (
              <ul className="divide-y divide-linha">{projetos.data!.map((p) => (
                <li key={p.projeto_id} className="px-5 py-3 text-sm">
                  <Link href={`/projetos/${p.projeto_id}`} className="font-medium hover:text-rosa-700">{(p.projetos as unknown as { nome: string }).nome}</Link>
                  <p className="text-xs text-tinta-fraca">{rotulo(FUNCAO_PARTICIPANTE, p.funcao)} · desde {f.data(p.desde)}{p.ate && ` até ${f.data(p.ate)}`}</p>
                  {!p.ate && edita && <div className="mt-1"><BotaoAcao acao={encerrarVinculoProjeto} rotulo="Encerrar vínculo" confirmar="Encerrar?" campos={{ associada_id: id, projeto_id: p.projeto_id }} variante="fantasma" /></div>}
                </li>
              ))}</ul>
            )}
            {edita && <div className="border-t border-linha"><Formulario acao={vincularProjeto} enviar="Vincular" colunas={1} resetarAoSucesso campos={[
              { nome: "associada_id", rotulo: "", tipo: "oculto" },
              { nome: "projeto_id", rotulo: "Projeto", tipo: "select", opcoes: listaProjetos, obrigatorio: true },
              { nome: "funcao", rotulo: "Função", tipo: "select", opcoes: opcoes.funcaoParticipante, semVazio: true },
            ]} valores={{ associada_id: id }} /></div>}
          </Cartao>

          {audit.data && (
            <Cartao titulo="Histórico administrativo">
              {!audit.data.length ? <p className="p-5 text-sm text-tinta-fraca">Sem registros.</p> : (
                <ul className="divide-y divide-linha text-sm">{audit.data.map((x) => (
                  <li key={x.id} className="px-5 py-2.5"><span className="text-tinta-fraca">{f.dataHora(x.created_at)}</span> · {x.acao === "INSERT" ? "Cadastro criado" : x.acao === "DELETE" ? "Removido" : `Alterado: ${x.campos_alterados.join(", ")}`}
                    {x.tabela === "associadas_dados_pessoais" && <span className="text-tinta-fraca"> (dados de contato)</span>}</li>
                ))}</ul>
              )}
            </Cartao>
          )}

          {eGestao(sessao) && !a.anonimizada_em && (
            <Expansivel rotulo="Privacidade e exclusão">
              <div className="space-y-4 p-5 text-sm text-tinta-suave">
                <p><strong className="text-tinta">Anonimizar</strong> remove nome, contatos e acompanhamentos, preservando presenças e vínculos para os indicadores agregados. Use para solicitações de titulares (LGPD).</p>
                <BotaoAcao acao={anonimizarAssociada} rotulo="Anonimizar cadastro" confirmar="Esta ação não pode ser desfeita." campos={{ id }} variante="perigo" />
                <p><strong className="text-tinta">Excluir definitivamente</strong> só é possível quando não há participações, inscrições ou vínculos registrados.</p>
                <BotaoAcao acao={excluirAssociada} rotulo="Excluir definitivamente" confirmar="Excluir sem possibilidade de recuperação?" campos={{ id }} variante="perigo" />
              </div>
            </Expansivel>
          )}
        </div>
      </div>
    </>
  );
}
