import type { CampoDef } from "@/components/ui/formulario";
import { opcoes, type Opcao } from "@/lib/rotulos";

export const camposEvento = (membros: Opcao[], projetos: Opcao[]): CampoDef[] => [
  { nome: "id", rotulo: "", tipo: "oculto" },
  { nome: "nome", rotulo: "Nome", obrigatorio: true, inteira: true },
  { nome: "categoria", rotulo: "Categoria", tipo: "select", opcoes: opcoes.eventoCategoria, semVazio: true },
  { nome: "status", rotulo: "Status", tipo: "select", opcoes: opcoes.eventoStatus, semVazio: true, ajuda: "“Realizado” só é aceito após o início." },
  { nome: "inicio", rotulo: "Início", tipo: "datahora", ajuda: "Horário de Brasília. Pode ficar em branco enquanto o evento estiver em prospecção." },
  { nome: "fim", rotulo: "Término", tipo: "datahora" },
  { nome: "formato", rotulo: "Formato", tipo: "select", opcoes: opcoes.eventoFormato, semVazio: true },
  { nome: "local", rotulo: "Local ou link da sala" },
  { nome: "responsavel_id", rotulo: "Responsável", tipo: "select", opcoes: membros },
  { nome: "projeto_id", rotulo: "Projeto relacionado", tipo: "select", opcoes: projetos },
  { nome: "publico_alvo", rotulo: "Público-alvo" },
  { nome: "capacidade", rotulo: "Capacidade", tipo: "numero" },
  { nome: "link_inscricao", rotulo: "Link de inscrição", tipo: "url", ajuda: "Link externo, cadastrado manualmente." },
  { nome: "custo_registrado", rotulo: "Custo registrado (R$)", tipo: "valor", ajuda: "Somente se necessário e autorizado." },
  { nome: "descricao", rotulo: "Descrição", tipo: "textarea" },
  { nome: "materiais_necessarios", rotulo: "Materiais necessários", tipo: "textarea" },
  { nome: "resultados_esperados", rotulo: "Resultados esperados", tipo: "textarea" },
];
