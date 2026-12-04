# CMEC Jovem Hub

Sistema de gestão administrativa, institucional e estratégica do **CMEC Jovem do Estado de São Paulo** — Núcleo Jovem do Conselho da Mulher Empreendedora e da Cultura, vinculado ao CMEC Mulher.

Centraliza associadas, jornada de desenvolvimento, equipe, projetos, tarefas, eventos, trilhas, oportunidades, parcerias, comunicação, documentos, reuniões e indicadores — com autenticação real, permissões verificadas no banco (Row Level Security) e dados calculados a partir dos registros, sem números fictícios.

---

## Sumário

1. [Stack e arquitetura](#stack-e-arquitetura)
2. [Módulos](#módulos)
3. [Instalação e configuração](#instalação-e-configuração)
4. [Primeiro acesso (primeira usuária autorizada)](#primeiro-acesso)
5. [Comandos](#comandos)
6. [Banco de dados](#banco-de-dados)
7. [Permissões e privacidade (LGPD, menores)](#permissões-e-privacidade)
8. [Regras de negócio implementadas](#regras-de-negócio-implementadas)
9. [Testes](#testes)
10. [Implantação](#implantação)
11. [Limitações conhecidas](#limitações-conhecidas)
12. [Decisões institucionais pendentes](#decisões-institucionais-pendentes)

---

## Stack e arquitetura

| Camada | Tecnologia |
|---|---|
| Aplicação | Next.js 16 (App Router, Server Components, Server Actions), React 19, TypeScript estrito |
| Interface | Tailwind CSS 4, ícones Lucide, gráficos Recharts — componentes próprios em `src/components` |
| Validação | Zod 4 (no servidor) + atributos HTML (no navegador) |
| Banco e autenticação | Supabase (PostgreSQL + Auth + Storage) via `@supabase/ssr` |
| Testes | Vitest (regras puras + testes de banco com RLS em PostgreSQL real) |

```
src/
  app/
    (publico)/          login, recuperação/definição de senha, aguardando acesso
    (app)/              área autenticada (layout com barra lateral e barra superior)
      associadas/ jornada/ equipe/ projetos/ tarefas/ eventos/ trilhas/
      oportunidades/ parcerias/ comunicacao/ documentos/ reunioes/
      relatorios/ configuracoes/ notificacoes/ busca/
    acoes/              Server Actions por módulo (validação + checagem de papel)
    auth/confirmar/     confirmação de convites e links de recuperação
  components/           UI (basicos, formulario, listas, graficos) e layout
  lib/
    auth.ts             sessão validada no Supabase Auth
    permissoes.ts       espelho dos papéis do banco (exibição e bloqueio antecipado)
    regras.ts           regras de negócio puras (testadas)
    validacao.ts        construtores Zod com mensagens em português
    consultas/          consultas reutilizadas por tela, CSV e relatórios
  proxy.ts              renovação de sessão e redirecionamento (antigo middleware)
supabase/migrations/    migrações SQL versionadas
tests/unit, tests/db    testes automatizados
```

**Princípios:**
- **Autorização em três camadas**: o `proxy` só redireciona quem não está logada; cada página e Server Action verifica o papel no servidor; e o **banco aplica RLS em todas as 42 tabelas** — mesmo uma chamada direta à API respeita as permissões.
- **Nada de valores derivados armazenados**: progresso, atraso, faixa etária, situação de oportunidade e indicadores são calculados em visões/funções SQL.
- **Uma fonte por indicador**: o painel, os relatórios, o CSV e o relatório executivo usam as mesmas funções (`indicadores_painel`, `indicadores_operacionais`, `indicadores_jornada`, `series_mensais`).

## Módulos

| Módulo | O que faz |
|---|---|
| **Visão geral** | Saudação por horário com o nome de quem está logada, 8 indicadores reais com filtro de período, agenda (eventos + prazos), pendências prioritárias, projetos em andamento, atividade recente e gráficos de evolução. Os cartões abrem os módulos. |
| **Associadas** | Cadastro (só nome e status obrigatórios), busca por nome/e-mail, 10 filtros, ordenação, paginação, exportação CSV (sem contatos), perfil com histórico de eventos, trilhas, projetos, oportunidades, acompanhamentos e auditoria; arquivar, anonimizar (LGPD) e excluir com proteção de integridade. |
| **Banco de dados** | Todas as jovens da planilha de prospecção (contatos, idade, indicação), com vínculo às que já são associadas. Restrito à presidência e a Relações Internas. |
| **Jornada e trilhas** | Trilha Essência (15–18) e Trilha Liderança (19–24) e a Escada da Liderança em 5 degraus. Pipeline por degrau com mudança rápida, lista com indicadores por etapa (tempo médio, sem acompanhamento recente, ações vencidas), histórico automático de movimentações, ingressos, avanços e conversões no período. |
| **Equipe** | Diretoria com descrição de cada integrante, área da diretoria, cargos, sucessão, carga de tarefas por pessoa, histórico de mandatos. |
| **Projetos** | Cadastro completo, equipe, etapas, entregas (obrigatórias ou não), riscos/impedimentos/decisões, cronograma, participantes, parceiros, eventos e documentos vinculados; visões em lista e quadro; progresso calculado separado da avaliação manual justificada. |
| **Tarefas e agenda** | Cronograma semanal de cada integrante (cada uma edita o seu). Lista filtrável e quadro Kanban, criação rápida, troca de status, “minhas tarefas”, colaboradoras, dependências (com bloqueio de ciclos), comentários, histórico de alterações, notificações internas. |
| **Eventos** | Eventos em prospecção (ainda sem data), lista de próximos e passados, calendário mensal e semanal, participantes (inscrição ≠ presença), lista de presença, convidadas/palestrantes, parceiros, relatório pós-evento. |
| **Trilhas e capacitações** | Trilhas, módulos, inscrições, presença e conclusão por módulo; a conclusão da trilha só é aceita com todos os módulos concluídos. |
| **Oportunidades** | Cadastro, situação vigente × prazo encerrado, encaminhamentos a associadas e registro de interesse. |
| **Parcerias** | Lista e pipeline configurável, contatos com acesso restrito, histórico de interações; “confirmada” exige registro comprobatório e é restrita à gestão. |
| **Comunicação** | Calendário editorial por mês, canais, status editorial, histórico de revisões, registro manual de resultados (sem publicação automática). |
| **Documentos** | Upload para bucket privado (links temporários de 60 s) ou link externo, categorias, classificação de acesso (interno/restrito/confidencial), vínculo com projetos e eventos. |
| **Reuniões e decisões** | Calendário mensal (reuniões + eventos), participantes, pauta, resumo, decisões, encaminhamentos que geram tarefas vinculadas e acompanhamento de conclusão. |
| **Indicadores e relatórios** | Alcance, participação (participações × pessoas únicas), operação, jornada, distribuições do público, gráficos, definições, CSV consolidado e **relatório executivo** imprimível/salvável em PDF. |
| **Grupo do WhatsApp** | Gerador de lembretes, demandas, avisos e boas-vindas (com sugestões a partir da agenda), fila para enviar, botão copiar e marcação de enviada. O Hub não envia mensagens sozinho. |
| **Cidades de SP** | Os 645 municípios do estado, com situação (em prospecção, em contato, núcleo ativo), responsável e contagem de associadas. |
| **Redes sociais** | Instagram, TikTok e LinkedIn @cmecjovemsp: números mensais (seguidores, posts, alcance, engajamento) registrados por Marketing, gráficos e resumo dentro de Indicadores. |
| **Acessos e contas** | E-mails autorizados a entrar (com papel e área) e contas oficiais com responsável, verificação em duas etapas e **onde** a senha está guardada (nunca a senha). |
| **Ceci, a corujinha** | Assistente com IA para as associadas (plano de negócio, pitch, MEI, preço, próximo degrau da Jornada). IA gratuita via Groq (`GROQ_API_KEY`, plano Free; ou `ANTHROPIC_API_KEY`, pago), chave só no servidor, limite diário por pessoa, conversas não são gravadas, regras de segurança para menores. Associadas recebem o papel `associada` em Acessos e contas. |
| **Configurações** | Papéis das usuárias, ativação/desativação de acesso, vínculo conta ↔ integrante, status institucionais, etapas da jornada e parâmetros. |
| **Busca global e notificações** | Busca em todos os módulos respeitando permissões; notificações internas sem duplicidade. |

## Instalação e configuração

Pré-requisitos: Node.js 20+ e um projeto no [Supabase](https://supabase.com).

```bash
npm install
cp .env.example .env.local      # preencha URL e chave anon do Supabase
```

### Configurar o Supabase

1. **Aplicar as migrações** (em ordem) — escolha uma forma:
   - Supabase CLI: `supabase link --project-ref SEU_REF` e `supabase db push`; **ou**
   - SQL Editor do painel: execute os arquivos de `supabase/migrations/` em ordem numérica.
2. **Authentication → Providers → Email**: mantenha e-mail/senha habilitado.
3. **Authentication → Settings**: **desative “Allow new users to sign up”** (acesso somente por convite).
4. **Authentication → URL Configuration**:
   - *Site URL*: o endereço da aplicação (ex.: `https://hub.seudominio.org`).
   - *Redirect URLs*: `https://hub.seudominio.org/auth/confirmar`.
5. **Authentication → Email Templates** (convite e recuperação): use o link
   `{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type={{ .Type }}&proximo=/redefinir-senha`
   para que a pessoa defina a senha ao aceitar o convite.
6. **Storage**: a migração 0004 cria o bucket privado `documentos` e suas políticas. Confirme que ele aparece como *private*.

## Primeiro acesso

Não existe conta administrativa com senha no código. Quem pode entrar fica na tabela `acessos_previstos` (e-mail, papel e área):

1. Rode o arquivo privado de dados reais (`privado/dados_reais_privados.sql`, **fora do repositório**) no SQL Editor — ele autoriza os e-mails da diretoria. Sem ele, autorize a presidência uma vez:
   ```sql
   insert into public.acessos_previstos (email, nome, papel, area)
   values ('email-da-presidencia@exemplo.org', 'Nome', 'presidencia', 'presidencia');
   ```
2. No Supabase, **Authentication → Users → Invite user** com cada e-mail autorizado.
3. A pessoa abre o convite, define a própria senha e entra já com o papel e a área previstos. E-mails não autorizados entram como `sem_acesso`.
4. Depois disso, a presidência autoriza novas pessoas em **Acessos e contas** dentro do Hub e envia o convite pelo Supabase.

## Comandos

| Comando | Uso |
|---|---|
| `npm run dev` | Desenvolvimento em `http://localhost:3000` |
| `npm run build` / `npm start` | Build e execução de produção |
| `npm run lint` | ESLint |
| `npm run typecheck` | Verificação de tipos |
| `npm run test:unit` | Regras de negócio, formatação, CSV, validação |
| `npm run test:db` | Migrações + RLS + regras no PostgreSQL (requer banco descartável, ver [Testes](#testes)) |
| `npm test` | Todos os testes |

## Banco de dados

Migrações em `supabase/migrations/`:

| Arquivo | Conteúdo |
|---|---|
| `…0100_fundacao.sql` | Papéis (`papel_acesso`), `perfis`, funções de permissão (`app.*`), auditoria genérica, `configuracoes` |
| `…0200_nucleo.sql` | Equipe, mandatos, status e etapas configuráveis, associadas + dados pessoais (tabela separada), histórico da jornada, acompanhamentos, projetos, membros, participantes, etapas, entregas, registros, tarefas, colaboradoras, dependências, comentários |
| `…0300_operacao.sql` | Eventos, participantes, convidadas, trilhas, módulos, inscrições, registros de módulo, oportunidades, encaminhamentos, parceiros, contatos restritos, interações, vínculos, conteúdos, documentos, reuniões, decisões, encaminhamentos, notificações |
| `…0400_seguranca_rls.sql` | RLS em todas as tabelas, políticas por papel, privilégios, bucket privado de documentos |
| `…0500_indicadores.sql` | Visões (`v_tarefas`, `v_projetos`, `v_eventos`, `v_oportunidades`), funções de indicadores, busca global, atividade recente, anonimização |
| `…0600_dados_iniciais.sql` | Status, etapas da jornada, parâmetros, presidência e vice-presidência, projetos iniciais **em planejamento** |
| `…0700_areas_diretoria.sql` | Áreas da diretoria (`area_diretoria`), `acessos_previstos`, permissões de escrita por área, banco de prospecção, cidades, redes sociais, WhatsApp, agenda semanal, contas oficiais. **Adiciona valores a enums: aplique este arquivo sozinho.** |
| `…0800_estrutura_real.sql` | Escada da Liderança, diretoria com áreas, projetos com área (podcast, almoços, identidade visual…), eventos em prospecção, documentos do Drive, agenda semanal inicial, contas oficiais (sem senhas) |
| `…0900_perfil_associada.sql` | Perfil da associada: tem empresa?, qual empresa, mercado de interesse e “Sobre ela” (incluídos na anonimização) |
| `…1000_ceci.sql` | Papel `associada` (entra só para conversar com a Ceci; não lê nenhum outro dado) e limite diário de mensagens. **Adiciona valor a enum.** |

**Relacionamentos principais** (muitos-para-muitos por tabelas intermediárias): associadas ↔ projetos (`projeto_participantes`), associadas ↔ eventos (`evento_participantes`), associadas ↔ trilhas (`trilha_inscricoes`), associadas ↔ oportunidades (`oportunidade_encaminhamentos`), projetos ↔ integrantes (`projeto_membros`), projetos/eventos ↔ parceiros, tarefas ↔ tarefas (`tarefa_dependencias`), reuniões ↔ integrantes.

**Integridade**: chaves estrangeiras com `restrict` onde a exclusão afetaria indicadores (ex.: associada com presença registrada não pode ser excluída — use arquivar ou anonimizar); `check` constraints; `created_at`/`updated_at`/`created_by`/`updated_by`; índices nas consultas frequentes; auditoria automática de alterações.

**Dados iniciais**: apenas dados institucionais fornecidos pela presidência (diretoria, projetos, eventos, documentos). **Não há associadas, participações ou resultados fictícios.** Os dados pessoais reais (associadas e banco de prospecção) ficam num arquivo SQL privado, fora do git (`privado/` está no `.gitignore`). Os testes usam um banco separado e descartável.

## Permissões e privacidade

**Presidência = acesso total. Cada vice-presidência edita só a própria área** (todas veem o Hub). A regra é aplicada no banco (RLS, função `app.pode_area`) e espelhada na interface.

| Área | Edita |
|---|---|
| Presidência | Tudo, inclusive Equipe, Documentos, Acessos e contas, Configurações e exclusões |
| Marketing | Redes sociais, Comunicação (calendário de conteúdo) e projetos da área (Podcast, Identidade visual, Camisetas, Mulheres Inspiradoras, Conteúdos educativos, Presença digital) |
| Relações Externas | Eventos, Parcerias, Oportunidades, Cidades de SP e projetos da área (CMEC na Sua Escola, Bate-papo Empreendedor, Participação em eventos do CMEC, Eventos beneficentes) |
| Relações Internas | Associadas, Banco de dados, Jornada e trilhas, Capacitações, Reuniões, Grupo do WhatsApp e projetos da área (Projeto Trilhas, Jornada, Almoços e encontros) |
| Todas | A própria agenda semanal, as próprias tarefas e tarefas dos projetos da área |

Presença em eventos pode ser registrada por Relações Externas ou Internas. Papéis técnicos continuam existindo: `sem_acesso` (padrão de conta não autorizada), `consulta` (só leitura agregada) e `admin_sistema` (sem acesso a cadastros individuais).

**LGPD e proteção de menores**
- Coleta mínima: só nome e status são obrigatórios; nada de documentos, dados financeiros ou sensíveis por padrão.
- Contatos, data de nascimento e observações ficam em `associadas_dados_pessoais`, com política própria.
- **Menores** (por data de nascimento ou pela marcação “iniciativa para menores”): dados pessoais e acompanhamentos visíveis apenas à presidência, a Relações Internas e à responsável pelo acompanhamento.
- A auditoria registra **quais** campos pessoais mudaram, nunca os valores.
- Exportações e relatórios não trazem contatos; relatórios são agregados.
- Registro de consentimentos com data; anonimização atende solicitações de titulares preservando agregados.
- Documentos em bucket privado, entregues por link temporário após checagem de acesso.
- O sistema **não** presume que consentimento seja a base legal adequada para todo tratamento — ver decisões pendentes.

## Regras de negócio implementadas

Aplicadas no banco (gatilhos/constraints) e cobertas por testes:

1. Status institucional ≠ etapa da jornada (campos e tabelas independentes).
2. Inscrição em evento ≠ presença; presença só após o início do evento e nunca em evento cancelado.
3. Inscrição em trilha ≠ conclusão; conclusão exige todos os módulos concluídos.
4. Projeto não pode ser concluído com entrega obrigatória pendente; progresso limitado a 99% nesse caso.
5. Parceria só é “confirmada/em manutenção” com registro comprobatório e por decisão da gestão.
6. Oportunidade aberta com prazo vencido aparece como “prazo encerrado”, não como vigente.
7. Tarefa concluída/cancelada nunca é atrasada; conclusão bloqueada por dependências pendentes; ciclos de dependência impedidos; bloqueio exige impedimento.
8. Participantes únicas contadas uma vez (`count(distinct)`), separadas de participações.
9. Indicadores com período e definições explícitas, mesma função para todas as telas.
10. Acesso por papel verificado no servidor e no banco (RLS).
11. Exclusões que quebrariam histórico são bloqueadas (`on delete restrict`) com mensagem orientando arquivar.
12. Datas e prazos no fuso `America/Sao_Paulo`.
13. Histórico preservado: auditoria, histórico da jornada, vínculos encerrados com data.
14. Alteração de status da associada restrita à gestão ou à responsável; ninguém eleva o próprio papel.

## Testes

```bash
npm run test:unit
```

Os testes de banco aplicam todas as migrações num PostgreSQL **descartável** (o banco `hub_test_auto` é recriado a cada execução) com uma simulação mínima dos esquemas `auth` e `storage` do Supabase (`tests/db/supabase_stub.sql`) e executam consultas como usuárias de cada papel:

```bash
# exemplo com um PostgreSQL local de teste
export TEST_DATABASE_ADMIN_URL="postgresql://postgres@localhost:5432/postgres"
npm run test:db
```

> Nunca aponte `TEST_DATABASE_ADMIN_URL` para o banco de produção.

## Implantação

Recomendado: **Vercel** (ou qualquer host Node.js 20+).

1. Importe o repositório e defina `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `NEXT_PUBLIC_SITE_URL` (nunca a `service_role` nem a senha do banco).
2. Build: `npm run build`; start: `npm start`.
3. Atualize *Site URL* e *Redirect URLs* no Supabase para o domínio final.
4. Aplique novas migrações com `supabase db push` antes de publicar versões que as exijam.

## Limitações conhecidas

- **Validação ponta a ponta com Supabase real**: as migrações, RLS e regras foram testadas num PostgreSQL 16; a aplicação foi compilada e testada no navegador (login, redirecionamentos, erros). O fluxo completo autenticado (cadastros persistindo pela interface) precisa ser validado no seu projeto Supabase — ver checklist abaixo.
- **Convites** são feitos pelo painel do Supabase: a aplicação não usa a chave `service_role`, por segurança.
- **Notificações** são apenas internas; e-mail/WhatsApp não estão integrados. Lembretes de prazo são gerados ao abrir o painel (idempotentes); para envio agendado, usar `pg_cron` ou Edge Function futuramente.
- **Exportação PDF** é feita pela impressão do navegador no relatório executivo.
- **Certificados**, integrações (Google Calendar, redes sociais, formulários externos), área da associada e múltiplos núcleos municipais **não** estão implementados (a estrutura permite evoluir).
- Listas de seleção de associadas carregam até 1.000 nomes ativos; a jornada mostra até 500 por vez (com aviso).
- Pré-visualização de tema escuro não foi implementada.

**Checklist de validação no Supabase real**: entrar com a presidência → cadastrar associada → recarregar e confirmar → mover etapa na jornada → criar projeto com entrega obrigatória e tarefa → tentar concluir o projeto (deve bloquear) → criar evento passado, registrar participante e presença → conferir números no painel e em Relatórios → enviar documento e baixar → convidar uma usuária `consulta` e confirmar que ela não vê a lista de associadas.

## Decisões institucionais pendentes

Implementadas de forma configurável, aguardando confirmação da administração:

1. **Definição formal de “associada”**, critérios de ingresso e de desligamento (regimento) — hoje “ativa” = status marcado como “conta como ativa” (configurável).
2. **Nomenclatura e ordem das etapas da jornada** (proposta operacional, não regimental).
3. **Datas de mandato** da presidência e da vice-presidência (informado apenas “agosto de 2026”; não foram registradas datas) e sobrenome da vice-presidência.
4. **Papéis e alcance de cada perfil** (ex.: se a coordenação deve ver todas as associadas ou só as dos seus projetos).
5. **Base legal LGPD** para cada finalidade, política de retenção/descarte e procedimento de incidentes — orientação jurídica.
6. **Procedimento de autorização para menores** (modelo de termo, quem assina, onde arquivar).
7. **Status real dos seis projetos iniciais** (todos começam em “planejamento”).
8. **Uso de orçamento/custos** no sistema e quem pode ver.
9. **Classificação de documentos**: quais categorias devem ser restritas ou confidenciais.
10. **Critérios de conclusão e emissão de certificados** das trilhas.
11. **Prazo de “sem acompanhamento recente”** (padrão: 30 dias, configurável).
