import { describe, expect, it } from "vitest";
import {
  CONFIG_PADRAO,
  dataPagamento,
  ehMajorado,
  previsao,
  saldosPermutas,
  statusDia,
  valorExtra,
  type Extra,
  type Permuta,
} from "@/lib/regras";

describe("valor da hora extra", () => {
  it("hora normal vale R$ 15,97", () => {
    expect(valorExtra({ horas: 16, classificacao: "normal" }, CONFIG_PADRAO)).toBe(255.52);
  });
  it("hora majorada vale R$ 20,76", () => {
    expect(valorExtra({ horas: 16, classificacao: "majorado" }, CONFIG_PADRAO)).toBe(332.16);
  });
  it("teto mensal padrão é de 288 horas", () => {
    expect(CONFIG_PADRAO.tetoMensal).toBe(288);
  });
});

describe("dia majorado", () => {
  it("segunda a quinta é normal", () => {
    for (const d of ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"]) {
      expect(ehMajorado(d)).toBe(false);
    }
  });
  it("sexta, sábado e domingo são majorados", () => {
    for (const d of ["2026-12-18", "2026-12-19", "2026-12-20"]) {
      expect(ehMajorado(d)).toBe(true);
    }
  });
  it("feriados são majorados mesmo em dia de semana", () => {
    expect(ehMajorado("2026-12-25")).toBe(true);
    expect(ehMajorado("2027-01-01")).toBe(true);
    expect(ehMajorado("2027-04-21")).toBe(true);
    expect(ehMajorado("2027-02-09")).toBe(false);
    expect(ehMajorado("2027-02-09", ["2027-02-09"])).toBe(true);
  });
});

describe("data de pagamento", () => {
  it("é o último dia útil do mês seguinte", () => {
    expect(dataPagamento("2026-12-20")).toBe("2027-01-29");
    expect(dataPagamento("2027-01-10")).toBe("2027-02-26");
    expect(dataPagamento("2027-02-05")).toBe("2027-03-31");
  });
  it("agrupa a previsão por data de pagamento", () => {
    const extras: Extra[] = [
      { id: "a", data: "2026-12-23", local: "", tipo: "obrigatorio", horas: 16, classificacao: "normal" },
      { id: "b", data: "2026-12-26", local: "", tipo: "voluntario", horas: 20, classificacao: "majorado" },
      { id: "c", data: "2027-01-04", local: "", tipo: "obrigatorio", horas: 18, classificacao: "normal" },
    ];
    const linhas = previsao(extras, CONFIG_PADRAO);
    expect(linhas.map((l) => [l.pagamento, l.horas, l.valor])).toEqual([
      ["2027-01-29", 36, 670.72],
      ["2027-02-26", 18, 287.46],
    ]);
  });
});

describe("ciclo de escala", () => {
  const dias = ["2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"];
  it("ciclo de 6 dias", () => {
    expect(dias.map((d) => statusDia(d, "2026-12-19", "6"))).toEqual([
      "ordinario", "folga", "ordinario", "folga", "extra", "folga", "ordinario",
    ]);
  });
  it("ciclo de 4 dias", () => {
    expect(dias.map((d) => statusDia(d, "2026-12-19", "4"))).toEqual([
      "ordinario", "folga", "extra", "folga", "ordinario", "folga", "extra",
    ]);
  });
  it("não há escala antes do início", () => {
    expect(statusDia("2026-12-18", "2026-12-19", "6")).toBeNull();
  });
});

describe("saldo de permutas", () => {
  it("soma +1 quando cobri e -1 quando me cobriram, só nas pendentes", () => {
    const base = { tipo: "ordinario", dataOriginal: "2026-12-20", dataCompensacao: "" } as const;
    const permutas: Permuta[] = [
      { ...base, id: "1", colega: "Silva", direcao: "cobri", status: "pendente" },
      { ...base, id: "2", colega: "silva ", direcao: "cobri", status: "pendente" },
      { ...base, id: "3", colega: "Souza", direcao: "cobriram", status: "pendente" },
      { ...base, id: "4", colega: "Souza", direcao: "cobriram", status: "quitada" },
    ];
    expect(saldosPermutas(permutas).map((s) => [s.colega, s.saldo])).toEqual([
      ["Silva", 2],
      ["Souza", -1],
    ]);
  });
});
