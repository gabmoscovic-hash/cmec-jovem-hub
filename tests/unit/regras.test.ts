import { describe, expect, it } from "vitest";
import { z } from "zod";
import { contarParticipacao, eMenor, faixaEtaria, idade, parceriaConfirmada, periodoValido, progressoProjeto, situacaoOportunidade, somarDias, tarefaAtrasada } from "@/lib/regras";
import { gerarCSV } from "@/lib/csv";
import { areasDeProjeto, eGestao, papeisAtribuiveis, podeArea, podeVerAssociadas } from "@/lib/permissoes";
import { isoParaLocal, localParaISO, data } from "@/lib/formato";
import { v } from "@/lib/validacao";

const HOJE = "2026-11-27";

describe("faixa etária e menores", () => {
  it("calcula idade considerando mês e dia", () => {
    expect(idade("2008-11-28", HOJE)).toBe(17);
    expect(idade("2008-11-27", HOJE)).toBe(18);
  });
  it("classifica faixas sem armazenar", () => {
    expect(faixaEtaria("2010-01-01", HOJE)).toBe("15 a 18");
    expect(faixaEtaria("2004-06-10", HOJE)).toBe("19 a 24");
    expect(faixaEtaria(null, HOJE)).toBe("Não informada");
    expect(faixaEtaria("1990-01-01", HOJE)).toBe("25 ou mais");
  });
  it("menor por data de nascimento ou por marcação de público", () => {
    expect(eMenor("2009-01-01", false, HOJE)).toBe(true);
    expect(eMenor("2000-01-01", true, HOJE)).toBe(true);
    expect(eMenor(null, false, HOJE)).toBe(false);
  });
});

describe("tarefas e projetos", () => {
  it("concluída ou cancelada nunca é atrasada", () => {
    expect(tarefaAtrasada("a_fazer", "2026-11-26", HOJE)).toBe(true);
    expect(tarefaAtrasada("concluida", "2026-11-26", HOJE)).toBe(false);
    expect(tarefaAtrasada("cancelada", "2026-11-01", HOJE)).toBe(false);
    expect(tarefaAtrasada("em_andamento", HOJE, HOJE)).toBe(false);
    expect(tarefaAtrasada("a_fazer", null, HOJE)).toBe(false);
  });
  it("progresso ignora canceladas e não chega a 100% com entrega obrigatória pendente", () => {
    expect(progressoProjeto([], 0)).toBeNull();
    expect(progressoProjeto([{ status: "concluida" }, { status: "cancelada" }], 1)).toBe(99);
    expect(progressoProjeto([{ status: "concluida" }, { status: "cancelada" }], 0)).toBe(100);
    expect(progressoProjeto([{ status: "concluida" }, { status: "a_fazer" }, { status: "a_fazer" }], 0)).toBe(33);
  });
});

describe("participação, oportunidades e parcerias", () => {
  it("participantes únicas não duplicam pessoas", () => {
    const r = contarParticipacao([{ associadaId: "a", presente: true }, { associadaId: "a", presente: true }, { associadaId: "b", presente: false }]);
    expect(r).toEqual({ participacoes: 2, participantesUnicas: 1 });
  });
  it("oportunidade aberta com prazo vencido não é vigente", () => {
    expect(situacaoOportunidade("aberta", "2026-11-26", HOJE)).toBe("prazo_encerrado");
    expect(situacaoOportunidade("aberta", HOJE, HOJE)).toBe("aberta");
  });
  it("parceria confirmada exige evidência", () => {
    expect(parceriaConfirmada("negociacao", "x")).toBe(false);
    expect(parceriaConfirmada("confirmada", "  ")).toBe(false);
    expect(parceriaConfirmada("confirmada", "Termo assinado")).toBe(true);
  });
});

describe("permissões (espelho do banco)", () => {
  const pres = { papel: "presidencia", area: "presidencia" } as const;
  const mkt = { papel: "vice_presidencia", area: "marketing" } as const;
  const ext = { papel: "vice_presidencia", area: "relacoes_externas" } as const;
  const int = { papel: "vice_presidencia", area: "relacoes_internas" } as const;
  it("consulta e administradora técnica não veem cadastros individuais", () => {
    expect(podeVerAssociadas({ papel: "consulta", area: null })).toBe(false);
    expect(podeVerAssociadas({ papel: "admin_sistema", area: null })).toBe(false);
    expect(podeVerAssociadas(mkt)).toBe(true);
  });
  it("só a presidência tem acesso total", () => {
    expect(eGestao(pres)).toBe(true);
    expect(eGestao(mkt)).toBe(false);
    expect(papeisAtribuiveis(pres)).toContain("presidencia");
    expect(papeisAtribuiveis({ papel: "admin_sistema", area: null })).toEqual([]);
    expect(papeisAtribuiveis(int)).toEqual([]);
  });
  it("cada vice edita só a sua área", () => {
    expect(podeArea(mkt, "marketing")).toBe(true);
    expect(podeArea(mkt, "relacoes_externas")).toBe(false);
    expect(podeArea(ext, "relacoes_externas")).toBe(true);
    expect(podeArea(int, "relacoes_internas")).toBe(true);
    expect(podeArea(pres, "marketing")).toBe(true);
    expect(podeArea({ papel: "consulta", area: "marketing" }, "marketing")).toBe(false);
    expect(areasDeProjeto(mkt)).toEqual(["marketing"]);
    expect(areasDeProjeto(pres)).toHaveLength(4);
  });
});

describe("datas, CSV e validação", () => {
  it("formata no padrão brasileiro e converte horário de Brasília", () => {
    expect(data("2026-08-01")).toBe("01/08/2026");
    expect(localParaISO("2026-11-27T19:30")).toBe("2026-11-27T19:30:00-03:00");
    expect(isoParaLocal("2026-11-27T22:30:00Z")).toBe("2026-11-27T19:30");
    expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("período inválido volta ao padrão e é ordenado", () => {
    expect(periodoValido("2026-11-30", "2026-11-01")).toEqual({ inicio: "2026-11-01", fim: "2026-11-30" });
    expect(periodoValido("lixo", undefined).inicio).toMatch(/^\d{4}-\d{2}-01$/);
  });
  it("CSV escapa separadores e neutraliza fórmulas", () => {
    const csv = gerarCSV(["a", "b"], [["=HYPERLINK(1)", "x;y"], [true, null]]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain("'=HYPERLINK(1)");
    expect(csv).toContain('"x;y"');
    expect(csv).toContain("Sim;");
  });
  it("campos vazios viram nulo e mensagens são em português", () => {
    const s = z.object({ nome: v.obrigatorio("o nome"), email: v.email(), prazo: v.data(), valor: v.valor(), ok: v.booleano() });
    const r = s.safeParse({ nome: "  Ana ", email: "", prazo: "", valor: "1.234,50", ok: "on" });
    expect(r.success && r.data).toEqual({ nome: "Ana", email: null, prazo: null, valor: 1234.5, ok: true });
    const e = s.safeParse({ nome: "", email: "x", prazo: "31/12", valor: "", ok: undefined });
    expect(e.success).toBe(false);
    expect(e.error?.issues.map((i) => i.message)).toEqual(expect.arrayContaining(["Informe o nome.", "Informe um e-mail válido.", "Data inválida."]));
  });
});
