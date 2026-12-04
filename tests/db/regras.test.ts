import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { como, criarUsuaria, recriarBanco } from "./helpers";

let db: Client;
const u: Record<string, string> = {};
const m: Record<string, string> = {};
let statusAtiva: string;
let statusInteressada: string;
let etapas: { id: string; ordem: number }[];

async function um<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T> {
  const { rows } = await db.query(sql, params);
  return rows[0] as T;
}

beforeAll(async () => {
  db = await recriarBanco();
  u.presidencia = await criarUsuaria(db, "presidencia", "Presidencia Teste", "presidencia");
  u.internas = await criarUsuaria(db, "vice_presidencia", "Internas Teste", "relacoes_internas");
  u.externas = await criarUsuaria(db, "vice_presidencia", "Externas Teste", "relacoes_externas");
  u.marketing = await criarUsuaria(db, "vice_presidencia", "Marketing Teste", "marketing");
  u.consulta = await criarUsuaria(db, "consulta", "Consulta Teste");
  u.admin = await criarUsuaria(db, "admin_sistema", "Admin Teste");
  u.semAcesso = await criarUsuaria(db, "sem_acesso", "Sem Acesso");
  for (const area of ["presidencia", "relacoes_internas", "relacoes_externas", "marketing"]) {
    const chave = { presidencia: "presidencia", relacoes_internas: "internas", relacoes_externas: "externas", marketing: "marketing" }[area]!;
    m[chave] = (await um<{ id: string }>(`update membros_equipe set perfil_id = $1 where area = $2 returning id`, [u[chave], area])).id;
  }
  statusAtiva = (await um<{ id: string }>(`select id from status_associada where codigo = 'ativa'`)).id;
  statusInteressada = (await um<{ id: string }>(`select id from status_associada where codigo = 'interessada'`)).id;
  etapas = (await db.query(`select id, ordem from etapas_jornada where ativo order by ordem`)).rows;
}, 60_000);

afterAll(async () => { await db?.end(); });

const insere = (uid: string, sql: string, params: unknown[] = []) => como(db, uid, () => db.query(sql, params));

describe("dados iniciais e estrutura real", () => {
  it("não cria associadas nem participações fictícias", async () => {
    const r = await um<{ a: string; p: string; pr: string }>(
      `select (select count(*) from associadas) a, (select count(*) from evento_participantes) p, (select count(*) from prospeccao) pr`);
    expect([r.a, r.p, r.pr].map(Number)).toEqual([0, 0, 0]);
  });
  it("diretoria com as quatro áreas e a Escada da Liderança", async () => {
    const d = await db.query(`select nome, area from membros_equipe order by nome`);
    expect(d.rows.map((x) => `${x.nome}:${x.area}`)).toEqual([
      "Gabriela Moscovic:presidencia", "Letícia Waissmann:relacoes_internas", "Manuela Kimura:relacoes_externas", "Manuela Mendes:marketing"]);
    expect(etapas.length).toBe(5);
    expect((await db.query(`select count(*) c from agenda_semanal`)).rows[0].c).toBe("20");
  });
  it("projetos têm área; eventos em prospecção podem não ter data", async () => {
    expect((await db.query(`select 1 from projetos where nome = 'Podcast CMEC Jovem' and area = 'marketing'`)).rowCount).toBe(1);
    expect((await db.query(`select 1 from eventos where status = 'em_prospeccao' and inicio is null`)).rowCount).toBe(2);
    expect((await db.query(`select 1 from projetos where not registro_inicial`)).rowCount).toBe(0);
  });
});

describe("acessos", () => {
  it("e-mail previsto entra com o papel e a área definidos; demais entram sem acesso", async () => {
    await db.query(`insert into acessos_previstos (email, nome, papel, area) values ('vice.prevista@teste.local', 'Vice Prevista', 'vice_presidencia', 'marketing')`);
    const a = (await db.query(`insert into auth.users (id, email) values (gen_random_uuid(), 'Vice.Prevista@teste.local') returning id`)).rows[0].id;
    const b = (await db.query(`insert into auth.users (id, email) values (gen_random_uuid(), 'qualquer@teste.local') returning id`)).rows[0].id;
    const p = await db.query(`select id, papel, area, nome from perfis where id in ($1, $2)`, [a, b]);
    const por = Object.fromEntries(p.rows.map((x) => [x.id, x]));
    expect([por[a].papel, por[a].area, por[a].nome]).toEqual(["vice_presidencia", "marketing", "Vice Prevista"]);
    expect([por[b].papel, por[b].area]).toEqual(["sem_acesso", null]);
  });
  it("visitante anônimo não lê nada; conta sem papel não vê registros", async () => {
    await expect(como(db, null, () => db.query(`select * from projetos`))).rejects.toThrow(/permission denied/);
    expect((await como(db, u.semAcesso, () => db.query(`select * from projetos`))).rowCount).toBe(0);
  });
  it("vice não altera o próprio papel nem a própria área", async () => {
    await expect(insere(u.marketing, `update perfis set papel = 'presidencia' where id = $1`, [u.marketing])).rejects.toThrow(/presidência/);
    await expect(insere(u.marketing, `update perfis set area = 'relacoes_externas' where id = $1`, [u.marketing])).rejects.toThrow(/presidência/);
  });
  it("lista de acessos e contas oficiais: só a presidência edita", async () => {
    expect((await insere(u.internas, `select * from acessos_previstos`)).rowCount).toBe(0);
    expect((await insere(u.presidencia, `select * from acessos_previstos`)).rowCount).toBe(1);
    await expect(insere(u.externas, `insert into acessos_previstos (email, nome, papel) values ('x@teste.local', 'X', 'presidencia')`)).rejects.toThrow(/row-level security/);
    expect((await insere(u.marketing, `update contas_oficiais set onde_senha = 'x'`)).rowCount).toBe(0);
    expect((await insere(u.presidencia, `update contas_oficiais set dois_fatores = 'ativo' where conta = 'Instagram'`)).rowCount).toBe(1);
  });
  it("equipe, documentos e configurações só pela presidência", async () => {
    expect((await insere(u.internas, `update membros_equipe set descricao = 'x'`)).rowCount).toBe(0);
    await expect(insere(u.marketing, `insert into documentos (nome, url_externa) values ('Doc teste', 'https://exemplo.org')`)).rejects.toThrow(/row-level security/);
    await insere(u.presidencia, `insert into documentos (nome, url_externa) values ('Doc teste', 'https://exemplo.org')`);
  });
  it("consulta não cria registros", async () => {
    await expect(insere(u.consulta, `insert into eventos (nome, inicio) values ('X evento', now())`)).rejects.toThrow(/row-level security/);
  });
});

describe("permissões por área da diretoria", () => {
  it("Marketing: redes sociais e conteúdos; não mexe em eventos", async () => {
    await insere(u.marketing, `insert into redes_registros (rede, mes, seguidores) values ('instagram', '2026-12-01', 100)`);
    await expect(insere(u.externas, `insert into redes_registros (rede, mes, seguidores) values ('tiktok', '2026-12-01', 10)`)).rejects.toThrow(/row-level security/);
    await expect(insere(u.marketing, `insert into eventos (nome) values ('Evento do marketing')`)).rejects.toThrow(/row-level security/);
  });
  it("Relações Externas: eventos, parcerias e cidades; não mexe em associadas", async () => {
    await insere(u.externas, `insert into eventos (nome, status) values ('Evento externo', 'em_prospeccao')`);
    await insere(u.externas, `insert into cidades_atuacao (cidade) values ('Campinas')`);
    await expect(insere(u.externas, `insert into associadas (nome_completo, status_id) values ('X', $1)`, [statusAtiva])).rejects.toThrow(/row-level security/);
    await expect(insere(u.internas, `insert into cidades_atuacao (cidade) values ('Santos')`)).rejects.toThrow(/row-level security/);
  });
  it("Relações Internas: associadas, banco de dados e grupo do WhatsApp", async () => {
    await insere(u.internas, `insert into prospeccao (nome_completo) values ('Pessoa Banco')`);
    await insere(u.internas, `insert into whatsapp_mensagens (tipo, texto) values ('Lembrete', 'Oi!')`);
    await expect(insere(u.marketing, `insert into whatsapp_mensagens (tipo, texto) values ('Lembrete', 'Oi!')`)).rejects.toThrow(/row-level security/);
    expect((await insere(u.marketing, `select * from prospeccao`)).rowCount).toBe(0);
    expect((await insere(u.internas, `select * from prospeccao`)).rowCount).toBe(1);
  });
  it("projetos: cada vice edita só os da sua área; presidência edita todos", async () => {
    expect((await insere(u.marketing, `update projetos set descricao = 'ok' where nome = 'Podcast CMEC Jovem'`)).rowCount).toBe(1);
    expect((await insere(u.marketing, `update projetos set descricao = 'x' where nome = 'CMEC Jovem na Sua Escola'`)).rowCount).toBe(0);
    expect((await insere(u.externas, `update projetos set descricao = 'ok' where nome = 'CMEC Jovem na Sua Escola'`)).rowCount).toBe(1);
    expect((await insere(u.presidencia, `update projetos set descricao = 'ok'`)).rowCount).toBe(15);
    await expect(insere(u.marketing, `update projetos set area = 'presidencia' where nome = 'Podcast CMEC Jovem'`)).rejects.toThrow(/row-level security/);
  });
  it("agenda semanal: cada uma edita a própria", async () => {
    expect((await insere(u.marketing, `update agenda_semanal set atividade = 'Nova' where membro_id = $1 and dia_semana = 1`, [m.marketing])).rowCount).toBe(1);
    expect((await insere(u.marketing, `update agenda_semanal set atividade = 'Nova' where membro_id = $1`, [m.internas])).rowCount).toBe(0);
    expect((await insere(u.presidencia, `update agenda_semanal set atividade = atividade where membro_id = $1`, [m.internas])).rowCount).toBe(5);
  });
  it("só a presidência ou a área excluem; consulta nunca", async () => {
    const ev = (await insere(u.externas, `insert into eventos (nome, inicio) values ('Evento exclusão', now() + interval '2 days') returning id`)).rows[0].id;
    expect((await insere(u.marketing, `delete from eventos where id = $1`, [ev])).rowCount).toBe(0);
    expect((await insere(u.presidencia, `delete from eventos where id = $1`, [ev])).rowCount).toBe(1);
  });
  it("consulta e administradora técnica não acessam cadastros individuais, mas veem indicadores agregados", async () => {
    await insere(u.internas, `insert into associadas (nome_completo, status_id) values ('Pessoa Agregada', $1)`, [statusAtiva]);
    for (const uid of [u.consulta, u.admin]) {
      expect((await insere(uid, `select * from associadas`)).rowCount).toBe(0);
      const ind = await insere(uid, `select indicadores_painel(current_date - 30, current_date) i`);
      expect(Number(ind.rows[0].i.associadas_ativas)).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("associadas, dados pessoais e menores", () => {
  let adulta: string; let menor: string;
  beforeAll(async () => {
    adulta = (await insere(u.internas,
      `insert into associadas (nome_completo, status_id, etapa_id) values ('Adulta Teste', $1, $2) returning id`, [statusInteressada, etapas[0].id])).rows[0].id;
    await insere(u.internas,
      `insert into associadas_dados_pessoais (associada_id, email, data_nascimento) values ($1, 'adulta@teste.local', current_date - interval '21 years')`, [adulta]);
    menor = (await insere(u.presidencia,
      `insert into associadas (nome_completo, status_id, responsavel_id) values ('Menor Teste', $1, $2) returning id`, [statusInteressada, m.externas])).rows[0].id;
    await insere(u.presidencia,
      `insert into associadas_dados_pessoais (associada_id, telefone, data_nascimento) values ($1, '11999990000', current_date - interval '16 years')`, [menor]);
  });

  it("status é independente da etapa da jornada", async () => {
    const r = await um<{ status_id: string; etapa_id: string }>(`select status_id, etapa_id from associadas where id = $1`, [adulta]);
    expect(r.status_id).toBe(statusInteressada);
    expect(r.etapa_id).toBe(etapas[0].id);
  });
  it("dados pessoais de menor: presidência, Relações Internas ou responsável", async () => {
    const ver = (uid: string, id: string) => insere(uid, `select * from associadas_dados_pessoais where associada_id = $1`, [id]).then((r) => r.rowCount);
    expect(await ver(u.marketing, menor)).toBe(0);
    expect(await ver(u.externas, menor)).toBe(1);
    expect(await ver(u.internas, menor)).toBe(1);
    expect(await ver(u.presidencia, menor)).toBe(1);
    expect(await ver(u.marketing, adulta)).toBe(1);
  });
  it("a interface sabe quem pode ver dados pessoais", async () => {
    const f = (uid: string) => insere(uid, `select pode_ver_dados_pessoais($1) v`, [menor]).then((r) => r.rows[0].v);
    expect(await f(u.internas)).toBe(true);
    expect(await f(u.marketing)).toBe(false);
    expect(await f(u.consulta)).toBe(false);
    expect(await f(u.admin)).toBe(false);
  });
  it("dados pessoais nunca vão para a auditoria", async () => {
    const r = await db.query(`select alteracoes from auditoria where tabela = 'associadas_dados_pessoais'`);
    expect(r.rows.every((x) => x.alteracoes === null)).toBe(true);
    expect(JSON.stringify((await db.query(`select * from auditoria`)).rows)).not.toContain("11999990000");
  });
  it("status: só presidência, Relações Internas ou responsável", async () => {
    await insere(u.internas, `update associadas set status_id = $1 where id = $2`, [statusAtiva, adulta]);
    await insere(u.presidencia, `update associadas set status_id = $1 where id = $2`, [statusAtiva, menor]);
    expect((await um<{ status_id: string }>(`select status_id from associadas where id = $1`, [menor])).status_id).toBe(statusAtiva);
    expect((await insere(u.marketing, `update associadas set status_id = $1 where id = $2`, [statusInteressada, adulta])).rowCount).toBe(0);
  });
  it("movimentação de etapa gera histórico e conta como avanço", async () => {
    await insere(u.internas, `update associadas set etapa_id = $1 where id = $2`, [etapas[2].id, adulta]);
    const h = await db.query(`select * from jornada_historico where associada_id = $1 order by movido_em`, [adulta]);
    expect(h.rowCount).toBe(2);
    const ind = await insere(u.consulta, `select indicadores_jornada(current_date - 1, current_date) j`);
    expect(Number(ind.rows[0].j.avancaram)).toBe(1);
  });
  it("faixa etária é calculada, não armazenada", async () => {
    const r = await insere(u.consulta, `select categoria, total from distribuicoes_associadas() where dimensao = 'faixa_etaria'`);
    const mapa = Object.fromEntries(r.rows.map((x) => [x.categoria, Number(x.total)]));
    expect(mapa["15 a 18"]).toBe(1);
    expect(mapa["19 a 24"]).toBe(1);
  });
  it("exclusão de associada com participação é bloqueada", async () => {
    const ev = (await db.query(`insert into eventos (nome, inicio, status) values ('Evento passado', now() - interval '1 day', 'realizado') returning id`)).rows[0].id;
    await db.query(`insert into evento_participantes (evento_id, associada_id, presente) values ($1, $2, true)`, [ev, adulta]);
    await expect(insere(u.presidencia, `delete from associadas where id = $1`, [adulta])).rejects.toThrow(/foreign key/);
  });
  it("anonimização remove dados pessoais e preserva agregados", async () => {
    await insere(u.presidencia, `select anonimizar_associada($1)`, [adulta]);
    const a = await um<{ nome_completo: string }>(`select nome_completo from associadas where id = $1`, [adulta]);
    expect(a.nome_completo).toBe("Registro anonimizado");
    expect((await db.query(`select 1 from associadas_dados_pessoais where associada_id = $1`, [adulta])).rowCount).toBe(0);
    expect((await db.query(`select 1 from evento_participantes where associada_id = $1`, [adulta])).rowCount).toBe(1);
    await expect(insere(u.internas, `select anonimizar_associada($1)`, [menor])).rejects.toThrow(/Somente/);
  });
});

describe("tarefas", () => {
  it("tarefa concluída não aparece como atrasada", async () => {
    const t = (await como(db, u.internas, () => db.query(
      `insert into tarefas (titulo, prazo, responsavel_id) values ('Tarefa vencida', current_date - 3, $1) returning id`, [m.internas]))).rows[0].id;
    expect((await um<{ atrasada: boolean }>(`select atrasada from v_tarefas where id = $1`, [t])).atrasada).toBe(true);
    await como(db, u.internas, () => db.query(`update tarefas set status = 'concluida' where id = $1`, [t]));
    const r = await um<{ atrasada: boolean; concluida_em: Date | null }>(`select atrasada, concluida_em from v_tarefas where id = $1`, [t]);
    expect(r.atrasada).toBe(false);
    expect(r.concluida_em).not.toBeNull();
  });
  it("dependência pendente impede conclusão e ciclos são bloqueados", async () => {
    const a = (await db.query(`insert into tarefas (titulo) values ('Tarefa A') returning id`)).rows[0].id;
    const b = (await db.query(`insert into tarefas (titulo) values ('Tarefa B') returning id`)).rows[0].id;
    await db.query(`insert into tarefa_dependencias values ($1, $2)`, [b, a]);
    await expect(db.query(`update tarefas set status = 'concluida' where id = $1`, [b])).rejects.toThrow(/depende/);
    await expect(db.query(`insert into tarefa_dependencias values ($1, $2)`, [a, b])).rejects.toThrow(/ciclo/);
  });
  it("bloquear exige impedimento", async () => {
    await expect(db.query(`insert into tarefas (titulo, status) values ('Bloq', 'bloqueada')`)).rejects.toThrow(/impedimento/);
  });
  it("outra integrante não altera tarefa atribuída a alguém", async () => {
    const t = (await db.query(`insert into tarefas (titulo, responsavel_id) values ('Só minha', $1) returning id`, [m.internas])).rows[0].id;
    const r = await como(db, u.marketing, () => db.query(`update tarefas set titulo = 'Alterada' where id = $1`, [t]));
    expect(r.rowCount).toBe(0);
  });
  it("atribuição gera notificação interna para a responsável (sem duplicar)", async () => {
    const n = await como(db, u.internas, () => db.query(`select * from notificacoes where tipo = 'tarefa_atribuida'`));
    expect(n.rowCount).toBeGreaterThan(0);
    await como(db, u.internas, () => db.query(`select gerar_lembretes_prazos()`));
    const antes = (await db.query(`select count(*) c from notificacoes`)).rows[0].c;
    await como(db, u.internas, () => db.query(`select gerar_lembretes_prazos()`));
    expect((await db.query(`select count(*) c from notificacoes`)).rows[0].c).toBe(antes);
  });
});

describe("projetos", () => {
  it("não conclui com entrega obrigatória pendente e o progresso fica abaixo de 100%", async () => {
    const p = (await db.query(`insert into projetos (nome, status) values ('Projeto Teste', 'ativo') returning id`)).rows[0].id;
    await db.query(`insert into tarefas (titulo, projeto_id, status) values ('Feita', $1, 'concluida')`, [p]);
    await db.query(`insert into tarefas (titulo, projeto_id, status) values ('Cancelada', $1, 'cancelada')`, [p]);
    const e = (await db.query(`insert into entregas (projeto_id, titulo) values ($1, 'Relatório final') returning id`, [p])).rows[0].id;
    expect((await um<{ progresso_calculado: number }>(`select progresso_calculado from v_projetos where id = $1`, [p])).progresso_calculado).toBe(99);
    await expect(db.query(`update projetos set status = 'concluido' where id = $1`, [p])).rejects.toThrow(/entregas obrigatórias/);
    await db.query(`update entregas set concluida_em = now() where id = $1`, [e]);
    await db.query(`update projetos set status = 'concluido' where id = $1`, [p]);
    expect((await um<{ progresso_calculado: number }>(`select progresso_calculado from v_projetos where id = $1`, [p])).progresso_calculado).toBe(100);
  });
  it("integrante sem vínculo não edita projeto alheio", async () => {
    const r = await como(db, u.marketing, () => db.query(`update projetos set descricao = 'x' where nome = 'Projeto Trilhas'`));
    expect(r.rowCount).toBe(0);
  });
});

describe("eventos e participação", () => {
  it("inscrição não é presença e presença futura é bloqueada", async () => {
    const a = (await db.query(`insert into associadas (nome_completo, status_id) values ('Participante Única', $1) returning id`, [statusAtiva])).rows[0].id;
    const futuro = (await db.query(`insert into eventos (nome, inicio) values ('Evento futuro', now() + interval '5 days') returning id`)).rows[0].id;
    await db.query(`insert into evento_participantes (evento_id, associada_id) values ($1, $2)`, [futuro, a]);
    const v = await um<{ inscritas: string; presentes: string }>(`select inscritas, presentes from v_eventos where id = $1`, [futuro]);
    expect([Number(v.inscritas), Number(v.presentes)]).toEqual([1, 0]);
    await expect(db.query(`update evento_participantes set presente = true where evento_id = $1`, [futuro])).rejects.toThrow(/após o início/);
    await expect(db.query(`update eventos set status = 'realizado' where id = $1`, [futuro])).rejects.toThrow(/realizado/);
  });
  it("participante única é contada uma vez mesmo em vários eventos", async () => {
    const a = (await db.query(`select id from associadas where nome_completo = 'Participante Única'`)).rows[0].id;
    for (const n of ["Passado 1", "Passado 2"]) {
      const e = (await db.query(`insert into eventos (nome, inicio) values ($1, now() - interval '2 hours') returning id`, [n])).rows[0].id;
      await db.query(`insert into evento_participantes (evento_id, associada_id, presente) values ($1, $2, true)`, [e, a]);
    }
    const i = (await como(db, u.consulta, () => db.query(`select indicadores_painel(current_date - 7, current_date) i`))).rows[0].i;
    expect(Number(i.participacoes) - Number(i.participantes_unicas)).toBeGreaterThanOrEqual(1);
    const porPessoa = await um<{ c: string }>(
      `select count(distinct associada_id) c from evento_participantes ep join eventos e on e.id = ep.evento_id where presente and e.inicio::date >= current_date - 7`);
    expect(Number(i.participantes_unicas)).toBe(Number(porPessoa.c));
  });
});

describe("trilhas, parcerias, oportunidades e documentos", () => {
  it("inscrição em trilha só vira conclusão com todos os módulos concluídos", async () => {
    const t = (await db.query(`insert into trilhas (nome) values ('Trilha Teste') returning id`)).rows[0].id;
    const a = (await db.query(`insert into associadas (nome_completo, status_id) values ('Aluna Teste', $1) returning id`, [statusAtiva])).rows[0].id;
    const i = (await db.query(`insert into trilha_inscricoes (trilha_id, associada_id) values ($1, $2) returning id`, [t, a])).rows[0].id;
    await expect(db.query(`update trilha_inscricoes set status = 'concluida' where id = $1`, [i])).rejects.toThrow(/módulos/);
    const m = (await db.query(`insert into trilha_modulos (trilha_id, titulo) values ($1, 'M1') returning id`, [t])).rows[0].id;
    await expect(db.query(`update trilha_inscricoes set status = 'concluida' where id = $1`, [i])).rejects.toThrow(/0 de 1/);
    await db.query(`insert into trilha_modulo_registros values ($1, $2, true, now())`, [i, m]);
    await db.query(`update trilha_inscricoes set status = 'concluida' where id = $1`, [i]);
  });
  it("parceria só é confirmada com evidência, pela presidência ou Relações Externas", async () => {
    const p = (await insere(u.externas, `insert into parceiros (nome, etapa) values ('Org Teste', 'negociacao') returning id`)).rows[0].id;
    await expect(db.query(`update parceiros set etapa = 'confirmada' where id = $1`, [p])).rejects.toThrow(/check constraint/);
    expect((await insere(u.marketing, `update parceiros set etapa = 'confirmada', evidencia_confirmacao = 'Termo' where id = $1`, [p])).rowCount).toBe(0);
    await insere(u.externas, `update parceiros set etapa = 'confirmada', evidencia_confirmacao = 'Termo assinado' where id = $1`, [p]);
    const i = (await insere(u.consulta, `select indicadores_operacionais(current_date, current_date) i`)).rows[0].i;
    expect(Number(i.parcerias_confirmadas)).toBe(1);
    expect(Number(i.parcerias_em_negociacao)).toBe(0);
  });
  it("oportunidade com prazo vencido não aparece como vigente", async () => {
    const o = (await db.query(`insert into oportunidades (titulo, status, prazo) values ('Curso X', 'aberta', current_date - 1) returning id`)).rows[0].id;
    expect((await um<{ situacao_atual: string }>(`select situacao_atual from v_oportunidades where id = $1`, [o])).situacao_atual).toBe("prazo_encerrado");
  });
  it("documento confidencial é invisível para a equipe operacional", async () => {
    await db.query(`insert into documentos (nome, url_externa, classificacao) values ('Doc confidencial', 'https://exemplo.org/a', 'confidencial')`);
    expect((await como(db, u.internas, () => db.query(`select * from documentos where classificacao = 'confidencial'`))).rowCount).toBe(0);
    expect((await como(db, u.presidencia, () => db.query(`select * from documentos where classificacao = 'confidencial'`))).rowCount).toBe(1);
  });
  it("encaminhamento de reunião gera tarefa vinculada uma única vez", async () => {
    const r = (await db.query(`insert into reunioes (titulo, data) values ('Reunião teste', now()) returning id`)).rows[0].id;
    const e = (await db.query(`insert into encaminhamentos (reuniao_id, descricao, responsavel_id) values ($1, 'Enviar ofício', $2) returning id`, [r, m.internas])).rows[0].id;
    const t1 = (await como(db, u.internas, () => db.query(`select gerar_tarefa_de_encaminhamento($1) t`, [e]))).rows[0].t;
    const t2 = (await como(db, u.internas, () => db.query(`select gerar_tarefa_de_encaminhamento($1) t`, [e]))).rows[0].t;
    expect(t1).toBe(t2);
  });
  it("busca global respeita permissões", async () => {
    const eq = await como(db, u.internas, () => db.query(`select * from busca_global('Teste')`));
    expect(eq.rows.some((x) => x.tipo === "Associada")).toBe(true);
    const cons = await como(db, u.consulta, () => db.query(`select * from busca_global('Teste')`));
    expect(cons.rows.some((x) => x.tipo === "Associada")).toBe(false);
  });
});

describe("Ceci", () => {
  it("associada só conversa com a Ceci: não lê dados e tem limite diário", async () => {
    const id = await criarUsuaria(db, "associada", "Associada Ceci");
    expect((await insere(id, `select * from projetos`)).rowCount).toBe(0);
    expect((await insere(id, `select * from membros_equipe`)).rowCount).toBe(0);
    expect((await insere(id, `select ceci_registrar_uso(2) n`)).rows[0].n).toBe(1);
    expect((await insere(id, `select ceci_registrar_uso(2) n`)).rows[0].n).toBe(2);
    await expect(insere(id, `select ceci_registrar_uso(2)`)).rejects.toThrow(/Limite/);
    await expect(insere(u.semAcesso, `select ceci_registrar_uso(5)`)).rejects.toThrow(/Sem acesso/);
  });
});
