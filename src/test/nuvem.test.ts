import { describe, expect, it } from "vitest";
import {
  situacaoNoDia,
  statusDoDia,
  trocasDe,
  type Extra,
  type Militar,
  type PermutaNuvem,
} from "@/lib/regras";
import {
  assinaturaExtra,
  emailDaMatricula,
  mesclarExtras,
  planoDeEnvio,
} from "@/lib/sincronizacao";

// Ciclo de 4 dias a partir de 19/12: 19 ordinário, 20 folga, 21 extra, 22 folga, 23 ordinário.
const ana: Militar = { matricula: "100", nomeGuerra: "Ana", ala: "1", inicioOrdinario: "2026-12-19", ciclo: "4" };
// Bia começa um dia depois: 20 ordinário, 21 folga, 22 extra, 23 folga, 24 ordinário.
const bia: Militar = { matricula: "200", nomeGuerra: "Bia", ala: "2", inicioOrdinario: "2026-12-20", ciclo: "4" };

const pedido: PermutaNuvem = {
  id: "1",
  solicitante: "100",
  destino: "200",
  dataOrigem: "2026-12-23",
  dataPagamento: "2026-12-24",
  tipo: "ordinario",
  status: "pendente",
  criadoEm: "2026-12-20T10:00:00Z",
};
const aceita: PermutaNuvem = { ...pedido, status: "aceita" };

const escala = (m: Militar, permutas: PermutaNuvem[]) => ({
  perfil: { inicioOrdinario: m.inicioOrdinario },
  config: { ciclo: m.ciclo },
  trocas: trocasDe(m.matricula, permutas),
});

describe("permuta entre militares", () => {
  it("pedido pendente ou recusado não muda a escala de ninguém", () => {
    expect(trocasDe("100", [pedido])).toEqual([]);
    expect(trocasDe("200", [{ ...pedido, status: "recusada" }])).toEqual([]);
  });

  it("ao aceitar, quem cedeu folga no dia cedido e trabalha no dia de compensação", () => {
    expect(statusDoDia("2026-12-23", escala(ana, [aceita]))).toBe("folga");
    expect(statusDoDia("2026-12-24", escala(ana, [aceita]))).toBe("ordinario");
  });

  it("ao aceitar, o colega assume o dia cedido e folga no dia de compensação", () => {
    expect(statusDoDia("2026-12-23", escala(bia, [aceita]))).toBe("ordinario");
    expect(statusDoDia("2026-12-24", escala(bia, [aceita]))).toBe("folga");
  });

  it("os outros dias e os outros militares seguem o ciclo", () => {
    expect(statusDoDia("2026-12-21", escala(ana, [aceita]))).toBe("extra");
    expect(trocasDe("300", [aceita])).toEqual([]);
  });

  it("permuta de extra obrigatório passa o extra para o colega", () => {
    const extra: PermutaNuvem = { ...aceita, dataOrigem: "2026-12-21", dataPagamento: "2026-12-22", tipo: "obrigatorio" };
    expect(statusDoDia("2026-12-21", escala(ana, [extra]))).toBe("folga");
    expect(statusDoDia("2026-12-21", escala(bia, [extra]))).toBe("extra");
    expect(statusDoDia("2026-12-22", escala(ana, [extra]))).toBe("extra");
  });
});

describe("escalados do dia", () => {
  it("separa ordinário, extra obrigatório, folga e extra voluntário", () => {
    expect(situacaoNoDia("2026-12-19", ana, [], false)).toBe("ordinario");
    expect(situacaoNoDia("2026-12-21", ana, [], false)).toBe("extra");
    expect(situacaoNoDia("2026-12-20", ana, [], false)).toBe("folga");
    expect(situacaoNoDia("2026-12-20", ana, [], true)).toBe("voluntario");
  });

  it("quem ainda não começou a escala fica fora da folga", () => {
    expect(situacaoNoDia("2026-12-19", bia, [], false)).toBe("sem-escala");
  });

  it("considera as permutas aceitas", () => {
    expect(situacaoNoDia("2026-12-23", ana, [aceita], false)).toBe("folga");
    expect(situacaoNoDia("2026-12-23", bia, [aceita], false)).toBe("ordinario");
  });
});

const extra = (id: string, data: string, horas = 16): Extra => ({
  id,
  data,
  local: "Tambaú",
  tipo: "obrigatorio",
  horas,
  classificacao: "normal",
});
const enviado = (e: Extra, idNuvem: string) => ({ [e.id]: { id: idNuvem, assinatura: assinaturaExtra(e) } });

describe("sincronização dos extras", () => {
  it("primeira sincronização envia todos os extras do aparelho", () => {
    const locais = [extra("a", "2026-12-21"), extra("b", "2026-12-25")];
    const { extras, mapa } = mesclarExtras(locais, {}, []);
    expect(extras).toEqual(locais);
    expect(planoDeEnvio(extras, mapa).inserir).toEqual(locais);
  });

  it("em outro aparelho, os extras da nuvem aparecem sem serem reenviados", () => {
    const { extras, mapa } = mesclarExtras([], {}, [extra("77", "2026-12-21")]);
    expect(extras).toHaveLength(1);
    expect(extras[0]).toMatchObject({ data: "2026-12-21", horas: 16 });
    expect(planoDeEnvio(extras, mapa)).toEqual({ inserir: [], alterar: [], apagar: [] });
  });

  it("extra apagado em outro aparelho some daqui", () => {
    const a = extra("a", "2026-12-21");
    expect(mesclarExtras([a], enviado(a, "77"), []).extras).toEqual([]);
  });

  it("extra alterado em outro aparelho é atualizado aqui", () => {
    const a = extra("a", "2026-12-21");
    const { extras } = mesclarExtras([a], enviado(a, "77"), [extra("77", "2026-12-21", 20)]);
    expect(extras).toEqual([{ ...a, horas: 20 }]);
  });

  it("alteração feita aqui e ainda não enviada vence e é enviada", () => {
    const a = extra("a", "2026-12-21");
    const editado = { ...a, horas: 18 };
    const { extras, mapa } = mesclarExtras([editado], enviado(a, "77"), [extra("77", "2026-12-21")]);
    expect(extras).toEqual([editado]);
    expect(planoDeEnvio(extras, mapa).alterar).toEqual([{ extra: editado, id: "77" }]);
  });

  it("extra apagado aqui é apagado na nuvem e não volta", () => {
    const a = extra("a", "2026-12-21");
    const { extras, mapa } = mesclarExtras([], enviado(a, "77"), [extra("77", "2026-12-21")]);
    expect(extras).toEqual([]);
    expect(planoDeEnvio(extras, mapa).apagar).toEqual([{ idLocal: "a", id: "77" }]);
  });
});

describe("login por matrícula", () => {
  it("a mesma matrícula gera sempre o mesmo endereço de login", () => {
    expect(emailDaMatricula("AB 123.456-7")).toBe("ab123.456-7@cbmpb-extras.local");
    expect(emailDaMatricula("ab123.456-7")).toBe(emailDaMatricula("AB123.456-7"));
  });
});
