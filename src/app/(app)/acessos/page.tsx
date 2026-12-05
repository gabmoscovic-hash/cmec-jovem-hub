import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { ROTULO_PAPEL, eGestao, podeEditar } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesMembros } from "@/lib/dados";
import { TOM_AREA } from "@/lib/cores-area";
import { AREA, rotulo, opcoes } from "@/lib/rotulos";
import { Aviso, CabecalhoPagina, Cartao, Selo, Vazio } from "@/components/ui/basicos";
import { BotaoAcao, Expansivel, Formulario, type CampoDef } from "@/components/ui/formulario";
import { param, type Params } from "@/components/ui/listas";
import { excluirAcessoPrevisto, salvarAcessoPrevisto, salvarConta } from "@/app/acoes/modulos";

export const metadata: Metadata = { title: "Acessos e contas" };

export default async function Acessos({ searchParams }: { searchParams: Promise<Params> }) {
  const sessao = await exigirSessao(podeEditar);
  const sp = await searchParams;
  const gestao = eGestao(sessao);
  const s = await criarClienteServidor();
  const [{ data: contas }, previstos, perfis, membros] = await Promise.all([
    s.from("contas_oficiais").select("*, membros_equipe(nome)").order("conta"),
    gestao ? s.from("acessos_previstos").select("*").order("nome") : Promise.resolve({ data: null }),
    gestao ? s.from("perfis").select("email, papel, ativo") : Promise.resolve({ data: null }),
    opcoesMembros(),
  ]);
  const emEdicao = (contas ?? []).find((c) => c.id === param(sp, "editar"));
  const camposConta: CampoDef[] = [
    { nome: "id", rotulo: "", tipo: "oculto" },
    { nome: "conta", rotulo: "Conta / plataforma", obrigatorio: true },
    { nome: "login", rotulo: "Login ou @", obrigatorio: true },
    { nome: "responsavel_id", rotulo: "Responsável", tipo: "select", opcoes: membros },
    { nome: "dois_fatores", rotulo: "Verificação em duas etapas", obrigatorio: true, placeholder: "ativa / a configurar" },
    { nome: "onde_senha", rotulo: "Onde a senha está guardada", inteira: true, ajuda: "Ex.: gerenciador de senhas da diretoria. Nunca escreva a senha aqui." },
  ];
  const opcoesPapel = (["presidencia", "vice_presidencia", "coordenacao", "equipe", "consulta", "associada"] as const).map((p) => ({ valor: p, rotulo: ROTULO_PAPEL[p] }));
  const contaDe = new Map((perfis.data ?? []).map((p) => [String(p.email).toLowerCase(), p]));

  return (
    <>
      <CabecalhoPagina titulo="Acessos e contas oficiais" descricao="Quem entra no Hub e com qual área, e as contas oficiais do CMEC Jovem SP. Senhas nunca ficam no Hub." />

      {gestao && previstos.data && (
        <Cartao titulo="Quem pode entrar no Hub" className="mb-6">
          <div className="px-5 pt-4"><Aviso tom="rosa">
            Cada pessoa entra com o próprio e-mail e senha. Autorize o e-mail aqui e envie o convite pelo Supabase (Authentication → Users → Invite user).
            Ao aceitar, ela recebe automaticamente o papel e a área abaixo. Qualquer outro e-mail entra <strong>sem acesso</strong>.
          </Aviso></div>
          <div className="overflow-x-auto"><table className="tabela mt-2">
            <thead><tr><th>Pessoa</th><th>Papel</th><th>Área (o que pode editar)</th><th>Conta criada?</th><th /></tr></thead>
            <tbody>{previstos.data.map((a) => {
              const conta = contaDe.get(a.email);
              return (
                <tr key={a.email}>
                  <td><p className="font-medium">{a.nome}</p><p className="text-xs text-tinta-fraca">{a.email}</p></td>
                  <td>{rotulo(ROTULO_PAPEL, a.papel)}</td>
                  <td>{a.papel === "presidencia" ? <Selo tom="rosa">Tudo</Selo> : a.area ? <Selo tom={TOM_AREA[a.area] ?? "neutro"}>{rotulo(AREA, a.area)}</Selo> : "—"}</td>
                  <td>{conta ? <Selo tom={conta.ativo ? "verde" : "neutro"}>{conta.ativo ? "Sim, ativa" : "Desativada"}</Selo> : <Selo tom="ambar">Aguardando convite</Selo>}</td>
                  <td className="text-right">{a.email !== sessao.email?.toLowerCase() && <BotaoAcao acao={excluirAcessoPrevisto} rotulo="Remover" confirmar="Remover autorização? (a conta existente continua; desative em Configurações)" campos={{ email: a.email }} variante="fantasma" />}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
          <div className="border-t border-linha"><Expansivel rotulo="+ Autorizar novo e-mail"><Formulario acao={salvarAcessoPrevisto} resetarAoSucesso enviar="Autorizar" campos={[
            { nome: "nome", rotulo: "Nome", obrigatorio: true },
            { nome: "email", rotulo: "E-mail", tipo: "email", obrigatorio: true },
            { nome: "papel", rotulo: "Papel", tipo: "select", opcoes: opcoesPapel, semVazio: true },
            { nome: "area", rotulo: "Área", tipo: "select", opcoes: opcoes.area, ajuda: "Vice-presidentes editam só a própria área." },
          ]} valores={{ papel: "vice_presidencia" }} /></Expansivel></div>
          <p className="border-t border-linha px-5 py-3 text-xs text-tinta-fraca">Para trocar o papel ou a área de quem já tem conta, autorize de novo o mesmo e-mail ou use <Link href="/configuracoes" className="underline">Configurações</Link>.</p>
        </Cartao>
      )}

      {gestao && emEdicao && (
        <Cartao titulo={`Editar · ${emEdicao.conta}`} className="mb-6" acao={<Link href="/acessos" className="text-sm text-tinta-suave hover:underline">Cancelar</Link>}>
          <Formulario acao={salvarConta} campos={camposConta} valores={emEdicao} />
        </Cartao>
      )}

      <Cartao titulo="Contas oficiais">
        {!contas?.length ? <Vazio icone={KeyRound} titulo="Nenhuma conta registrada" /> : (
          <div className="overflow-x-auto"><table className="tabela">
            <thead><tr><th>Conta</th><th>Login</th><th>Responsável</th><th>Duas etapas</th><th>Onde está a senha</th>{gestao && <th />}</tr></thead>
            <tbody>{contas.map((c) => (
              <tr key={c.id}>
                <td className="font-medium">{c.conta}</td>
                <td>{c.login}</td>
                <td className="text-tinta-suave">{(c.membros_equipe as unknown as { nome: string } | null)?.nome ?? "—"}</td>
                <td>{c.dois_fatores}</td>
                <td className="text-tinta-suave">{c.onde_senha ?? "—"}</td>
                {gestao && <td><Link href={`/acessos?editar=${c.id}`} className="text-sm text-rosa-700 hover:underline">Editar</Link></td>}
              </tr>
            ))}</tbody>
          </table></div>
        )}
        <p className="border-t border-linha px-5 py-3 text-xs text-tinta-fraca">Senhas nunca são registradas no Hub. Ative a verificação em duas etapas em todas as contas.</p>
      </Cartao>
      {gestao && !emEdicao && <div className="mt-6"><Expansivel rotulo="+ Registrar conta oficial"><Formulario acao={salvarConta} campos={camposConta} resetarAoSucesso enviar="Registrar" valores={{ dois_fatores: "a configurar" }} /></Expansivel></div>}
    </>
  );
}
