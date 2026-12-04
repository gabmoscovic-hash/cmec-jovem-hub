import type { Metadata } from "next";
import { exigirSessao } from "@/lib/auth";
import { eGestao, podeAdministrarAcessos, podeConfigurar, papeisAtribuiveis, ePapel, ROTULO_PAPEL } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import * as f from "@/lib/formato";
import { opcoes } from "@/lib/rotulos";
import { Aviso, CabecalhoPagina, Cartao, Selo } from "@/components/ui/basicos";
import { BotaoAcao, Expansivel, Formulario } from "@/components/ui/formulario";
import { SeletorRapido } from "@/components/ui/seletor-rapido";
import { alterarArea, alterarPapel, alternarAcesso, salvarEtapaJornada, salvarParametro, salvarStatus, vincularMembro } from "@/app/acoes/configuracoes";

export const metadata: Metadata = { title: "Configurações" };

export default async function Configuracoes() {
  const sessao = await exigirSessao(podeConfigurar);
  const s = await criarClienteServidor();
  const gestao = eGestao(sessao);
  const acessos = podeAdministrarAcessos(sessao);
  const [perfis, membros, status, etapas, params] = await Promise.all([
    acessos ? s.from("perfis").select("id, nome, email, papel, area, ativo, created_at").order("created_at") : Promise.resolve({ data: null }),
    s.from("membros_equipe").select("id, nome, cargo, perfil_id").order("nome"),
    s.from("status_associada").select("*").order("ordem"),
    s.from("etapas_jornada").select("*").order("ordem"),
    s.from("configuracoes").select("chave, valor, descricao").order("chave"),
  ]);
  const opcoesPapel = papeisAtribuiveis(sessao).map((p) => ({ valor: p, rotulo: ROTULO_PAPEL[p] }));
  const opcoesMembro = (membros.data ?? []).map((m) => ({ valor: m.id, rotulo: `${m.nome} — ${m.cargo}` }));

  return (
    <>
      <CabecalhoPagina titulo="Configurações" descricao="Acessos, papéis e parâmetros do sistema. Alterações relevantes ficam registradas na auditoria." />
      <div className="space-y-6">
        {perfis.data && (
          <Cartao titulo="Usuárias e acessos">
            <div className="px-5 pt-4"><Aviso tom="rosa">
              Para dar acesso a alguém, autorize o e-mail em <a href="/acessos" className="underline">Acessos e contas</a> e envie o convite pelo painel do Supabase (Authentication → Users → Invite user). E-mails não autorizados entram <strong>sem acesso</strong>.
              O cadastro público deve permanecer desativado no Supabase.
            </Aviso></div>
            <div className="overflow-x-auto"><table className="tabela mt-2">
              <thead><tr><th>Usuária</th><th>Papel</th><th>Área</th><th>Integrante da equipe vinculada</th><th>Situação</th><th>Criada em</th></tr></thead>
              <tbody>{perfis.data.map((p) => {
                const vinculo = membros.data?.find((m) => m.perfil_id === p.id);
                const propria = p.id === sessao.userId;
                return (
                  <tr key={p.id}>
                    <td><p className="font-medium">{p.nome || "—"}</p><p className="text-xs text-tinta-fraca">{p.email}</p></td>
                    <td>{propria || (p.papel === "presidencia" && sessao.papel !== "presidencia") ? <Selo tom="rosa">{ePapel(p.papel) ? ROTULO_PAPEL[p.papel] : p.papel}</Selo>
                      : <SeletorRapido acao={alterarPapel} nome="papel" rotulo={`Papel de ${p.email}`} opcoes={opcoesPapel} valor={p.papel} campos={{ id: p.id }} />}</td>
                    <td><SeletorRapido acao={alterarArea} nome="area" rotulo={`Área de ${p.email}`} opcoes={opcoes.area} valor={p.area ?? ""} campos={{ id: p.id }} /></td>
                    <td>{gestao ? <SeletorRapido acao={vincularMembro} nome="membro_id" rotulo="Integrante vinculada" opcoes={opcoesMembro} valor={vinculo?.id} campos={{ perfil_id: p.id }} /> : vinculo?.nome ?? "—"}</td>
                    <td>{propria ? <Selo tom="verde">Você</Selo> : <BotaoAcao acao={alternarAcesso} rotulo={p.ativo ? "Desativar" : "Reativar"} confirmar={p.ativo ? "Desativar acesso?" : undefined} campos={{ id: p.id, ativo: p.ativo ? "0" : "1" }} variante="fantasma" />}</td>
                    <td className="tabular-nums text-tinta-fraca">{f.data(p.created_at)}</td>
                  </tr>
                );
              })}</tbody>
            </table></div>
            <p className="border-t border-linha px-5 py-3 text-xs text-tinta-fraca">Somente a presidência altera papéis e áreas. A área define o que cada vice-presidente pode editar.</p>
          </Cartao>
        )}

        <Cartao titulo="Parâmetros">
          <ul className="divide-y divide-linha">{(params.data ?? []).filter((p) => p.chave !== "fuso_horario").map((p) => (
            <li key={p.chave} className="px-5 py-3">
              <p className="text-sm font-medium">{p.descricao}</p>
              <Formulario compacto acao={salvarParametro} enviar="Salvar" colunas={1} campos={[
                { nome: "chave", rotulo: "", tipo: "oculto" },
                { nome: "valor", rotulo: "Valor", tipo: p.chave === "dias_sem_acompanhamento" ? "numero" : p.chave === "definicao_associada" ? "textarea" : "texto" },
              ]} valores={{ chave: p.chave, valor: typeof p.valor === "string" ? p.valor : String(p.valor) }} />
            </li>
          ))}
            <li className="px-5 py-3 text-sm text-tinta-suave">Fuso horário: America/Sao_Paulo (datas, prazos e atrasos).</li>
          </ul>
        </Cartao>

        {gestao && (
          <>
            <Cartao titulo="Status institucional da associada">
              <p className="px-5 pt-4 text-xs text-tinta-fraca">O status é diferente da etapa da jornada. Marque “conta como ativa” para definir o indicador de associadas ativas, conforme o regimento vigente.</p>
              <ul className="divide-y divide-linha">{(status.data ?? []).map((x) => (
                <li key={x.id}><Formulario compacto acao={salvarStatus} enviar="Salvar" colunas={3} campos={[
                  { nome: "id", rotulo: "", tipo: "oculto" }, { nome: "nome", rotulo: "Nome", obrigatorio: true }, { nome: "ordem", rotulo: "Ordem", tipo: "numero" },
                  { nome: "conta_como_ativa", rotulo: "Conta como ativa", tipo: "checkbox" }, { nome: "ativo", rotulo: "Disponível para seleção", tipo: "checkbox" },
                ]} valores={x} /></li>
              ))}</ul>
              <Expansivel rotulo="Novo status"><Formulario acao={salvarStatus} resetarAoSucesso enviar="Criar" colunas={3} campos={[
                { nome: "nome", rotulo: "Nome", obrigatorio: true }, { nome: "ordem", rotulo: "Ordem", tipo: "numero" },
                { nome: "conta_como_ativa", rotulo: "Conta como ativa", tipo: "checkbox" }, { nome: "ativo", rotulo: "Disponível", tipo: "checkbox" },
              ]} valores={{ ativo: true }} /></Expansivel>
            </Cartao>

            <Cartao titulo="Etapas da jornada">
              <p className="px-5 pt-4 text-xs text-tinta-fraca">Proposta operacional inicial, não regimental. Desative em vez de excluir para preservar o histórico.</p>
              <ul className="divide-y divide-linha">{(etapas.data ?? []).map((x) => (
                <li key={x.id}><Formulario compacto acao={salvarEtapaJornada} enviar="Salvar" colunas={3} campos={[
                  { nome: "id", rotulo: "", tipo: "oculto" }, { nome: "ordem", rotulo: "Ordem", tipo: "numero", obrigatorio: true }, { nome: "nome", rotulo: "Nome", obrigatorio: true },
                  { nome: "ativo", rotulo: "Ativa", tipo: "checkbox" }, { nome: "descricao", rotulo: "Descrição", inteira: true },
                ]} valores={x} /></li>
              ))}</ul>
              <Expansivel rotulo="Nova etapa"><Formulario acao={salvarEtapaJornada} resetarAoSucesso enviar="Criar" colunas={3} campos={[
                { nome: "ordem", rotulo: "Ordem", tipo: "numero", obrigatorio: true }, { nome: "nome", rotulo: "Nome", obrigatorio: true },
                { nome: "ativo", rotulo: "Ativa", tipo: "checkbox" }, { nome: "descricao", rotulo: "Descrição", inteira: true },
              ]} valores={{ ativo: true, ordem: (etapas.data?.length ?? 0) + 1 }} /></Expansivel>
            </Cartao>
          </>
        )}
      </div>
    </>
  );
}
