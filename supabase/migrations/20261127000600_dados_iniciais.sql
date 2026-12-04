-- =====================================================================
-- CMEC Jovem Hub — 0006 Dados institucionais iniciais
-- Apenas estrutura e dados de referência fornecidos pela administração.
-- NÃO há associadas, participações, eventos ou resultados fictícios.
-- Todos os registros podem ser editados pela gestão no sistema.
-- =====================================================================

revoke execute on all functions in schema public from public, anon;
grant execute on function public.indicadores_painel(date, date), public.series_mensais(int), public.distribuicoes_associadas(),
  public.indicadores_jornada(date, date, int), public.indicadores_operacionais(date, date), public.atividade_recente(int),
  public.busca_global(text), public.anonimizar_associada(uuid), public.gerar_lembretes_prazos(),
  public.gerar_tarefa_de_encaminhamento(uuid), public.pode_ver_dados_pessoais(uuid) to authenticated;

insert into public.configuracoes (chave, valor, descricao) values
  ('fuso_horario', '"America/Sao_Paulo"', 'Fuso horário usado para datas, prazos e atrasos.'),
  ('dias_sem_acompanhamento', '30', 'Dias sem registro de acompanhamento para sinalizar uma jovem na jornada.'),
  ('nome_nucleo', '"CMEC Jovem — Estado de São Paulo"', 'Nome exibido no sistema e nos relatórios.'),
  ('definicao_associada', '"A definir conforme regimento vigente."', 'Critérios formais de ingresso e desligamento (pendente de definição institucional).')
on conflict (chave) do nothing;

-- Status institucional (configurável). "Conta como ativa" define o indicador de associadas ativas.
insert into public.status_associada (codigo, nome, ordem, conta_como_ativa) values
  ('interessada', 'Interessada', 1, false),
  ('em_contato', 'Em processo de contato', 2, false),
  ('em_integracao', 'Em processo de integração', 3, false),
  ('ativa', 'Ativa', 4, true),
  ('pausada', 'Participação pausada', 5, false),
  ('inativa', 'Inativa', 6, false),
  ('desligada', 'Desligada', 7, false)
on conflict (codigo) do nothing;

-- Etapas da jornada — proposta operacional inicial, não regimental.
insert into public.etapas_jornada (nome, descricao, ordem) values
  ('Descoberta', 'A jovem conhece o CMEC Jovem.', 1),
  ('Primeiro contato', 'Existe um contato ou interesse registrado.', 2),
  ('Acolhimento', 'Apresentação da iniciativa e de seus objetivos.', 3),
  ('Integração', 'Compreensão do funcionamento, das regras e das oportunidades.', 4),
  ('Participação', 'Envolvimento em atividades e projetos.', 5),
  ('Desenvolvimento', 'Participação em trilhas, capacitações e experiências práticas.', 6),
  ('Liderança', 'Possibilidade de assumir responsabilidades e coordenar iniciativas.', 7),
  ('Continuidade', 'Acompanhamento da trajetória e das possibilidades futuras de participação institucional.', 8)
on conflict (nome) do nothing;

-- Liderança conhecida (sem sobrenomes, datas ou cargos não informados).
insert into public.membros_equipe (nome, cargo, area_atuacao, responsabilidades, situacao)
select 'Gabi Moscovic', 'Presidente', 'Presidência', 'Presidência do CMEC Jovem do Estado de São Paulo.', 'ativa'
where not exists (select 1 from public.membros_equipe where cargo = 'Presidente');
insert into public.membros_equipe (nome, cargo, area_atuacao, responsabilidades, situacao)
select 'Letícia', 'Vice-presidente', 'Vice-presidência', 'Vice-presidência do CMEC Jovem do Estado de São Paulo.', 'ativa'
where not exists (select 1 from public.membros_equipe where cargo = 'Vice-presidente');

-- Projetos e frentes iniciais: registrados em PLANEJAMENTO até que a gestão atualize o status real.
insert into public.projetos (nome, descricao, status, registro_inicial) values
  ('Projeto Trilhas', 'Iniciativa de desenvolvimento e capacitação das jovens, organizada por temas e atividades.', 'planejamento', true),
  ('CMEC Jovem na Sua Escola', 'Frente voltada à aproximação com instituições de ensino e ao contato com jovens interessadas em liderança e empreendedorismo.', 'planejamento', true),
  ('Bate-papo Empreendedor', 'Formato de conversas e encontros com empreendedores, profissionais e lideranças.', 'planejamento', true),
  ('Mulheres Inspiradoras', 'Conteúdos e iniciativas voltados à divulgação de trajetórias e experiências de mulheres inspiradoras.', 'planejamento', true),
  ('Jornada da Associada Jovem', 'Processo de acolhimento, integração e acompanhamento das participantes.', 'planejamento', true),
  ('Conteúdos educativos e institucionais', 'Produção de materiais para explicar o CMEC, o empreendedorismo, a liderança e o ecossistema institucional.', 'planejamento', true)
on conflict (nome) do nothing;
