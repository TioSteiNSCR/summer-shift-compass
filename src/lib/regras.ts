// Regras de negócio do controle de extras (CBMPB – Operação Verão).
// Datas são sempre strings "AAAA-MM-DD" e calculadas em UTC para não variar com o fuso.

import type { ChecklistFeito, RascunhoChecklist } from "./checklist";

export type Classificacao = "normal" | "majorado";
export type TipoExtra = "obrigatorio" | "voluntario";
export type Ciclo = "6" | "4";
export type StatusDia = "ordinario" | "folga" | "extra";

export interface Extra {
  id: string;
  data: string;
  local: string;
  tipo: TipoExtra;
  horas: number;
  classificacao: Classificacao;
}

export interface Permuta {
  id: string;
  tipo: "ordinario" | "extra";
  direcao: "cobri" | "cobriram";
  colega: string;
  dataOriginal: string;
  dataCompensacao: string;
  status: "pendente" | "quitada";
}

export interface Config {
  valorNormal: number;
  valorMajorado: number;
  tetoMensal: number;
  ciclo: Ciclo;
  feriados: string[];
}

export interface Perfil {
  nomeGuerra: string;
  matricula: string;
  ala: "1" | "2";
  inicioOrdinario: string;
  meta: number;
}

export interface Dados {
  perfil: Perfil;
  config: Config;
  extras: Extra[];
  permutas: Permuta[];
  checklists: ChecklistFeito[];
  checklistAtual: RascunhoChecklist | null;
  /** Folgas marcadas na simulação (datas AAAA-MM-DD). */
  simulacao: string[];
}

export const CONFIG_PADRAO: Config = {
  valorNormal: 15.97,
  valorMajorado: 20.76,
  tetoMensal: 288,
  ciclo: "4",
  feriados: [],
};

export const CICLOS: Record<Ciclo, StatusDia[]> = {
  "6": ["ordinario", "folga", "ordinario", "folga", "extra", "folga"],
  "4": ["ordinario", "folga", "extra", "folga"],
};

export const ROTULO_STATUS: Record<StatusDia, string> = {
  ordinario: "Serviço Ordinário",
  folga: "Folga",
  extra: "Extra Obrigatório",
};

export const LOCAIS_SUGERIDOS = [
  "Praia da Penha",
  "Tambaú",
  "Cabo Branco",
  "Guarda-Vidas",
  "Manaíra",
  "Bessa",
];

// Feriados nacionais de data fixa (MM-DD); outros podem ser adicionados nas configurações.
const FERIADOS_FIXOS = [
  "01-01",
  "04-21",
  "05-01",
  "09-07",
  "10-12",
  "11-02",
  "11-15",
  "11-20",
  "12-25",
];

const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function partes(iso: string): [number, number, number] {
  const [a, m, d] = iso.split("-").map(Number);
  return [a ?? 1970, m ?? 1, d ?? 1];
}

function dois(n: number): string {
  return String(n).padStart(2, "0");
}

function isoUTC(d: Date): string {
  return `${d.getUTCFullYear()}-${dois(d.getUTCMonth() + 1)}-${dois(d.getUTCDate())}`;
}

export function dataValida(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [a, m, d] = partes(iso);
  return isoUTC(new Date(Date.UTC(a, m - 1, d))) === iso;
}

export function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}

export function diaSemana(iso: string): number {
  const [a, m, d] = partes(iso);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

export function diasEntre(inicio: string, fim: string): number {
  const [a1, m1, d1] = partes(inicio);
  const [a2, m2, d2] = partes(fim);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000);
}

export function ehFeriado(iso: string, feriadosExtras: string[] = []): boolean {
  return FERIADOS_FIXOS.includes(iso.slice(5)) || feriadosExtras.includes(iso);
}

/** Sextas, sábados, domingos e feriados pagam a hora majorada. */
export function ehMajorado(iso: string, feriadosExtras: string[] = []): boolean {
  const dia = diaSemana(iso);
  return dia === 0 || dia === 5 || dia === 6 || ehFeriado(iso, feriadosExtras);
}

export function classificacaoDoDia(iso: string, feriadosExtras: string[] = []): Classificacao {
  return ehMajorado(iso, feriadosExtras) ? "majorado" : "normal";
}

/** Serviço de um mês é pago no último dia útil do mês seguinte. */
export function dataPagamento(iso: string): string {
  const [a, m] = partes(iso);
  const d = new Date(Date.UTC(a, m + 1, 0));
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) {
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return isoUTC(d);
}

export function mesDe(iso: string): string {
  return iso.slice(0, 7);
}

export function somarMes(mes: string, delta: number): string {
  const [a, m] = partes(`${mes}-01`);
  const d = new Date(Date.UTC(a, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${dois(d.getUTCMonth() + 1)}`;
}

export function diasDoMes(mes: string): string[] {
  const [a, m] = partes(`${mes}-01`);
  const total = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return Array.from({ length: total }, (_, i) => `${mes}-${dois(i + 1)}`);
}

/** Posição do dia no ciclo de escala; null antes do início do ordinário. */
export function statusDia(iso: string, inicioOrdinario: string, ciclo: Ciclo): StatusDia | null {
  if (!dataValida(inicioOrdinario)) return null;
  const diff = diasEntre(inicioOrdinario, iso);
  if (diff < 0) return null;
  const sequencia = CICLOS[ciclo];
  return sequencia[diff % sequencia.length] ?? null;
}

export function valorHora(classificacao: Classificacao, config: Config): number {
  return classificacao === "majorado" ? config.valorMajorado : config.valorNormal;
}

export function valorExtra(
  extra: Pick<Extra, "horas" | "classificacao">,
  config: Config,
): number {
  return Math.round(extra.horas * valorHora(extra.classificacao, config) * 100) / 100;
}

export function horasNoMes(extras: Extra[], mes: string, ignorarId?: string): number {
  return extras
    .filter((e) => mesDe(e.data) === mes && e.id !== ignorarId)
    .reduce((s, e) => s + e.horas, 0);
}

export function totalPrevisto(extras: Extra[], config: Config): number {
  return Math.round(extras.reduce((s, e) => s + valorExtra(e, config), 0) * 100) / 100;
}

export const HORAS_PIOR_CENARIO = 16;
export const HORAS_MELHOR_CENARIO = 20;

export interface CenarioSimulacao {
  horas: number;
  obrigatorios: number;
  voluntarios: number;
  total: number;
  acimaDoTeto: boolean;
}

/** Folga em que ainda dá para simular um extra voluntário (sem extra já registrado). */
export function folgaSimulavel(
  dia: string,
  dados: Pick<Dados, "perfil" | "config" | "extras">,
): boolean {
  return (
    statusDia(dia, dados.perfil.inicioOrdinario, dados.config.ciclo) === "folga" &&
    !dados.extras.some((e) => e.data === dia)
  );
}

function cenario(
  mes: string,
  dados: Pick<Dados, "perfil" | "config" | "extras">,
  simulados: string[],
  horasPorServico: number,
): CenarioSimulacao {
  const { perfil, config, extras } = dados;
  let horas = 0;
  let obrigatorios = 0;
  let voluntarios = 0;
  // Extras já registrados contam com as horas reais.
  for (const e of extras) {
    if (mesDe(e.data) !== mes) continue;
    horas += e.horas;
    if (e.tipo === "obrigatorio") obrigatorios += valorExtra(e, config);
    else voluntarios += valorExtra(e, config);
  }
  for (const dia of diasDoMes(mes)) {
    if (extras.some((e) => e.data === dia)) continue;
    const status = statusDia(dia, perfil.inicioOrdinario, config.ciclo);
    const valor = valorExtra(
      { horas: horasPorServico, classificacao: classificacaoDoDia(dia, config.feriados) },
      config,
    );
    if (status === "extra") {
      horas += horasPorServico;
      obrigatorios += valor;
    } else if (status === "folga" && simulados.includes(dia)) {
      horas += horasPorServico;
      voluntarios += valor;
    }
  }
  const centavos = (n: number) => Math.round(n * 100) / 100;
  return {
    horas,
    obrigatorios: centavos(obrigatorios),
    voluntarios: centavos(voluntarios),
    total: centavos(obrigatorios + voluntarios),
    acimaDoTeto: horas > config.tetoMensal,
  };
}

/** Simulação do mês: pior cenário (16h por serviço) e melhor cenário (20h por serviço). */
export function simularMes(
  mes: string,
  dados: Pick<Dados, "perfil" | "config" | "extras">,
  simulados: string[],
): { pior: CenarioSimulacao; melhor: CenarioSimulacao } {
  return {
    pior: cenario(mes, dados, simulados, HORAS_PIOR_CENARIO),
    melhor: cenario(mes, dados, simulados, HORAS_MELHOR_CENARIO),
  };
}

export interface LinhaPrevisao {
  pagamento: string;
  competencia: string;
  quantidade: number;
  horas: number;
  horasNormal: number;
  horasMajorado: number;
  valor: number;
}

/** Quanto cai na conta em cada data de pagamento. */
export function previsao(extras: Extra[], config: Config): LinhaPrevisao[] {
  const mapa = new Map<string, LinhaPrevisao>();
  for (const e of extras) {
    const pagamento = dataPagamento(e.data);
    const linha = mapa.get(pagamento) ?? {
      pagamento,
      competencia: mesDe(e.data),
      quantidade: 0,
      horas: 0,
      horasNormal: 0,
      horasMajorado: 0,
      valor: 0,
    };
    linha.quantidade += 1;
    linha.horas += e.horas;
    if (e.classificacao === "majorado") linha.horasMajorado += e.horas;
    else linha.horasNormal += e.horas;
    linha.valor = Math.round((linha.valor + valorExtra(e, config)) * 100) / 100;
    mapa.set(pagamento, linha);
  }
  return [...mapa.values()].sort((a, b) => a.pagamento.localeCompare(b.pagamento));
}

export interface SaldoColega {
  colega: string;
  saldo: number;
  pendentes: number;
}

/** Saldo de serviços pendentes por colega: positivo = o colega me deve. */
export function saldosPermutas(permutas: Permuta[]): SaldoColega[] {
  const mapa = new Map<string, SaldoColega>();
  for (const p of permutas) {
    if (p.status !== "pendente") continue;
    const chave = p.colega.trim().toLowerCase();
    const atual = mapa.get(chave) ?? { colega: p.colega.trim(), saldo: 0, pendentes: 0 };
    atual.saldo += p.direcao === "cobri" ? 1 : -1;
    atual.pendentes += 1;
    mapa.set(chave, atual);
  }
  return [...mapa.values()].sort((a, b) => a.colega.localeCompare(b.colega));
}

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatarBRL(valor: number): string {
  return moeda.format(valor);
}

export function formatarData(iso: string): string {
  if (!dataValida(iso)) return "—";
  const [a, m, d] = partes(iso);
  return `${dois(d)}/${dois(m)}/${a}`;
}

export function formatarHoras(horas: number): string {
  return `${String(Math.round(horas * 100) / 100).replace(".", ",")}h`;
}

export function nomeMes(mes: string): string {
  const [a, m] = partes(`${mes}-01`);
  return `${MESES[m - 1] ?? ""}/${a}`;
}

export function numeroDe(texto: string): number {
  return Number(texto.trim().replace(/\./g, "").replace(",", "."));
}

export function resumoWhatsApp(dados: Dados): string {
  const linhas = previsao(dados.extras, dados.config);
  const total = totalPrevisto(dados.extras, dados.config);
  const corpo = linhas.map(
    (l) =>
      `📅 ${formatarData(l.pagamento)} (ref. ${nomeMes(l.competencia)}): ${formatarHoras(l.horas)} — ${formatarBRL(l.valor)}`,
  );
  return [
    "*Operação Verão CBMPB — Previsão de Extras*",
    `Militar: ${dados.perfil.nomeGuerra} (Mat. ${dados.perfil.matricula})`,
    "",
    ...(corpo.length > 0 ? corpo : ["Nenhum extra registrado."]),
    "",
    `*Total previsto: ${formatarBRL(total)}*`,
  ].join("\n");
}

function decimal(n: number): string {
  return n.toFixed(2).replace(".", ",");
}

export function relatorioCSV(dados: Dados): string {
  const cabecalho = [
    "Data",
    "Local",
    "Tipo",
    "Horas",
    "Classificação",
    "Valor da hora",
    "Valor",
    "Competência",
    "Pagamento previsto",
  ];
  const linhas = [...dados.extras]
    .sort((a, b) => a.data.localeCompare(b.data))
    .map((e) => [
      formatarData(e.data),
      e.local,
      e.tipo === "obrigatorio" ? "Extra Obrigatório" : "Extra Voluntário",
      decimal(e.horas),
      e.classificacao === "majorado" ? "Majorado" : "Normal",
      decimal(valorHora(e.classificacao, dados.config)),
      decimal(valorExtra(e, dados.config)),
      nomeMes(mesDe(e.data)),
      formatarData(dataPagamento(e.data)),
    ]);
  return [cabecalho, ...linhas]
    .map((l) => l.map((c) => `"${c.replace(/"/g, '""')}"`).join(";"))
    .join("\r\n");
}
