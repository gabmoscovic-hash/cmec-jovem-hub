import type { CampoDef } from "@/components/ui/formulario";
import { opcoes, type Opcao } from "@/lib/rotulos";

export const camposParceiro = (membros: Opcao[], incluiContatos: boolean): CampoDef[] => [
  { nome: "id", rotulo: "", tipo: "oculto" },
  { nome: "nome", rotulo: "Nome da organização", obrigatorio: true, inteira: true },
  { nome: "categoria", rotulo: "Categoria", tipo: "select", opcoes: opcoes.parceriaCategoria, semVazio: true },
  { nome: "etapa", rotulo: "Etapa do relacionamento", tipo: "select", opcoes: opcoes.parceriaEtapa, semVazio: true, ajuda: "Relevância no ecossistema não significa parceria formal." },
  { nome: "evidencia_confirmacao", rotulo: "Registro que comprova a parceria", inteira: true, ajuda: "Obrigatório para “confirmada” ou “em manutenção” (termo, ofício, ata…). Confirmação restrita à gestão." },
  { nome: "tipo_relacionamento", rotulo: "Tipo de relacionamento" },
  { nome: "responsavel_id", rotulo: "Responsável interna", tipo: "select", opcoes: membros },
  { nome: "contato_nome", rotulo: "Pessoa de contato" },
  { nome: "contato_cargo", rotulo: "Cargo do contato" },
  ...(incluiContatos ? [
    { nome: "inclui_contatos", rotulo: "", tipo: "oculto" as const },
    { nome: "email", rotulo: "E-mail do contato (restrito)", tipo: "email" as const },
    { nome: "telefone", rotulo: "Telefone do contato (restrito)", tipo: "tel" as const },
  ] : []),
  { nome: "site", rotulo: "Site", tipo: "url" },
  { nome: "cidade", rotulo: "Cidade" },
  { nome: "proxima_acao", rotulo: "Próxima ação" },
  { nome: "proxima_acao_em", rotulo: "Data da próxima ação", tipo: "data" },
];
