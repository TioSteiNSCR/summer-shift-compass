// Checklist de materiais do posto de guarda-vidas. É só um apoio: NÃO substitui o
// checklist oficial do sistema Bravo Verão.

export interface ItemChecklist {
  id: string;
  nome: string;
  quantidade: number;
}

export interface CategoriaChecklist {
  id: string;
  nome: string;
  itens: ItemChecklist[];
}

/** Quantidade encontrada de cada item, pela id do item. Item ausente = ainda não conferido. */
export type Conferidos = Record<string, number>;

export interface RascunhoChecklist {
  posto: string;
  observacao: string;
  conferidos: Conferidos;
}

export interface ChecklistFeito extends RascunhoChecklist {
  id: string;
  data: string;
  hora: string;
}

export const AVISO_CHECKLIST =
  "Este checklist NÃO é válido para o sistema oficial. Ele serve apenas para facilitar a vida do guarda-vidas. O checklist oficial no sistema Bravo Verão continua obrigatório e deve ser feito normalmente — este aqui existe só porque o do Bravo fica disponível apenas na praia.";

export const RASCUNHO_VAZIO: RascunhoChecklist = { posto: "", observacao: "", conferidos: {} };

function categoria(id: string, nome: string, itens: [number, string][]): CategoriaChecklist {
  return {
    id,
    nome,
    itens: itens.map(([quantidade, item], i) => ({ id: `${id}-${i + 1}`, nome: item, quantidade })),
  };
}

// As ids dependem da posição: acrescente itens novos sempre no fim da categoria.
export const CATEGORIAS: CategoriaChecklist[] = [
  categoria("oxigenoterapia", "Oxigenoterapia", [
    [1, "Cilindro de oxigênio"],
    [3, "Extensor"],
    [3, "Cateter adulto"],
    [2, "Cateter infantil"],
    [2, "Máscara com reservatório adulto"],
    [2, "Máscara com reservatório infantil"],
    [1, "Pocket"],
    [1, "BVM adulto"],
    [1, "BVM infantil"],
    [1, "Kit de cânulas"],
    [1, "Manta aluminizada"],
    [5, "Gazes"],
  ]),
  categoria("curativo", "Kit Curativo", [
    [15, "Luvas"],
    [7, "Ataduras"],
    [25, "Máscaras"],
    [2, "Compressa estéril"],
    [2, "Esparadrapo"],
    [2, "Soro fisiológico"],
    [6, "Gaze"],
    [3, "Tala de moldagem"],
    [1, "Bandagem triangular"],
    [30, "Pulseiras"],
  ]),
  categoria("sinais", "Sinais Vitais", [
    [1, "Termômetro"],
    [1, "Lanterna"],
    [1, "Oxímetro de dedo"],
    [1, "Glicosímetro"],
    [50, "Tiras reagentes"],
    [50, "Lancetas"],
  ]),
  categoria("diversos", "Diversos", [
    [2, "Manta aluminizada"],
    [1, "BVM adulto"],
    [1, "Tesoura corta-vestes"],
    [1, "Colar cervical"],
    [1, "Pocket"],
    [1, "Fita zebrada"],
    [1, "Vinagre"],
  ]),
];

export interface FaltaItem {
  item: ItemChecklist;
  encontrado: number;
  falta: number;
}

export interface ResumoCategoria {
  categoria: CategoriaChecklist;
  completos: number;
  pendentes: number;
  faltas: FaltaItem[];
}

export interface ResumoChecklist {
  categorias: ResumoCategoria[];
  total: number;
  completos: number;
  comFalta: number;
  pendentes: number;
}

/** Completo = quantidade encontrada igual à prevista; pendente = ainda não conferido. */
export function resumoChecklist(conferidos: Conferidos): ResumoChecklist {
  const categorias = CATEGORIAS.map((cat) => {
    const r: ResumoCategoria = { categoria: cat, completos: 0, pendentes: 0, faltas: [] };
    for (const item of cat.itens) {
      const encontrado = conferidos[item.id];
      if (encontrado === undefined) r.pendentes += 1;
      else if (encontrado >= item.quantidade) r.completos += 1;
      else r.faltas.push({ item, encontrado, falta: item.quantidade - encontrado });
    }
    return r;
  });
  const soma = (f: (r: ResumoCategoria) => number) => categorias.reduce((s, r) => s + f(r), 0);
  return {
    categorias,
    total: soma((r) => r.categoria.itens.length),
    completos: soma((r) => r.completos),
    comFalta: soma((r) => r.faltas.length),
    pendentes: soma((r) => r.pendentes),
  };
}

export function horaAgora(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
