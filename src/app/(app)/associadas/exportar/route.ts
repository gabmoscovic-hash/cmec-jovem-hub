import { obterSessao } from "@/lib/auth";
import { podeVerAssociadas } from "@/lib/permissoes";
import { consultarAssociadas } from "@/lib/consultas/associadas";
import { gerarCSV, respostaCSV } from "@/lib/csv";
import { hojeISO } from "@/lib/regras";

/**
 * Exportação dos cadastros filtrados. Por privacidade, NÃO inclui e-mail, telefone,
 * data de nascimento ou observações — esses dados só aparecem no perfil individual.
 */
export async function GET(request: Request) {
  const s = await obterSessao();
  if (!s || !podeVerAssociadas(s)) return new Response("Sem permissão.", { status: 403 });
  const sp = Object.fromEntries(new URL(request.url).searchParams.entries());
  const { data, error } = await consultarAssociadas(sp, false);
  if (error) return new Response("Não foi possível gerar a exportação.", { status: 500 });
  const linhas = (data ?? []).map((a) => [
    a.nome_completo, a.nome_preferencia, (a.status_associada as unknown as { nome: string }).nome,
    (a.etapas_jornada as unknown as { nome: string } | null)?.nome, a.cidade, a.estado, a.instituicao_ensino, a.curso,
    a.area_interesse, a.data_entrada, a.origem_contato, (a.membros_equipe as unknown as { nome: string } | null)?.nome,
    a.publico_menor, a.updated_at?.slice(0, 10),
  ]);
  const csv = gerarCSV(["Nome completo", "Nome de preferência", "Status", "Etapa da jornada", "Cidade", "UF", "Instituição", "Curso",
    "Área de interesse", "Data de entrada", "Origem", "Responsável", "Iniciativa para menores", "Atualizado em"], linhas);
  return respostaCSV(`associadas-${hojeISO()}.csv`, csv);
}
