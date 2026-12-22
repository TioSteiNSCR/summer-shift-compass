// Dados do aparelho (localStorage), isolados por matrícula. Só roda no navegador.
// A cópia na nuvem é feita por nuvem.ts e sincronizacao.ts.
import { z } from "zod";
import { CONFIG_PADRAO, type Dados, type Perfil } from "./regras";

const PREFIXO = "cbmpb-ov";
const CHAVE_CONTAS = `${PREFIXO}:contas`;
const CHAVE_SESSAO = `${PREFIXO}:sessao`;
const chaveDados = (matricula: string) => `${PREFIXO}:dados:${matricula}`;

const dataISO = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const rascunhoChecklist = {
  posto: z.string(),
  observacao: z.string(),
  conferidos: z.record(z.string(), z.number().nonnegative()),
};

const dadosSchema = z.object({
  perfil: z.object({
    nomeGuerra: z.string(),
    matricula: z.string().min(1),
    ala: z.enum(["1", "2"]),
    inicioOrdinario: dataISO,
    meta: z.number().nonnegative(),
  }),
  config: z.object({
    valorNormal: z.number().nonnegative(),
    valorMajorado: z.number().nonnegative(),
    tetoMensal: z.number().positive(),
    ciclo: z.enum(["6", "4"]),
    feriados: z.array(dataISO),
  }),
  extras: z.array(
    z.object({
      id: z.string(),
      data: dataISO,
      local: z.string(),
      tipo: z.enum(["obrigatorio", "voluntario"]),
      horas: z.number().positive(),
      classificacao: z.enum(["normal", "majorado"]),
    }),
  ),
  permutas: z.array(
    z.object({
      id: z.string(),
      tipo: z.enum(["ordinario", "extra"]),
      direcao: z.enum(["cobri", "cobriram"]),
      colega: z.string(),
      dataOriginal: dataISO,
      dataCompensacao: z.string(),
      status: z.enum(["pendente", "quitada"]),
    }),
  ),
  // Campos criados depois: têm padrão para que dados e backups antigos continuem abrindo.
  checklists: z
    .array(z.object({ id: z.string(), data: dataISO, hora: z.string(), ...rascunhoChecklist }))
    .default([]),
  checklistAtual: z.object(rascunhoChecklist).nullable().default(null),
  simulacao: z.array(dataISO).default([]),
  trocas: z
    .array(z.object({ data: dataISO, status: z.enum(["ordinario", "folga", "extra"]) }))
    .default([]),
  nuvem: z.record(z.string(), z.object({ id: z.string(), assinatura: z.string() })).default({}),
});

const contasSchema = z.record(z.string(), z.object({ sal: z.string(), hash: z.string() }));
type Contas = z.infer<typeof contasSchema>;

const backupSchema = z.object({
  app: z.literal("cbmpb-operacao-verao"),
  matricula: z.string(),
  dados: dadosSchema,
});

/** O login da nuvem não aceita menos que isso. */
export const PIN_MINIMO = 6;

export type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string };

export function normalizarMatricula(texto: string): string {
  return texto.trim().replace(/\s+/g, "").toUpperCase();
}

export function novoId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function lerJSON(chave: string): unknown {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto ? JSON.parse(bruto) : null;
  } catch {
    return null;
  }
}

function lerContas(): Contas {
  const r = contasSchema.safeParse(lerJSON(CHAVE_CONTAS));
  return r.success ? r.data : {};
}

async function hashPin(pin: string, sal: string): Promise<string> {
  const texto = `${sal}:${pin}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const buffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
    return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  let h = 5381;
  for (let i = 0; i < texto.length; i++) h = ((h << 5) + h + texto.charCodeAt(i)) | 0;
  return `s${h}`;
}

export function carregarDados(matricula: string): Dados | null {
  const r = dadosSchema.safeParse(lerJSON(chaveDados(matricula)));
  return r.success ? r.data : null;
}

export function salvarDados(dados: Dados): void {
  localStorage.setItem(chaveDados(dados.perfil.matricula), JSON.stringify(dados));
}

export function lerSessao(): string | null {
  return localStorage.getItem(CHAVE_SESSAO);
}

export function encerrarSessao(): void {
  localStorage.removeItem(CHAVE_SESSAO);
}

export function iniciarSessao(matricula: string): void {
  localStorage.setItem(CHAVE_SESSAO, matricula);
}

export function contaLocalExiste(matricula: string): boolean {
  return Boolean(lerContas()[matricula]);
}

/** Grava (ou troca) o PIN usado para entrar neste aparelho, inclusive sem internet. */
export async function salvarContaLocal(matricula: string, pin: string): Promise<void> {
  const contas = lerContas();
  const sal = novoId();
  contas[matricula] = { sal, hash: await hashPin(pin, sal) };
  localStorage.setItem(CHAVE_CONTAS, JSON.stringify(contas));
}

export function dadosNovos(perfil: Perfil): Dados {
  return {
    perfil,
    config: { ...CONFIG_PADRAO },
    extras: [],
    permutas: [],
    checklists: [],
    checklistAtual: null,
    simulacao: [],
    trocas: [],
    nuvem: {},
  };
}

export async function cadastrarConta(perfil: Perfil, pin: string): Promise<Resultado<Dados>> {
  const matricula = normalizarMatricula(perfil.matricula);
  if (!matricula) return { ok: false, erro: "Informe a matrícula." };
  if (pin.length < PIN_MINIMO) {
    return { ok: false, erro: `O PIN precisa ter pelo menos ${PIN_MINIMO} caracteres.` };
  }
  if (contaLocalExiste(matricula)) {
    return { ok: false, erro: "Esta matrícula já está cadastrada neste dispositivo. Use Entrar." };
  }
  await salvarContaLocal(matricula, pin);
  const dados = dadosNovos({ ...perfil, matricula });
  salvarDados(dados);
  iniciarSessao(matricula);
  return { ok: true, valor: dados };
}

export async function autenticar(matriculaBruta: string, pin: string): Promise<Resultado<Dados>> {
  const matricula = normalizarMatricula(matriculaBruta);
  const conta = lerContas()[matricula];
  if (!conta || (await hashPin(pin, conta.sal)) !== conta.hash) {
    return { ok: false, erro: "Matrícula ou PIN incorretos." };
  }
  const dados = carregarDados(matricula);
  if (!dados) return { ok: false, erro: "Não foi possível ler os dados desta matrícula." };
  localStorage.setItem(CHAVE_SESSAO, matricula);
  return { ok: true, valor: dados };
}

export function gerarBackup(dados: Dados): string {
  return JSON.stringify(
    {
      app: "cbmpb-operacao-verao",
      versao: 1,
      matricula: dados.perfil.matricula,
      exportadoEm: new Date().toISOString(),
      dados,
    },
    null,
    2,
  );
}

export function lerBackup(texto: string, matriculaAtual: string): Resultado<Dados> {
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return { ok: false, erro: "O arquivo não é um backup válido." };
  }
  const r = backupSchema.safeParse(bruto);
  if (!r.success) return { ok: false, erro: "O arquivo não é um backup válido deste aplicativo." };
  if (normalizarMatricula(r.data.matricula) !== matriculaAtual) {
    return {
      ok: false,
      erro: `Este backup é da matrícula ${r.data.matricula}. Entre com essa matrícula para importar.`,
    };
  }
  return {
    ok: true,
    valor: { ...r.data.dados, perfil: { ...r.data.dados.perfil, matricula: matriculaAtual } },
  };
}

export function baixarArquivo(nome: string, conteudo: string, tipo: string): void {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
