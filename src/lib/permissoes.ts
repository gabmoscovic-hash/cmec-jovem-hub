/**
 * Espelho das funções de permissão do banco (schema app). O banco (RLS) é a
 * fonte de verdade; estas funções servem para decidir o que exibir e para
 * bloquear cedo, no servidor, ações que o banco recusaria.
 */
export const PAPEIS = [
  "sem_acesso",
  "admin_sistema",
  "presidencia",
  "vice_presidencia",
  "coordenacao",
  "equipe",
  "consulta",
  "associada",
] as const;
export type Papel = (typeof PAPEIS)[number];

export const ROTULO_PAPEL: Record<Papel, string> = {
  sem_acesso: "Sem acesso (aguardando autorização)",
  admin_sistema: "Administradora do sistema",
  presidencia: "Presidência",
  vice_presidencia: "Vice-presidência",
  coordenacao: "Coordenação de projetos",
  equipe: "Equipe operacional",
  consulta: "Consulta institucional",
  associada: "Associada (conversa com a Ceci)",
};

export const ePapel = (v: unknown): v is Papel => typeof v === "string" && (PAPEIS as readonly string[]).includes(v);

export const AREAS = ["presidencia", "marketing", "relacoes_externas", "relacoes_internas"] as const;
export type Area = (typeof AREAS)[number];
export const eArea = (v: unknown): v is Area => typeof v === "string" && (AREAS as readonly string[]).includes(v);
export const ROTULO_AREA: Record<Area, string> = {
  presidencia: "Presidência",
  marketing: "Marketing",
  relacoes_externas: "Relações Externas",
  relacoes_internas: "Relações Internas",
};

/** Quem está agindo: papel de acesso + área da diretoria. */
export type Acesso = { papel: Papel; area: Area | null };

/** Acesso total: somente a presidência. */
export const eGestao = (a: Acesso) => a.papel === "presidencia";
export const podeLer = (a: Acesso) => a.papel !== "sem_acesso" && a.papel !== "associada";
/** Associadas entram no Hub só para conversar com a Ceci. */
export const eAssociada = (a: Acesso) => a.papel === "associada";
export const podeUsarCeci = (a: Acesso) => a.papel !== "sem_acesso";
export const podeEditar = (a: Acesso) => ["presidencia", "vice_presidencia", "coordenacao", "equipe"].includes(a.papel);
/** Presidência, ou integrante (vice/coordenação/equipe) da área indicada. Espelha app.pode_area(). */
export const podeArea = (a: Acesso, area: Area | null | undefined) =>
  eGestao(a) || (podeEditar(a) && !!area && a.area === area);

/** Cadastros individuais de associadas (nomes, perfis): só quem opera. */
export const podeVerAssociadas = podeEditar;
export const podeEditarAssociadas = (a: Acesso) => podeArea(a, "relacoes_internas");
export const podeEditarEventos = (a: Acesso) => podeArea(a, "relacoes_externas");
export const podeEditarParcerias = (a: Acesso) => podeArea(a, "relacoes_externas");
export const podeEditarMarketing = (a: Acesso) => podeArea(a, "marketing");
export const podeEditarInternas = (a: Acesso) => podeArea(a, "relacoes_internas");
export const podeAdministrarAcessos = eGestao;
export const podeExcluir = eGestao;
/** Cria projeto: presidência (qualquer área) ou vice na própria área. */
export const podeCriarProjeto = (a: Acesso) => eGestao(a) || (podeEditar(a) && !!a.area);
export const areasDeProjeto = (a: Acesso): Area[] => (eGestao(a) ? [...AREAS] : a.area && podeEditar(a) ? [a.area] : []);
export const podeGerirEquipe = eGestao;
export const podeConfigurar = eGestao;

/** Papéis que uma usuária pode atribuir a outra (somente a presidência). */
export function papeisAtribuiveis(quem: Acesso): Papel[] {
  return eGestao(quem) ? [...PAPEIS] : [];
}

/** Presença/inscrição em eventos: Relações Externas (organização) ou Internas (acompanhamento). */
export const podeEventosOuInternas = (a: Acesso) => podeArea(a, "relacoes_externas") || podeArea(a, "relacoes_internas");
