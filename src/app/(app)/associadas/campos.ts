import type { CampoDef } from "@/components/ui/formulario";
import { opcoes, type Opcao } from "@/lib/rotulos";

export function camposAssociada(o: { status: Opcao[]; etapas: Opcao[]; membros: Opcao[]; incluiPessoais: boolean }): CampoDef[] {
  const grupos: { titulo: string; campos: CampoDef[] }[] = [
    { titulo: "Identificação", campos: [
      { nome: "nome_completo", rotulo: "Nome completo", obrigatorio: true },
      { nome: "nome_preferencia", rotulo: "Nome de preferência", ajuda: "Como ela prefere ser chamada (opcional)." },
      { nome: "cidade", rotulo: "Cidade" },
      { nome: "estado", rotulo: "Estado (UF)", placeholder: "SP" },
      { nome: "publico_menor", rotulo: "Participa de iniciativa para menores de idade (15 a 18 anos)", tipo: "checkbox", inteira: true,
        ajuda: "Ativa restrições adicionais de acesso aos dados pessoais e ao acompanhamento." },
    ] },
    { titulo: "Situação e acompanhamento", campos: [
      { nome: "status_id", rotulo: "Status institucional", tipo: "select", opcoes: o.status, obrigatorio: true, ajuda: "Diferente da etapa da jornada. Alteração restrita à presidência, a Relações Internas ou à responsável." },
      { nome: "trilha", rotulo: "Trilha", tipo: "select", opcoes: opcoes.trilhaJovem, ajuda: "Essência: 15 a 18 anos · Liderança: 19 a 24 anos." },
      { nome: "etapa_id", rotulo: "Degrau da Escada da Liderança", tipo: "select", opcoes: o.etapas },
      { nome: "responsavel_id", rotulo: "Responsável pelo acompanhamento", tipo: "select", opcoes: o.membros },
      { nome: "data_entrada", rotulo: "Data de entrada no programa", tipo: "data" },
      { nome: "origem_contato", rotulo: "Origem do contato ou recrutamento", placeholder: "Ex.: CMEC Jovem na Sua Escola, indicação, evento…" },
    ] },
    { titulo: "Perfil", campos: [
      { nome: "possui_empresa", rotulo: "Tem empresa?", tipo: "select", opcoes: [{ valor: "sim", rotulo: "Sim" }, { valor: "nao", rotulo: "Não" }] },
      { nome: "empresa", rotulo: "Nome / área da empresa" },
      { nome: "area_interesse", rotulo: "Mercado de interesse", placeholder: "Ex.: mercado financeiro, moda, tecnologia…" },
      { nome: "sobre", rotulo: "Sobre ela", tipo: "textarea", inteira: true, ajuda: "Trajetória, objetivos, como pode contribuir. Não registre informações de saúde, financeiras ou familiares." },
    ] },
    { titulo: "Formação e interesses", campos: [
      { nome: "instituicao_ensino", rotulo: "Instituição de ensino" },
      { nome: "curso", rotulo: "Curso" },
      { nome: "etapa_formacao", rotulo: "Semestre ou etapa de formação" },
      { nome: "interesses_desenvolvimento", rotulo: "Interesses de desenvolvimento", tipo: "textarea" },
      { nome: "experiencia_empreendedorismo", rotulo: "Experiência com empreendedorismo", tipo: "textarea" },
      { nome: "experiencia_lideranca", rotulo: "Experiência em liderança", tipo: "textarea" },
    ] },
  ];
  if (o.incluiPessoais) {
    grupos.push({ titulo: "Contato e consentimentos (acesso restrito)", campos: [
      { nome: "inclui_pessoais", rotulo: "", tipo: "oculto" },
      { nome: "email", rotulo: "E-mail", tipo: "email" },
      { nome: "telefone", rotulo: "Telefone", tipo: "tel" },
      { nome: "data_nascimento", rotulo: "Data de nascimento", tipo: "data", ajuda: "Somente quando necessária. A faixa etária é calculada automaticamente." },
      { nome: "observacoes_administrativas", rotulo: "Observações administrativas (não sensíveis)", tipo: "textarea",
        ajuda: "Não registre informações de saúde, financeiras, familiares ou avaliações pessoais." },
      { nome: "consentimento_comunicacao", rotulo: "Autorizou receber comunicações do CMEC Jovem", tipo: "checkbox", inteira: true },
      { nome: "consentimento_uso_imagem", rotulo: "Autorizou o uso de imagem", tipo: "checkbox", inteira: true },
      { nome: "autorizacao_responsavel_legal", rotulo: "Autorização da(o) responsável legal registrada (menores de idade)", tipo: "checkbox", inteira: true },
    ] });
  }
  return grupos.flatMap((g, i) => [{ nome: `$titulo${i}`, rotulo: g.titulo, tipo: "titulo" as const }, ...g.campos]);
}
