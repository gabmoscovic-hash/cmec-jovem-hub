import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { exigirSessao } from "@/lib/auth";
import { podeEditarInternas } from "@/lib/permissoes";
import { criarClienteServidor } from "@/lib/supabase/server";
import { opcoesMembros, opcoesProjetos } from "@/lib/dados";
import { TRILHA_STATUS, rotulo } from "@/lib/rotulos";
import { CabecalhoPagina, Cartao, Selo, Vazio } from "@/components/ui/basicos";
import { Expansivel, Formulario } from "@/components/ui/formulario";
import { salvarTrilha } from "@/app/acoes/trilhas";
import { camposTrilha } from "./campos";

export const metadata: Metadata = { title: "Trilhas e capacitações" };

const SUGESTOES = ["Liderança", "Empreendedorismo", "Carreira", "Comunicação", "Desenvolvimento profissional", "Networking", "Gestão de projetos", "Organização e planejamento", "Conhecimento do ecossistema empresarial"];

export default async function Trilhas() {
  const sessao = await exigirSessao();
  const s = await criarClienteServidor();
  const [{ data: trilhas }, { data: modulos }, membros, projetos] = await Promise.all([
    s.from("trilhas").select("id, nome, status, objetivo, membros_equipe(nome)").order("nome"),
    s.from("trilha_modulos").select("trilha_id"),
    opcoesMembros(), opcoesProjetos(),
  ]);
  const nMod = (id: string) => (modulos ?? []).filter((m) => m.trilha_id === id).length;
  return (
    <>
      <CabecalhoPagina titulo="Trilhas e capacitações" descricao="Conteúdos formativos e experiências de desenvolvimento. Inscrição, presença e conclusão são registros distintos." />
      <Cartao>
        {!trilhas?.length ? <Vazio icone={GraduationCap} titulo="Nenhuma trilha cadastrada">Crie uma trilha, adicione módulos e registre as inscrições.</Vazio> : (
          <div className="overflow-x-auto"><table className="tabela">
            <thead><tr><th>Trilha</th><th>Status</th><th>Responsável</th><th className="text-right">Módulos</th></tr></thead>
            <tbody>{trilhas.map((t) => (
              <tr key={t.id}>
                <td><Link href={`/trilhas/${t.id}`} className="font-medium hover:text-rosa-700">{t.nome}</Link>{t.objetivo && <p className="line-clamp-1 text-xs text-tinta-fraca">{t.objetivo}</p>}</td>
                <td><Selo valor={t.status}>{rotulo(TRILHA_STATUS, t.status)}</Selo></td>
                <td className="text-tinta-suave">{(t.membros_equipe as unknown as { nome: string } | null)?.nome ?? "—"}</td>
                <td className="text-right tabular-nums">{nMod(t.id)}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Cartao>
      {podeEditarInternas(sessao) && (
        <div className="mt-6"><Expansivel rotulo="+ Criar trilha">
          <p className="px-5 pt-4 text-xs text-tinta-fraca">Temas sugeridos para estruturação (não constituem currículo oficial aprovado): {SUGESTOES.join(", ")}.</p>
          <Formulario acao={salvarTrilha} campos={camposTrilha(membros, projetos)} valores={{ status: "planejamento" }} enviar="Criar trilha" />
        </Expansivel></div>
      )}
    </>
  );
}
