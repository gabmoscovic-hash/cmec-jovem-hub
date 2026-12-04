import type { CampoDef } from "@/components/ui/formulario";
import { opcoes, type Opcao } from "@/lib/rotulos";

export const camposProjeto = (membros: Opcao[], areas: Opcao[] = opcoes.area): CampoDef[] => [
  { nome: "id", rotulo: "", tipo: "oculto" },
  { nome: "$equipe", rotulo: "", tipo: "oculto" },
  { nome: "nome", rotulo: "Nome", obrigatorio: true, inteira: true },
  { nome: "descricao", rotulo: "Descrição", tipo: "textarea" },
  { nome: "objetivo", rotulo: "Objetivo", tipo: "textarea" },
  { nome: "publico_alvo", rotulo: "Público-alvo" },
  { nome: "area", rotulo: "Área responsável", tipo: "select", opcoes: areas, semVazio: true, ajuda: "Define quem pode editar o projeto: a presidência e a vice-presidência da área." },
  { nome: "responsavel_id", rotulo: "Responsável", tipo: "select", opcoes: membros },
  { nome: "status", rotulo: "Status", tipo: "select", opcoes: opcoes.projetoStatus, semVazio: true, ajuda: "Não pode ser “Concluído” com entregas obrigatórias pendentes." },
  { nome: "prioridade", rotulo: "Prioridade", tipo: "select", opcoes: opcoes.prioridade, semVazio: true },
  { nome: "data_inicio", rotulo: "Data de início", tipo: "data" },
  { nome: "data_prevista_conclusao", rotulo: "Conclusão prevista", tipo: "data" },
  { nome: "orcamento_previsto", rotulo: "Orçamento previsto (R$)", tipo: "valor", ajuda: "Somente se necessário e autorizado." },
  { nome: "equipe", rotulo: "Equipe envolvida", tipo: "multiselect", opcoes: membros },
  { nome: "indicadores", rotulo: "Indicadores do projeto", tipo: "textarea", ajuda: "Como o resultado será medido." },
  { nome: "resultados", rotulo: "Resultados registrados", tipo: "textarea", ajuda: "Registre somente resultados efetivamente observados." },
  { nome: "situacao_manual", rotulo: "Avaliação administrativa (opcional)", tipo: "select", opcoes: opcoes.situacaoManual, ajuda: "Separada do progresso calculado." },
  { nome: "situacao_justificativa", rotulo: "Justificativa da avaliação" },
  { nome: "observacoes", rotulo: "Observações", tipo: "textarea" },
];
