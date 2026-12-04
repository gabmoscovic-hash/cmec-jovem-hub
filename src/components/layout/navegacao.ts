import type { Acesso } from "@/lib/permissoes";
import { eAssociada, eGestao, podeEditar, podeEditarInternas, podeVerAssociadas } from "@/lib/permissoes";

export type ItemNav = { href: string; rotulo: string; icone: string };
export type GrupoNav = { titulo: string; itens: ItemNav[] };

export function navegacaoPara(a: Acesso): GrupoNav[] {
  if (eAssociada(a)) return [{ titulo: "", itens: [{ href: "/ceci", rotulo: "Ceci, a corujinha", icone: "Bird" }] }];
  const pessoas: ItemNav[] = [
    ...(podeVerAssociadas(a) ? [
      { href: "/associadas", rotulo: "Associadas", icone: "Users" },
      ...(podeEditarInternas(a) ? [{ href: "/banco-de-dados", rotulo: "Banco de dados", icone: "Database" }] : []),
      { href: "/jornada", rotulo: "Jornada e trilhas", icone: "Route" },
    ] : []),
    { href: "/equipe", rotulo: "Equipe", icone: "UserCog" },
  ];
  return [
    { titulo: "", itens: [{ href: "/", rotulo: "Visão geral", icone: "LayoutDashboard" }] },
    { titulo: "Pessoas", itens: pessoas },
    { titulo: "Execução", itens: [
      { href: "/projetos", rotulo: "Projetos", icone: "FolderKanban" },
      { href: "/tarefas", rotulo: "Tarefas e agenda", icone: "ListChecks" },
      { href: "/eventos", rotulo: "Eventos", icone: "CalendarDays" },
      { href: "/reunioes", rotulo: "Reuniões e decisões", icone: "NotebookPen" },
    ] },
    { titulo: "Desenvolvimento", itens: [
      { href: "/trilhas", rotulo: "Capacitações", icone: "GraduationCap" },
      { href: "/oportunidades", rotulo: "Oportunidades", icone: "Sparkles" },
    ] },
    { titulo: "Relacionamento", itens: [
      ...(podeEditar(a) ? [{ href: "/whatsapp", rotulo: "Grupo do WhatsApp", icone: "MessageCircle" }] : []),
      { href: "/ceci", rotulo: "Ceci, a corujinha", icone: "Bird" },
      { href: "/parcerias", rotulo: "Parcerias", icone: "Handshake" },
      { href: "/cidades", rotulo: "Cidades de SP", icone: "MapPin" },
      { href: "/comunicacao", rotulo: "Comunicação", icone: "Megaphone" },
    ] },
    { titulo: "Gestão", itens: [
      { href: "/relatorios", rotulo: "Indicadores", icone: "ChartColumn" },
      { href: "/redes-sociais", rotulo: "Redes sociais", icone: "AtSign" },
      { href: "/documentos", rotulo: "Documentos", icone: "FileText" },
      ...(podeEditar(a) ? [{ href: "/acessos", rotulo: "Acessos e contas", icone: "KeyRound" }] : []),
      ...(eGestao(a) ? [{ href: "/configuracoes", rotulo: "Configurações", icone: "Settings" }] : []),
    ] },
  ];
}
