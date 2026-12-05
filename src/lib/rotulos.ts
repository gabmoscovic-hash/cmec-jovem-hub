/** Rótulos em português dos valores enumerados do banco. */
export type Opcao = { valor: string; rotulo: string };
const op = (m: Record<string, string>): Opcao[] => Object.entries(m).map(([valor, rotulo]) => ({ valor, rotulo }));

export const PROJETO_STATUS = { em_prospeccao: "Em prospecção", em_desenvolvimento: "Em desenvolvimento", planejamento: "Planejamento", em_preparacao: "Em preparação", ativo: "Ativo", pausado: "Pausado", concluido: "Concluído", cancelado: "Cancelado" };
export const PRIORIDADE = { baixa: "Baixa", media: "Média", alta: "Alta", urgente: "Urgente" };
export const TAREFA_STATUS = { a_fazer: "A fazer", em_andamento: "Em andamento", aguardando_terceiros: "Aguardando terceiros", bloqueada: "Bloqueada", concluida: "Concluída", cancelada: "Cancelada" };
export const SITUACAO_MANUAL = { no_prazo: "No prazo", atencao: "Atenção", em_risco: "Em risco" };
export const EVENTO_STATUS = { em_prospeccao: "Em prospecção", planejado: "Planejado", confirmado: "Confirmado", realizado: "Realizado", cancelado: "Cancelado" };
export const EVENTO_FORMATO = { presencial: "Presencial", virtual: "Virtual", hibrido: "Híbrido" };
export const EVENTO_CATEGORIA = { reuniao: "Reunião", encontro: "Encontro", capacitacao: "Capacitação", visita: "Visita", palestra: "Palestra", networking: "Networking", institucional: "Institucional", outro: "Outro" };
export const TRILHA_STATUS = { planejamento: "Planejamento", inscricoes_abertas: "Inscrições abertas", em_andamento: "Em andamento", concluida: "Concluída", cancelada: "Cancelada" };
export const INSCRICAO_STATUS = { inscrita: "Inscrita", em_andamento: "Em andamento", concluida: "Concluída", desistente: "Desistente" };
export const OPORTUNIDADE_STATUS = { rascunho: "Rascunho", aberta: "Aberta", encerrada: "Encerrada", cancelada: "Cancelada", prazo_encerrado: "Prazo encerrado" };
export const OPORTUNIDADE_CATEGORIA = { evento: "Evento", curso: "Curso", capacitacao: "Capacitação", mentoria: "Mentoria", networking: "Networking", visita: "Visita institucional", programa: "Programa de desenvolvimento", empreendedorismo: "Empreendedorismo", processo_seletivo: "Processo seletivo", bolsa: "Bolsa / programa educacional", institucional: "Iniciativa institucional", outro: "Outro" };
export const PARCERIA_ETAPA = { identificado: "Identificado", primeiro_contato: "Primeiro contato", em_conversa: "Em conversa", proposta: "Proposta em elaboração", negociacao: "Em negociação", confirmada: "Parceria confirmada", manutencao: "Relacionamento em manutenção", encerrado: "Encerrado" };
export const PARCERIA_CATEGORIA = { ecossistema_cmec: "Instituição do ecossistema CMEC", associacao_comercial: "Associação Comercial", ensino: "Instituição de ensino", empresa: "Empresa", empreendedor: "Empreendedor(a)", patrocinador: "Patrocinador", apoiador: "Apoiador", organizacao_social: "Organização social", eventos: "Parceiro de eventos", outros: "Outros" };
export const INTERACAO_TIPO = { contato: "Contato", reuniao: "Reunião", email: "E-mail", proposta: "Proposta", evento: "Evento", outro: "Outro" };
export const CONTEUDO_STATUS = { ideia: "Ideia", planejamento: "Planejamento", em_producao: "Em produção", em_revisao: "Em revisão", aprovado: "Aprovado", agendado: "Agendado", publicado: "Publicado", cancelado: "Cancelado" };
export const CANAL = { instagram: "Instagram", tiktok: "TikTok", linkedin: "LinkedIn", facebook: "Facebook", whatsapp: "WhatsApp", email: "E-mail", outro: "Outro" };
export const DOCUMENTO_CATEGORIA = { regimentos: "Regimentos", institucionais: "Documentos institucionais", planejamento: "Planejamento estratégico", projetos: "Projetos", atas: "Atas e registros de reuniões", relatorios: "Relatórios", comunicacao: "Materiais de comunicação", apresentacoes: "Apresentações", formularios: "Formulários", modelos: "Modelos de documentos", outros: "Outros" };
export const CLASSIFICACAO = { interno: "Interno (todas as usuárias autorizadas)", restrito: "Restrito (equipe operacional)", confidencial: "Confidencial (somente presidência)" };
export const SITUACAO_MEMBRO = { ativa: "Ativa", licenciada: "Licenciada", encerrada: "Encerrada" };
export const ACOMPANHAMENTO_TIPO = { contato: "Contato", reuniao: "Reunião", mensagem: "Mensagem", integracao: "Integração", orientacao: "Orientação", outro: "Outro" };
export const FUNCAO_PARTICIPANTE = { participante: "Participante", voluntaria: "Voluntária", coordenadora: "Coordenadora", lideranca: "Liderança" };
export const REGISTRO_PROJETO = { risco: "Risco", impedimento: "Impedimento", decisao: "Decisão", resultado: "Resultado", nota: "Nota" };
export const CONVIDADO_PAPEL = { palestrante: "Palestrante", convidada: "Convidada", mediadora: "Mediadora", organizacao: "Organização", outro: "Outro" };

export const AREA = { presidencia: "Presidência", marketing: "Marketing", relacoes_externas: "Relações Externas", relacoes_internas: "Relações Internas" };
export const TRILHA_JOVEM = { essencia: "Trilha Essência (15–18)", lideranca: "Trilha Liderança (19–24)" };
export const REDE = { instagram: "Instagram", tiktok: "TikTok", linkedin: "LinkedIn" };
export const CIDADE_STATUS = { em_prospeccao: "Em prospecção", contato: "Em contato", nucleo_ativo: "Núcleo ativo" };
export const DIA_SEMANA = { 1: "Segunda", 2: "Terça", 3: "Quarta", 4: "Quinta", 5: "Sexta", 6: "Sábado", 7: "Domingo" } as Record<string, string>;

export const opcoes = {
  area: op(AREA), trilhaJovem: op(TRILHA_JOVEM), rede: op(REDE), cidadeStatus: op(CIDADE_STATUS),
  projetoStatus: op(PROJETO_STATUS), prioridade: op(PRIORIDADE), tarefaStatus: op(TAREFA_STATUS), situacaoManual: op(SITUACAO_MANUAL),
  eventoStatus: op(EVENTO_STATUS), eventoFormato: op(EVENTO_FORMATO), eventoCategoria: op(EVENTO_CATEGORIA),
  trilhaStatus: op(TRILHA_STATUS), inscricaoStatus: op(INSCRICAO_STATUS),
  oportunidadeStatus: op(Object.fromEntries(Object.entries(OPORTUNIDADE_STATUS).filter(([k]) => k !== "prazo_encerrado"))),
  oportunidadeCategoria: op(OPORTUNIDADE_CATEGORIA), parceriaEtapa: op(PARCERIA_ETAPA), parceriaCategoria: op(PARCERIA_CATEGORIA),
  interacaoTipo: op(INTERACAO_TIPO), conteudoStatus: op(CONTEUDO_STATUS), canal: op(CANAL), documentoCategoria: op(DOCUMENTO_CATEGORIA),
  classificacao: op(CLASSIFICACAO), situacaoMembro: op(SITUACAO_MEMBRO), acompanhamentoTipo: op(ACOMPANHAMENTO_TIPO),
  funcaoParticipante: op(FUNCAO_PARTICIPANTE), registroProjeto: op(REGISTRO_PROJETO), convidadoPapel: op(CONVIDADO_PAPEL),
};

export function rotulo(mapa: Record<string, string>, v: string | null | undefined): string {
  return v ? mapa[v] ?? v : "—";
}

/** Tom visual de cada situação (usado pelo componente Selo). */
export type Tom = "neutro" | "rosa" | "verde" | "ambar" | "vermelho" | "azul" | "roxo";
export const TOM: Record<string, Tom> = {
  ativo: "verde", concluido: "verde", concluida: "verde", realizado: "verde", publicado: "verde", confirmada: "verde", manutencao: "verde", aberta: "verde", ativa: "verde",
  em_andamento: "azul", em_desenvolvimento: "azul", em_preparacao: "azul", confirmado: "azul", agendado: "azul", aprovado: "azul", inscricoes_abertas: "azul", negociacao: "azul", proposta: "azul", em_conversa: "azul",
  pausado: "ambar", aguardando_terceiros: "ambar", em_revisao: "ambar", prazo_encerrado: "ambar", atencao: "ambar", licenciada: "ambar", alta: "ambar",
  bloqueada: "vermelho", cancelado: "vermelho", cancelada: "vermelho", em_risco: "vermelho", urgente: "vermelho", atrasada: "vermelho",
  planejamento: "rosa", em_prospeccao: "rosa", planejado: "rosa", ideia: "rosa", rascunho: "rosa", identificado: "rosa", a_fazer: "rosa",
};
