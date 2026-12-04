-- =====================================================================
-- CMEC Jovem Hub — 0008 Estrutura institucional real
-- Fontes: "Organização institucional" (Documento 02), "A jornada da
-- associada jovem" (Documento 03), "CMEC jovem apresentação inicial" e
-- planilha de prospecção. Sem dados pessoais (esses ficam no arquivo
-- privado dados_reais_privados.sql, fora do repositório).
-- =====================================================================

-- Escada da Liderança (Documento 03) substitui as etapas provisórias.
delete from public.etapas_jornada e
 where not exists (select 1 from public.associadas a where a.etapa_id = e.id)
   and not exists (select 1 from public.jornada_historico h where h.etapa_nova_id = e.id or h.etapa_anterior_id = e.id);
update public.etapas_jornada set ordem = ordem + 100, ativo = false;
insert into public.etapas_jornada (nome, descricao, ordem) values
  ('Descobrir', 'Descobrir talentos, interesses e potencial — e que liderança pode ser aprendida.', 1),
  ('Desenvolver', 'Programas de formação, mentorias, eventos e projetos que fortalecem competências técnicas e humanas.', 2),
  ('Empreender', 'Transformar ideias em realidade: criar uma empresa, liderar projetos ou inovar com impacto.', 3),
  ('Liderar', 'Liderar é servir: inspirar pelo exemplo, construir confiança e fortalecer quem caminha ao lado.', 4),
  ('Transformar', 'O início do legado: gerar impacto positivo e abrir caminho para outras jovens.', 5)
on conflict (nome) do update set ativo = true, descricao = excluded.descricao, ordem = excluded.ordem;

-- Diretoria
update public.membros_equipe set nome = 'Gabriela Moscovic', area = 'presidencia' where cargo = 'Presidente';
update public.membros_equipe set nome = 'Letícia Waissmann', cargo = 'Vice-presidente de Relações Internas', area_atuacao = 'Relações Internas',
       area = 'relacoes_internas', responsabilidades = null where cargo = 'Vice-presidente';
insert into public.membros_equipe (nome, cargo, area_atuacao, area, situacao)
select 'Manuela Kimura', 'Vice-presidente de Relações Externas', 'Relações Externas', 'relacoes_externas', 'ativa'
where not exists (select 1 from public.membros_equipe where nome = 'Manuela Kimura');
insert into public.membros_equipe (nome, cargo, area_atuacao, area, situacao)
select 'Manuela Mendes', 'Vice-presidente de Marketing', 'Marketing', 'marketing', 'ativa'
where not exists (select 1 from public.membros_equipe where nome = 'Manuela Mendes');
update public.membros_equipe set responsabilidades = null where cargo = 'Presidente';

-- Projetos: área responsável e frentes do planejamento inicial
update public.projetos set area = 'relacoes_internas' where nome in ('Projeto Trilhas', 'Jornada da Associada Jovem');
update public.projetos set area = 'relacoes_externas' where nome in ('CMEC Jovem na Sua Escola', 'Bate-papo Empreendedor');
update public.projetos set area = 'marketing' where nome in ('Mulheres Inspiradoras', 'Conteúdos educativos e institucionais');
update public.projetos set descricao = 'Programas de formação “Em Busca do Primeiro Passo” (Trilha Essência) e “Como Empreender na Prática” (Trilha Liderança).'
 where nome = 'Projeto Trilhas';

insert into public.projetos (nome, descricao, status, area, registro_inicial) values
  ('Podcast CMEC Jovem', 'Conversas com empreendedoras, líderes e profissionais. Quadros possíveis: Empreendedora da Semana, Primeiros Passos, Erros que me ensinaram, Mentoria ao Vivo e Networking na prática.', 'em_prospeccao', 'marketing', true),
  ('Almoços e encontros informais', 'Eventos informais periódicos para manter o networking e a proximidade entre as associadas.', 'em_prospeccao', 'relacoes_internas', true),
  ('Identidade visual', 'Logo, tipografia, paleta, comunicação e aplicação nas redes, camisetas e materiais gráficos.', 'em_desenvolvimento', 'marketing', true),
  ('Camisetas CMEC Jovem', 'Peça de identificação e pertencimento, usada no dia a dia como divulgação espontânea.', 'em_desenvolvimento', 'marketing', true),
  ('Presença digital e domínio', 'Registro das redes, domínio cmecjovem.com.br e e-mails institucionais.', 'em_prospeccao', 'marketing', true),
  ('Registro da marca (INPI)', 'Análise de viabilidade do registro da identidade do CMEC Jovem.', 'em_prospeccao', 'presidencia', true),
  ('Participação em eventos do CMEC', 'Estande institucional, painéis, mediação de mesas, apresentação de projetos e networking entre gerações.', 'em_prospeccao', 'relacoes_externas', true),
  ('Eventos beneficentes', 'Campanhas de arrecadação, feiras solidárias, mentorias para jovens em vulnerabilidade e parcerias locais.', 'em_prospeccao', 'relacoes_externas', true),
  ('CMEC Jovem Hub', 'Plataforma de gestão de associadas, eventos, projetos e indicadores.', 'em_desenvolvimento', 'presidencia', true)
on conflict (nome) do nothing;

-- Eventos
insert into public.eventos (nome, descricao, categoria, inicio, fim, local, formato, status)
select 'Primeiro encontro do CMEC Jovem SP',
       'Conversa com Carolina Santos e o CMEC DF sobre imagem pessoal, postura e posicionamento feminino no mercado de trabalho, e apresentação dos próximos projetos.',
       'encontro', '2026-11-10 19:00-03', '2026-11-10 20:00-03', 'Google Meet', 'virtual', 'realizado'
where not exists (select 1 from public.eventos where nome = 'Primeiro encontro do CMEC Jovem SP');
insert into public.eventos (nome, descricao, categoria, status)
select 'Evento inaugural do CMEC Jovem SP', 'Lançamento oficial: apresentar o CMEC Jovem, sua missão e as oportunidades para novas participantes.', 'institucional', 'em_prospeccao'
where not exists (select 1 from public.eventos where nome = 'Evento inaugural do CMEC Jovem SP');
insert into public.eventos (nome, descricao, categoria, status)
select 'Liberdade para Empreender', 'Evento em prospecção.', 'encontro', 'em_prospeccao'
where not exists (select 1 from public.eventos where nome = 'Liberdade para Empreender');

insert into public.eventos (nome, descricao, categoria, inicio, local, formato, status, projeto_id)
select 'Almoço das associadas', 'Almoço informal de networking. 12 confirmadas. Horário a confirmar (registrado provisoriamente ao meio-dia).',
       'networking', '2026-12-09 12:00-03', 'Piccini', 'presencial', 'confirmado',
       (select id from public.projetos where nome = 'Almoços e encontros informais')
where not exists (select 1 from public.eventos where nome = 'Almoço das associadas' and inicio::date = '2026-12-09');

-- Documentos (pasta "CMEC jovem" no Google Drive)
insert into public.documentos (nome, categoria, url_externa, classificacao) values
  ('Princípios Norteadores CMEC Jovem SP', 'regimentos', 'https://docs.google.com/document/d/1AuTjHGf1iwHWdCqzeAnvGc2OyzWXeBtj_klo1ApWjGc/edit', 'interno'),
  ('Princípios Norteadores CMEC Jovem SP (PDF)', 'regimentos', 'https://drive.google.com/file/d/1WWrMXt0DHjWulTOjsi55TDX5R0VAaa4w/view', 'interno'),
  ('Organização institucional (Documento 02)', 'institucionais', 'https://docs.google.com/document/d/1AytLSJRSAyp4dEIGp08hpVjhP7hKL4DZNDHXMqUdx9Y/edit', 'interno'),
  ('Organização institucional (PDF)', 'institucionais', 'https://drive.google.com/file/d/1_LytX7IFKQJUwVYZpVTBw1kVcEbEZVvi/view', 'interno'),
  ('A jornada da associada jovem (Documento 03)', 'institucionais', 'https://drive.google.com/file/d/1MXGKohsyvUpeIlhdvQ1dWdWCqCaFI-1j/view', 'interno'),
  ('CMEC Jovem — apresentação inicial (projeto de implantação)', 'planejamento', 'https://docs.google.com/document/d/1-wb6kJHSxHSDreLBF-BA8xvW3sfTzng31JWAsvZgCGI/edit', 'interno'),
  ('CMEC Jovem — apresentação inicial (PDF)', 'planejamento', 'https://drive.google.com/file/d/172VDlBFwTz4psZwvYgXuLGGgBtwOQSMB/view', 'interno'),
  ('Prospecção | CMEC Jovem SP', 'outros', 'https://docs.google.com/spreadsheets/d/1OI3EYppDTlx2_xd_6Jb7rohozYqQiC9Tj1GRqd_dYMQ/edit', 'restrito'),
  ('antiga cmec (prospecção anterior)', 'outros', 'https://docs.google.com/spreadsheets/d/1VioRpPC-emMqeNBQgphzqSw2oJYWkuwymke_ndW3KFQ/edit', 'restrito'),
  ('prospeccao_cmec_jovem.xlsx (modelo)', 'modelos', 'https://drive.google.com/file/d/1GpYDGDEwQdrh9OZhXhzi1vJMdDW6oxv3/view', 'interno'),
  ('Inscrição CMEC Jovem SP', 'formularios', 'https://docs.google.com/forms/d/15GHqzX8ljCVuObOg7LV8gO636LAhIvvChovX154cSt4/edit', 'interno');

-- Prioridade da presidência
insert into public.tarefas (titulo, descricao, responsavel_id, prioridade)
select 'Estar mais presente nos eventos do CMEC Mulher', 'Acompanhar a agenda do CMEC Mulher e confirmar presença nos eventos.', m.id, 'alta'
  from public.membros_equipe m where m.cargo = 'Presidente'
   and not exists (select 1 from public.tarefas where titulo = 'Estar mais presente nos eventos do CMEC Mulher');

-- Agenda semanal (proposta inicial por cargo — cada integrante ajusta a sua)
insert into public.agenda_semanal (membro_id, dia_semana, atividade)
select m.id, a.dia, a.atividade
  from (values
    ('Presidente', 1, 'Conduzir a reunião semanal da diretoria'), ('Presidente', 2, 'Contato com lideranças do CMEC Mulher e agenda de eventos'),
    ('Presidente', 3, 'Acompanhar projetos e metas no Hub'), ('Presidente', 4, 'Participar de evento ou reunião do CMEC Mulher'), ('Presidente', 5, 'Aprovar comunicação e fechar a semana'),
    ('Vice-presidente de Relações Externas', 1, 'Reunião semanal da diretoria'), ('Vice-presidente de Relações Externas', 2, 'Prospecção de parcerias e palestrantes'),
    ('Vice-presidente de Relações Externas', 3, 'Follow-up com parceiros e convidadas'), ('Vice-presidente de Relações Externas', 4, 'Articulação dos eventos (inaugural e Liberdade para Empreender)'),
    ('Vice-presidente de Relações Externas', 5, 'Atualizar parcerias e eventos no Hub'),
    ('Vice-presidente de Marketing', 1, 'Reunião semanal + planejamento de conteúdo'), ('Vice-presidente de Marketing', 2, 'Produção dos posts da semana'),
    ('Vice-presidente de Marketing', 3, 'Podcast: roteiro e convidadas'), ('Vice-presidente de Marketing', 4, 'Publicações e stories'), ('Vice-presidente de Marketing', 5, 'Registrar os indicadores das redes sociais'),
    ('Vice-presidente de Relações Internas', 1, 'Reunião semanal da diretoria'), ('Vice-presidente de Relações Internas', 2, 'Conversas individuais com as associadas'),
    ('Vice-presidente de Relações Internas', 3, 'Acompanhar as trilhas Essência e Liderança'), ('Vice-presidente de Relações Internas', 4, 'Organizar almoços e encontros informais'),
    ('Vice-presidente de Relações Internas', 5, 'Atualizar a Jornada e o Banco de dados')
  ) as a(cargo, dia, atividade)
  join public.membros_equipe m on m.cargo = a.cargo
 where not exists (select 1 from public.agenda_semanal);

-- Contas oficiais (sem senhas)
insert into public.contas_oficiais (conta, login, onde_senha)
select * from (values
  ('Instagram', '@cmecjovemsp', 'Gerenciador de senhas (a definir)'),
  ('TikTok', '@cmecjovemsp', 'Gerenciador de senhas (a definir)'),
  ('LinkedIn', '@cmecjovemsp', 'Gerenciador de senhas (a definir)'),
  ('E-mail institucional (planejado)', 'contato@cmecjovem.com.br', '—')) v
where not exists (select 1 from public.contas_oficiais);

-- Grupo do WhatsApp: primeira demanda (cidade das associadas está faltando)
insert into public.whatsapp_mensagens (tipo, texto, enviar_em)
select 'Demanda / pedido', E'Oii, meninas! Tudo bem?\n\nPrecisamos de uma ajudinha de vocês: nos contem em qual cidade vocês moram (respondam aqui ou no privado).\n\nQualquer dúvida, é só chamar!\nCMEC Jovem SP', 'A definir'
where not exists (select 1 from public.whatsapp_mensagens);
