import { describe, expect, it } from "vitest";
import { AVISO_CHECKLIST, CATEGORIAS, resumoChecklist, type Conferidos } from "@/lib/checklist";

const lista = (nome: string) =>
  CATEGORIAS.find((c) => c.nome === nome)?.itens.map((i) => `${i.quantidade} ${i.nome}`);

const tudoCompleto = (): Conferidos =>
  Object.fromEntries(CATEGORIAS.flatMap((c) => c.itens.map((i) => [i.id, i.quantidade])));

describe("itens do checklist", () => {
  it("tem as quatro categorias pedidas", () => {
    expect(CATEGORIAS.map((c) => c.nome)).toEqual([
      "Oxigenoterapia",
      "Kit Curativo",
      "Sinais Vitais",
      "Diversos",
    ]);
  });
  it("oxigenoterapia", () => {
    expect(lista("Oxigenoterapia")).toEqual([
      "1 Cilindro de oxigênio",
      "3 Extensor",
      "3 Cateter adulto",
      "2 Cateter infantil",
      "2 Máscara com reservatório adulto",
      "2 Máscara com reservatório infantil",
      "1 Pocket",
      "1 BVM adulto",
      "1 BVM infantil",
      "1 Kit de cânulas",
      "1 Manta aluminizada",
      "5 Gazes",
    ]);
  });
  it("kit curativo", () => {
    expect(lista("Kit Curativo")).toEqual([
      "15 Luvas",
      "7 Ataduras",
      "25 Máscaras",
      "2 Compressa estéril",
      "2 Esparadrapo",
      "2 Soro fisiológico",
      "6 Gaze",
      "3 Tala de moldagem",
      "1 Bandagem triangular",
      "30 Pulseiras",
    ]);
  });
  it("sinais vitais", () => {
    expect(lista("Sinais Vitais")).toEqual([
      "1 Termômetro",
      "1 Lanterna",
      "1 Oxímetro de dedo",
      "1 Glicosímetro",
      "50 Tiras reagentes",
      "50 Lancetas",
    ]);
  });
  it("diversos", () => {
    expect(lista("Diversos")).toEqual([
      "2 Manta aluminizada",
      "1 BVM adulto",
      "1 Tesoura corta-vestes",
      "1 Colar cervical",
      "1 Pocket",
      "1 Fita zebrada",
      "1 Vinagre",
    ]);
  });
  it("cada item tem uma id única", () => {
    const ids = CATEGORIAS.flatMap((c) => c.itens.map((i) => i.id));
    expect(new Set(ids).size).toBe(35);
  });
});

describe("aviso do checklist", () => {
  it("deixa claro que não vale para o sistema oficial e que o Bravo Verão continua obrigatório", () => {
    expect(AVISO_CHECKLIST).toContain("NÃO é válido para o sistema oficial");
    expect(AVISO_CHECKLIST).toContain("Bravo Verão continua obrigatório");
  });
});

describe("resumo do checklist", () => {
  it("nada conferido: tudo pendente", () => {
    const r = resumoChecklist({});
    expect(r).toMatchObject({ total: 35, completos: 0, comFalta: 0, pendentes: 35 });
  });
  it("tudo na quantidade prevista: completo e sem faltas", () => {
    const r = resumoChecklist(tudoCompleto());
    expect(r).toMatchObject({ total: 35, completos: 35, comFalta: 0, pendentes: 0 });
  });
  it("quantidade menor que a prevista aparece como falta", () => {
    const r = resumoChecklist({ ...tudoCompleto(), "oxigenoterapia-2": 1, "sinais-5": 0 });
    expect(r).toMatchObject({ completos: 33, comFalta: 2, pendentes: 0 });
    expect(r.categorias[0]?.faltas).toEqual([
      { item: { id: "oxigenoterapia-2", nome: "Extensor", quantidade: 3 }, encontrado: 1, falta: 2 },
    ]);
    expect(r.categorias[2]?.faltas[0]).toMatchObject({ encontrado: 0, falta: 50 });
  });
});
