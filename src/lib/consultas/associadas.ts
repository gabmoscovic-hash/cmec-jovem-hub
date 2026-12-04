import "server-only";
import { criarClienteServidor } from "@/lib/supabase/server";
import { paginaAtual, param, termoSeguro, type Params } from "@/components/ui/listas";

const ORDENS = { nome: ["nome_completo", true], recentes: ["created_at", false], atualizadas: ["updated_at", false] } as const;

/** Monta a consulta filtrada (reutilizada pela exportação CSV). */
export async function consultarAssociadas(sp: Params, paginar = true) {
  const s = await criarClienteServidor();
  const filtroProjeto = param(sp, "programa");
  const base = "id, nome_completo, nome_preferencia, cidade, estado, instituicao_ensino, curso, area_interesse, data_entrada, origem_contato, publico_menor, created_at, updated_at, arquivada_em, anonimizada_em, ultimo_acompanhamento_em, status_associada!inner(codigo, nome), etapas_jornada(nome), membros_equipe(nome)" as const;
  let q = filtroProjeto
    ? s.from("associadas").select(`${base}, projeto_participantes!inner(projeto_id)` as typeof base, { count: "exact" })
    : s.from("associadas").select(base, { count: "exact" });

  const termo = param(sp, "q") ? termoSeguro(param(sp, "q")!) : "";
  if (termo) {
    const { data: porEmail } = await s.from("associadas_dados_pessoais").select("associada_id").ilike("email", `%${termo}%`).limit(50);
    const ids = (porEmail ?? []).map((x) => x.associada_id);
    q = q.or([`nome_completo.ilike.%${termo}%`, `nome_preferencia.ilike.%${termo}%`, ...(ids.length ? [`id.in.(${ids.join(",")})`] : [])].join(","));
  }
  if (param(sp, "status")) q = q.eq("status_associada.codigo", param(sp, "status")!);
  if (param(sp, "etapa")) q = q.eq("etapa_id", param(sp, "etapa")!);
  if (param(sp, "cidade")) q = q.ilike("cidade", `%${termoSeguro(param(sp, "cidade")!)}%`);
  if (param(sp, "instituicao")) q = q.ilike("instituicao_ensino", `%${termoSeguro(param(sp, "instituicao")!)}%`);
  if (param(sp, "area")) q = q.ilike("area_interesse", `%${termoSeguro(param(sp, "area")!)}%`);
  if (param(sp, "responsavel")) q = q.eq("responsavel_id", param(sp, "responsavel")!);
  if (filtroProjeto) q = q.eq("projeto_participantes.projeto_id", filtroProjeto);
  if (param(sp, "entrada_de")) q = q.gte("data_entrada", param(sp, "entrada_de")!);
  if (param(sp, "entrada_ate")) q = q.lte("data_entrada", param(sp, "entrada_ate")!);
  q = param(sp, "arquivadas") === "1" ? q.not("arquivada_em", "is", null) : q.is("arquivada_em", null);

  const [col, asc] = ORDENS[(param(sp, "ordem") as keyof typeof ORDENS) ?? "nome"] ?? ORDENS.nome;
  q = q.order(col, { ascending: asc });
  if (paginar) { const { de, ate } = paginaAtual(sp); q = q.range(de, ate); }
  return q;
}

