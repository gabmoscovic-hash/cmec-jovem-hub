import type { CampoDef } from "@/components/ui/formulario";
import type { Opcao } from "@/lib/rotulos";

export const camposReuniao = (membros: Opcao[], projetos: Opcao[]): CampoDef[] => [
  { nome: "id", rotulo: "", tipo: "oculto" },
  { nome: "titulo", rotulo: "Título", obrigatorio: true },
  { nome: "data", rotulo: "Data e horário", tipo: "datahora", obrigatorio: true },
  { nome: "projeto_id", rotulo: "Projeto relacionado", tipo: "select", opcoes: projetos },
  { nome: "participantes", rotulo: "Participantes (integrantes da equipe)", tipo: "multiselect", opcoes: membros, ajuda: "Registre apenas quem efetivamente participou." },
  { nome: "pauta", rotulo: "Pauta", tipo: "textarea" },
  { nome: "resumo", rotulo: "Resumo", tipo: "textarea", ajuda: "Não atribua falas a pessoas que não estejam registradas como participantes." },
];
