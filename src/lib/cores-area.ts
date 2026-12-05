import type { Tom } from "./rotulos";

/** Cor de cada área da diretoria: Marketing (Manu Mendes) azul, Relações Internas (Letícia) roxo,
 *  Relações Externas (Manu Kimura) rosa. A presidência não tem cor própria. */
export const TOM_AREA: Record<string, Tom> = {
  marketing: "azul",
  relacoes_internas: "roxo",
  relacoes_externas: "rosa",
  presidencia: "neutro",
};

export const PONTO_AREA: Record<string, string> = {
  marketing: "bg-azul-500",
  relacoes_internas: "bg-roxo-500",
  relacoes_externas: "bg-rosa-500",
};

export const CARTAO_AREA: Record<string, string> = {
  marketing: "bg-azul-50 ring-azul-200",
  relacoes_internas: "bg-roxo-50 ring-roxo-200",
  relacoes_externas: "bg-rosa-50 ring-rosa-200",
};

/** Abas do menu que pertencem a cada área (o que cada vice-presidente edita). */
export const AREA_DA_ABA: Record<string, string> = {
  "/redes-sociais": "marketing",
  "/comunicacao": "marketing",
  "/associadas": "relacoes_internas",
  "/banco-de-dados": "relacoes_internas",
  "/jornada": "relacoes_internas",
  "/trilhas": "relacoes_internas",
  "/reunioes": "relacoes_internas",
  "/whatsapp": "relacoes_internas",
  "/eventos": "relacoes_externas",
  "/parcerias": "relacoes_externas",
  "/cidades": "relacoes_externas",
};

export const LEGENDA_AREAS = [
  { area: "marketing", pessoa: "Manu Mendes", rotulo: "Marketing" },
  { area: "relacoes_internas", pessoa: "Letícia", rotulo: "Relações Internas" },
  { area: "relacoes_externas", pessoa: "Manu Kimura", rotulo: "Relações Externas" },
] as const;
