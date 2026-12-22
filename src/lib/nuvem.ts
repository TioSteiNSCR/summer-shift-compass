// Conversa com o Supabase do usuário, direto do navegador e só com a chave publicável.
// A proteção fica no banco (docs/supabase-configuracao.sql): cada militar só altera o que é dele.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  valorExtra,
  type Ciclo,
  type Dados,
  type Extra,
  type Militar,
  type Perfil,
  type PermutaNuvem,
} from "./regras";
import {
  assinaturaExtra,
  emailDaMatricula,
  planoDeEnvio,
  type CadastroNuvem,
  type ExtraRemoto,
  type ResultadoEnvio,
} from "./sincronizacao";

const env = import.meta.env as Record<string, string | undefined>;
const URL_NUVEM = env["VITE_SUPABASE_URL"] ?? "https://oytxrjawmyhminlsiiez.supabase.co";
const CHAVE_NUVEM = env["VITE_SUPABASE_ANON_KEY"] ?? "sb_publishable_VGo4R5TwaGa6_ru5nTW7MQ_2YzGzI7M";

let instancia: SupabaseClient | null = null;

// Criado só quando usado, sempre no navegador.
function cliente(): SupabaseClient {
  instancia ??= createClient(URL_NUVEM, CHAVE_NUVEM, {
    auth: { storageKey: "cbmpb-ov:nuvem", persistSession: true, autoRefreshToken: true },
  });
  return instancia;
}

interface ErroBanco {
  message: string;
  code?: string;
}

function erroDoBanco(e: ErroBanco, acao: string): Error {
  console.error(acao, e);
  if (e.code === "42501") return new Error(`Sem permissão para ${acao}.`);
  if (e.code === "23505") return new Error("Esta matrícula já tem cadastro na nuvem.");
  if (/fetch|network/i.test(e.message)) return new Error("Sem conexão com a nuvem.");
  return new Error(`Não foi possível ${acao}.`);
}

const texto = z.union([z.string(), z.number()]).transform(String);
const dia = z.string().transform((s) => s.slice(0, 10));
const ala = z.unknown().transform((v): "1" | "2" => (String(v).includes("2") ? "2" : "1"));
const ciclo = z.unknown().transform((v): Ciclo => (String(v) === "6" ? "6" : "4"));

const militarSchema = z
  .object({ matricula: texto, nome_guerra: z.string().nullable(), ala, data_inicio_ciclo: dia, ciclo })
  .transform(
    (r): Militar => ({
      matricula: r.matricula,
      nomeGuerra: r.nome_guerra ?? "",
      ala: r.ala,
      inicioOrdinario: r.data_inicio_ciclo,
      ciclo: r.ciclo,
    }),
  );

const extraSchema = z
  .object({
    id: texto,
    data: dia,
    posto: z.string().nullable(),
    tipo: z.string(),
    horas: z.coerce.number(),
    classificacao: z.string(),
  })
  .transform(
    (r): ExtraRemoto => ({
      id: r.id,
      data: r.data,
      local: r.posto ?? "",
      tipo: r.tipo === "voluntario" ? "voluntario" : "obrigatorio",
      horas: r.horas,
      classificacao: r.classificacao === "majorado" ? "majorado" : "normal",
    }),
  );

const permutaSchema = z
  .object({
    id: texto,
    matricula_solicitante: texto,
    matricula_destino: texto,
    data_origem: dia,
    data_pagamento: dia.nullable(),
    tipo_servico: z.string(),
    status: z.string(),
    criado_em: z.string().nullable().optional(),
  })
  .transform(
    (r): PermutaNuvem => ({
      id: r.id,
      solicitante: r.matricula_solicitante,
      destino: r.matricula_destino,
      dataOrigem: r.data_origem,
      dataPagamento: r.data_pagamento ?? "",
      tipo: r.tipo_servico === "ordinario" ? "ordinario" : "obrigatorio",
      status: r.status === "aceita" ? "aceita" : r.status === "recusada" ? "recusada" : "pendente",
      criadoEm: r.criado_em ?? "",
    }),
  );

const COLUNAS_MILITAR = "matricula, nome_guerra, ala, data_inicio_ciclo, ciclo";
const COLUNAS_EXTRA = "id, data, posto, tipo, horas, classificacao";

// ---------- Login ----------

/** O login por matrícula só funciona com a confirmação de e-mail desligada no Supabase. */
export async function loginLiberado(): Promise<boolean | null> {
  try {
    const r = await fetch(`${URL_NUVEM}/auth/v1/settings`, { headers: { apikey: CHAVE_NUVEM } });
    if (!r.ok) return null;
    const corpo = z.object({ mailer_autoconfirm: z.boolean() }).safeParse(await r.json());
    return corpo.success ? corpo.data.mailer_autoconfirm : null;
  } catch {
    return null;
  }
}

export type RespostaLogin =
  | { tipo: "ok"; uid: string }
  | { tipo: "credenciais" }
  | { tipo: "offline" };

export async function entrarNuvem(matricula: string, pin: string): Promise<RespostaLogin> {
  try {
    const { data, error } = await cliente().auth.signInWithPassword({
      email: emailDaMatricula(matricula),
      password: pin,
    });
    if (data.user && data.session) return { tipo: "ok", uid: data.user.id };
    if (error && (error.status === undefined || error.status === 0 || error.status >= 500)) {
      return { tipo: "offline" };
    }
    return { tipo: "credenciais" };
  } catch {
    return { tipo: "offline" };
  }
}

export type RespostaConta =
  | { tipo: "ok"; uid: string }
  | { tipo: "existe" }
  | { tipo: "erro"; erro: string };

export async function criarContaNuvem(matricula: string, pin: string): Promise<RespostaConta> {
  try {
    const { data, error } = await cliente().auth.signUp({
      email: emailDaMatricula(matricula),
      password: pin,
    });
    if (error) {
      console.error("criar conta na nuvem", error);
      if (error.code === "user_already_exists") return { tipo: "existe" };
      if (error.code === "weak_password") {
        return { tipo: "erro", erro: "A nuvem recusou este PIN por ser fraco. Escolha outro." };
      }
      if (error.code === "email_address_invalid") {
        return { tipo: "erro", erro: "A nuvem não aceitou esta matrícula para o login." };
      }
      return { tipo: "erro", erro: "Não foi possível criar a conta na nuvem." };
    }
    if (!data.user || !data.session) {
      // Sem sessão: a conta já existia ou o Supabase ainda exige confirmação por e-mail.
      return { tipo: "existe" };
    }
    return { tipo: "ok", uid: data.user.id };
  } catch {
    return { tipo: "erro", erro: "Sem conexão com a nuvem." };
  }
}

export async function sairNuvem(): Promise<void> {
  try {
    await cliente().auth.signOut({ scope: "local" });
  } catch {
    // Sair do aparelho não depende da nuvem.
  }
}

/** Conta da nuvem ainda aberta neste aparelho para a matrícula informada. */
export async function sessaoNuvem(matricula: string): Promise<string | null> {
  try {
    const { data } = await cliente().auth.getSession();
    const usuario = data.session?.user;
    return usuario && usuario.email === emailDaMatricula(matricula) ? usuario.id : null;
  } catch {
    return null;
  }
}

// ---------- Cadastro ----------

function linhaCadastro(perfil: Perfil, cicloAtual: Ciclo) {
  return {
    nome_guerra: perfil.nomeGuerra,
    ala: perfil.ala,
    data_inicio_ciclo: perfil.inicioOrdinario,
    ciclo: cicloAtual,
    meta_financeira: perfil.meta,
  };
}

export async function lerCadastro(uid: string): Promise<CadastroNuvem | null> {
  const db = cliente();
  const [linha, meta] = await Promise.all([
    db.from("users").select(COLUNAS_MILITAR).eq("id", uid).maybeSingle(),
    db.rpc("minha_meta"),
  ]);
  if (linha.error) throw erroDoBanco(linha.error, "ler seu cadastro na nuvem");
  if (!linha.data) return null;
  const m = militarSchema.parse(linha.data);
  const valorMeta = Number(meta.data);
  return {
    perfil: {
      nomeGuerra: m.nomeGuerra,
      matricula: m.matricula,
      ala: m.ala,
      inicioOrdinario: m.inicioOrdinario,
      meta: Number.isFinite(valorMeta) && valorMeta >= 0 ? valorMeta : 0,
    },
    ciclo: m.ciclo,
  };
}

export async function criarCadastro(uid: string, perfil: Perfil, cicloAtual: Ciclo): Promise<void> {
  const { error } = await cliente()
    .from("users")
    .insert({ id: uid, matricula: perfil.matricula, ...linhaCadastro(perfil, cicloAtual) });
  if (error) throw erroDoBanco(error, "criar seu cadastro na nuvem");
}

export async function salvarCadastro(uid: string, perfil: Perfil, cicloAtual: Ciclo): Promise<void> {
  const { error } = await cliente().from("users").update(linhaCadastro(perfil, cicloAtual)).eq("id", uid);
  if (error) throw erroDoBanco(error, "salvar seu cadastro na nuvem");
}

// ---------- Leitura ----------

export async function lerMeusExtras(uid: string): Promise<ExtraRemoto[]> {
  const { data, error } = await cliente().from("extras").select(COLUNAS_EXTRA).eq("user_id", uid);
  if (error) throw erroDoBanco(error, "ler seus extras na nuvem");
  return z.array(extraSchema).parse(data);
}

export async function lerMilitares(): Promise<Militar[]> {
  const { data, error } = await cliente().from("users").select(COLUNAS_MILITAR).order("nome_guerra");
  if (error) throw erroDoBanco(error, "ler a lista de militares");
  return z.array(militarSchema).parse(data);
}

export async function lerPermutas(): Promise<PermutaNuvem[]> {
  const { data, error } = await cliente().from("permutas").select("*");
  if (error) throw erroDoBanco(error, "ler as permutas");
  return z.array(permutaSchema).parse(data);
}

/** Matrículas que registraram extra voluntário no dia. */
export async function lerVoluntariosDoDia(data: string): Promise<string[]> {
  const r = await cliente().from("extras").select("matricula").eq("data", data).eq("tipo", "voluntario");
  if (r.error) throw erroDoBanco(r.error, "ler os extras do dia");
  return z.array(z.object({ matricula: texto })).parse(r.data).map((l) => l.matricula);
}

// ---------- Envio dos extras ----------

function linhaExtra(e: Extra, dados: Dados) {
  return {
    data: e.data,
    posto: e.local,
    tipo: e.tipo,
    horas: e.horas,
    classificacao: e.classificacao,
    valor: valorExtra(e, dados.config),
  };
}

/** Manda o que falta; devolve o que deu certo mesmo se parar no meio. */
export async function enviarExtras(
  uid: string,
  dados: Dados,
): Promise<{ resultado: ResultadoEnvio; erro: Error | null }> {
  const db = cliente();
  const plano = planoDeEnvio(dados.extras, dados.nuvem);
  const resultado: ResultadoEnvio = { definir: {}, remover: [] };
  const umId = z.object({ id: texto });
  const inserir = async (e: Extra) => {
    const r = await db
      .from("extras")
      .insert({ ...linhaExtra(e, dados), user_id: uid, matricula: dados.perfil.matricula })
      .select("id")
      .single();
    if (r.error) throw erroDoBanco(r.error, "salvar o extra na nuvem");
    resultado.definir[e.id] = { id: umId.parse(r.data).id, assinatura: assinaturaExtra(e) };
  };
  try {
    for (const e of plano.inserir) await inserir(e);
    for (const { extra, id } of plano.alterar) {
      const r = await db.from("extras").update(linhaExtra(extra, dados)).eq("id", id).select("id");
      if (r.error) throw erroDoBanco(r.error, "atualizar o extra na nuvem");
      if (z.array(umId).parse(r.data).length === 0) await inserir(extra);
      else resultado.definir[extra.id] = { id, assinatura: assinaturaExtra(extra) };
    }
    for (const { idLocal, id } of plano.apagar) {
      const r = await db.from("extras").delete().eq("id", id);
      if (r.error) throw erroDoBanco(r.error, "apagar o extra na nuvem");
      resultado.remover.push(idLocal);
    }
    return { resultado, erro: null };
  } catch (e) {
    return { resultado, erro: e instanceof Error ? e : new Error("Falha ao enviar para a nuvem.") };
  }
}

// ---------- Permutas ----------

export async function pedirPermuta(p: {
  solicitante: string;
  destino: string;
  dataOrigem: string;
  dataPagamento: string;
  tipo: PermutaNuvem["tipo"];
}): Promise<void> {
  const { error } = await cliente().from("permutas").insert({
    matricula_solicitante: p.solicitante,
    matricula_destino: p.destino,
    data_origem: p.dataOrigem,
    data_pagamento: p.dataPagamento,
    tipo_servico: p.tipo,
    status: "pendente",
  });
  if (error) throw erroDoBanco(error, "enviar o pedido de permuta");
}

export async function responderPermuta(id: string, status: "aceita" | "recusada"): Promise<void> {
  const r = await cliente().from("permutas").update({ status }).eq("id", id).select("id");
  if (r.error) throw erroDoBanco(r.error, "responder a permuta");
  if (r.data.length === 0) throw new Error("Esta permuta já foi respondida ou cancelada.");
}

export async function cancelarPermuta(id: string): Promise<void> {
  const r = await cliente().from("permutas").delete().eq("id", id).select("id");
  if (r.error) throw erroDoBanco(r.error, "cancelar a permuta");
  if (r.data.length === 0) throw new Error("Esta permuta já foi respondida.");
}
