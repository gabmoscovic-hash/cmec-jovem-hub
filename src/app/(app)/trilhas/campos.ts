import type { CampoDef } from "@/components/ui/formulario";
import { opcoes, type Opcao } from "@/lib/rotulos";

export const camposTrilha = (membros: Opcao[], projetos: Opcao[]): CampoDef[] => [
  { nome: "id", rotulo: "", tipo: "oculto" },
  { nome: "nome", rotulo: "Nome da trilha", obrigatorio: true },
  { nome: "status", rotulo: "Status", tipo: "select", opcoes: opcoes.trilhaStatus, semVazio: true },
  { nome: "responsavel_id", rotulo: "Responsável", tipo: "select", opcoes: membros },
  { nome: "projeto_id", rotulo: "Projeto", tipo: "select", opcoes: projetos, ajuda: "Ex.: Projeto Trilhas." },
  { nome: "publico_alvo", rotulo: "Público-alvo", inteira: true },
  { nome: "objetivo", rotulo: "Objetivo", tipo: "textarea" },
  { nome: "descricao", rotulo: "Descrição", tipo: "textarea" },
  { nome: "competencias", rotulo: "Competências trabalhadas", tipo: "textarea" },
  { nome: "criterios_conclusao", rotulo: "Critérios de conclusão", tipo: "textarea", ajuda: "O sistema exige todos os módulos concluídos para registrar a conclusão." },
];
