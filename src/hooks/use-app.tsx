import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import {
  PIN_MINIMO,
  autenticar,
  cadastrarConta,
  carregarDados,
  contaLocalExiste,
  dadosNovos,
  encerrarSessao,
  iniciarSessao,
  lerSessao,
  normalizarMatricula,
  salvarContaLocal,
  salvarDados,
} from "@/lib/armazenamento";
import * as nuvem from "@/lib/nuvem";
import { CONFIG_PADRAO, type Dados, type Militar, type Perfil, type PermutaNuvem } from "@/lib/regras";
import {
  aplicarEnvio,
  aplicarNuvem,
  assinaturaCadastro,
  planoDeEnvio,
  planoVazio,
} from "@/lib/sincronizacao";

export type RespostaAcesso =
  | { tipo: "ok" }
  | { tipo: "erro"; erro: string }
  /** A matrícula existe neste aparelho, mas ainda não na nuvem. */
  | { tipo: "oferecer-nuvem" };

interface EstadoNuvem {
  conectado: boolean;
  atualizando: boolean;
  militares: Militar[];
  permutas: PermutaNuvem[];
  recarregar: () => Promise<void>;
}

interface Contexto {
  pronto: boolean;
  dados: Dados | null;
  nuvem: EstadoNuvem;
  entrar: (matricula: string, pin: string) => Promise<RespostaAcesso>;
  cadastrar: (perfil: Perfil, pin: string) => Promise<RespostaAcesso>;
  /** Resposta "sim" ao convite de salvar na nuvem. */
  enviarParaNuvem: (matricula: string, pin: string) => Promise<RespostaAcesso>;
  /** Resposta "não": segue só com os dados do aparelho. */
  entrarSoLocal: (matricula: string, pin: string) => Promise<RespostaAcesso>;
  sair: () => void;
  atualizar: (fn: (atual: Dados) => Dados) => void;
}

const AppContexto = createContext<Contexto | null>(null);

const OK: RespostaAcesso = { tipo: "ok" };
const erro = (texto: string): RespostaAcesso => ({ tipo: "erro", erro: texto });
const mensagem = (e: unknown, padrao: string) => (e instanceof Error ? e.message : padrao);

export function AppProvider({ children }: { children: ReactNode }) {
  const [pronto, setPronto] = useState(false);
  const [dados, setDados] = useState<Dados | null>(null);
  const [uid, setUid] = useState<string | null>(null);
  const [atualizando, setAtualizando] = useState(false);
  const [militares, setMilitares] = useState<Militar[]>([]);
  const [permutas, setPermutas] = useState<PermutaNuvem[]>([]);

  // A referência é a fonte da verdade: a fila da nuvem lê o valor mais novo sem esperar o React.
  const dadosRef = useRef<Dados | null>(null);
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const cadastroEnviado = useRef<string | null>(null);
  const extrasComFalha = useRef<unknown>(null);
  const ultimaLeitura = useRef(0);

  const definir = useCallback((fn: (atual: Dados | null) => Dados | null) => {
    const novo = fn(dadosRef.current);
    dadosRef.current = novo;
    setDados(novo);
  }, []);

  // Leituras e envios nunca rodam ao mesmo tempo, para não duplicar extras.
  const naFila = useCallback(<T,>(fn: () => Promise<T>): Promise<T> => {
    const p = fila.current.then(fn, fn);
    fila.current = p.catch(() => undefined);
    return p;
  }, []);

  const puxar = useCallback(
    (id: string, matricula: string) =>
      naFila(async () => {
        setAtualizando(true);
        try {
          const [cadastro, extras, lista, todas] = await Promise.all([
            nuvem.lerCadastro(id),
            nuvem.lerMeusExtras(id),
            nuvem.lerMilitares(),
            nuvem.lerPermutas(),
          ]);
          if (dadosRef.current?.perfil.matricula !== matricula) return;
          if (cadastro) {
            cadastroEnviado.current = assinaturaCadastro(cadastro.perfil, cadastro.ciclo);
          }
          definir((d) => (d ? aplicarNuvem(d, { cadastro, extras, permutas: todas }) : d));
          setMilitares(lista);
          setPermutas(todas);
          ultimaLeitura.current = Date.now();
        } finally {
          setAtualizando(false);
        }
      }),
    [naFila, definir],
  );

  useEffect(() => {
    const matricula = lerSessao();
    const salvos = matricula ? carregarDados(matricula) : null;
    if (matricula && salvos) {
      definir(() => salvos);
      void nuvem.sessaoNuvem(matricula).then((id) => {
        if (!id || dadosRef.current?.perfil.matricula !== matricula) return;
        setUid(id);
        puxar(id, matricula).catch(() => undefined);
      });
    } else if (matricula) {
      encerrarSessao();
    }
    setPronto(true);
  }, [definir, puxar]);

  useEffect(() => {
    if (dados) salvarDados(dados);
  }, [dados]);

  // Envia extras criados, alterados ou apagados.
  const extras = dados?.extras;
  useEffect(() => {
    const atual = dadosRef.current;
    if (!uid || !atual || !extras || extrasComFalha.current === extras) return;
    if (planoVazio(planoDeEnvio(atual.extras, atual.nuvem))) return;
    const espera = setTimeout(() => {
      void naFila(async () => {
        const agora = dadosRef.current;
        if (!agora) return;
        const { resultado, erro: falha } = await nuvem.enviarExtras(uid, agora);
        if (falha) extrasComFalha.current = dadosRef.current?.extras ?? null;
        definir((d) => (d ? { ...d, nuvem: aplicarEnvio(d.nuvem, resultado) } : d));
        if (falha) toast.error(`${falha.message} O extra continua salvo neste aparelho.`);
      });
    }, 600);
    return () => clearTimeout(espera);
  }, [uid, extras, naFila, definir]);

  // Envia mudanças do cadastro (nome, ala, início, ciclo e meta).
  const assinatura = dados ? assinaturaCadastro(dados.perfil, dados.config.ciclo) : null;
  useEffect(() => {
    if (!uid || !assinatura || cadastroEnviado.current === null) return;
    if (cadastroEnviado.current === assinatura) return;
    const espera = setTimeout(() => {
      void naFila(async () => {
        const agora = dadosRef.current;
        if (!agora) return;
        try {
          await nuvem.salvarCadastro(uid, agora.perfil, agora.config.ciclo);
          cadastroEnviado.current = assinaturaCadastro(agora.perfil, agora.config.ciclo);
        } catch (e) {
          toast.error(mensagem(e, "Não foi possível salvar seu cadastro na nuvem."));
        }
      });
    }, 800);
    return () => clearTimeout(espera);
  }, [uid, assinatura, naFila]);

  const recarregar = useCallback(async () => {
    const matricula = dadosRef.current?.perfil.matricula;
    if (!uid || !matricula) return;
    try {
      await puxar(uid, matricula);
    } catch (e) {
      toast.error(mensagem(e, "Não foi possível atualizar pela nuvem."));
    }
  }, [uid, puxar]);

  // Ao voltar para o aplicativo, busca o que os colegas mudaram.
  useEffect(() => {
    if (!uid) return;
    const aoVoltar = () => {
      const matricula = dadosRef.current?.perfil.matricula;
      if (document.visibilityState !== "visible" || !matricula) return;
      if (Date.now() - ultimaLeitura.current < 30_000) return;
      puxar(uid, matricula).catch(() => undefined);
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [uid, puxar]);

  /** Já com o login da nuvem aceito: garante o cadastro online e abre o aplicativo. */
  const concluirNaNuvem = useCallback(
    async (matricula: string, pin: string, id: string, novo: Perfil | null): Promise<RespostaAcesso> => {
      try {
        const local = carregarDados(matricula);
        let cadastro = await nuvem.lerCadastro(id);
        if (!cadastro) {
          const origem = novo
            ? { perfil: novo, ciclo: CONFIG_PADRAO.ciclo }
            : local
              ? { perfil: local.perfil, ciclo: local.config.ciclo }
              : null;
          if (!origem) {
            await nuvem.sairNuvem();
            return erro(
              "Seu cadastro na nuvem está incompleto. Use a aba Cadastrar com a mesma matrícula e o mesmo PIN.",
            );
          }
          cadastro = { perfil: { ...origem.perfil, matricula }, ciclo: origem.ciclo };
          await nuvem.criarCadastro(id, cadastro.perfil, cadastro.ciclo);
        }
        await salvarContaLocal(matricula, pin);
        iniciarSessao(matricula);
        cadastroEnviado.current = null;
        extrasComFalha.current = null;
        definir(() => local ?? dadosNovos({ ...cadastro.perfil, matricula }));
        setUid(id);
        try {
          await puxar(id, matricula);
        } catch (e) {
          toast.error(mensagem(e, "Não foi possível atualizar pela nuvem."));
        }
        return OK;
      } catch (e) {
        await nuvem.sairNuvem();
        return erro(mensagem(e, "Não foi possível concluir o acesso pela nuvem."));
      }
    },
    [definir, puxar],
  );

  const abrirLocal = useCallback(
    (valor: Dados) => {
      setUid(null);
      definir(() => valor);
    },
    [definir],
  );

  const entrar = useCallback(
    async (bruta: string, pin: string): Promise<RespostaAcesso> => {
      const matricula = normalizarMatricula(bruta);
      if (!matricula) return erro("Informe a matrícula.");
      const r = await nuvem.entrarNuvem(matricula, pin);
      if (r.tipo === "ok") return concluirNaNuvem(matricula, pin, r.uid, null);
      const local = await autenticar(matricula, pin);
      if (r.tipo === "offline") {
        if (!local.ok) {
          return erro("Sem conexão com a nuvem, e este aparelho não tem dados dessa matrícula com esse PIN.");
        }
        abrirLocal(local.valor);
        toast.info("Sem conexão com a nuvem: usando os dados deste aparelho.");
        return OK;
      }
      if (!local.ok) return erro("Matrícula ou PIN incorretos.");
      if ((await nuvem.loginLiberado()) !== true) {
        abrirLocal(local.valor);
        return OK;
      }
      return { tipo: "oferecer-nuvem" };
    },
    [concluirNaNuvem, abrirLocal],
  );

  const entrarSoLocal = useCallback(
    async (bruta: string, pin: string): Promise<RespostaAcesso> => {
      const local = await autenticar(normalizarMatricula(bruta), pin);
      if (!local.ok) return erro(local.erro);
      abrirLocal(local.valor);
      return OK;
    },
    [abrirLocal],
  );

  const enviarParaNuvem = useCallback(
    async (bruta: string, pin: string): Promise<RespostaAcesso> => {
      const matricula = normalizarMatricula(bruta);
      if (pin.length < PIN_MINIMO) {
        return erro(`Para a nuvem, o PIN precisa ter pelo menos ${PIN_MINIMO} caracteres.`);
      }
      if (!carregarDados(matricula)) return erro("Este aparelho não tem dados dessa matrícula.");
      const conta = await nuvem.criarContaNuvem(matricula, pin);
      if (conta.tipo === "erro") return erro(conta.erro);
      if (conta.tipo === "existe") {
        return erro("Esta matrícula já tem cadastro na nuvem com outro PIN. Entre com o PIN usado na nuvem.");
      }
      return concluirNaNuvem(matricula, pin, conta.uid, null);
    },
    [concluirNaNuvem],
  );

  const cadastrar = useCallback(
    async (perfil: Perfil, pin: string): Promise<RespostaAcesso> => {
      const matricula = normalizarMatricula(perfil.matricula);
      if (!matricula) return erro("Informe a matrícula.");
      if (pin.length < PIN_MINIMO) {
        return erro(`O PIN precisa ter pelo menos ${PIN_MINIMO} caracteres.`);
      }
      if (contaLocalExiste(matricula)) {
        return erro("Esta matrícula já está cadastrada neste dispositivo. Use Entrar.");
      }
      if ((await nuvem.loginLiberado()) !== true) {
        const local = await cadastrarConta(perfil, pin);
        if (!local.ok) return erro(local.erro);
        abrirLocal(local.valor);
        toast.info("Cadastro salvo só neste aparelho: a nuvem não está disponível agora.");
        return OK;
      }
      const conta = await nuvem.criarContaNuvem(matricula, pin);
      if (conta.tipo === "erro") return erro(conta.erro);
      if (conta.tipo === "ok") return concluirNaNuvem(matricula, pin, conta.uid, perfil);
      const r = await nuvem.entrarNuvem(matricula, pin);
      if (r.tipo === "ok") return concluirNaNuvem(matricula, pin, r.uid, perfil);
      return erro("Esta matrícula já está cadastrada na nuvem. Use Entrar com o PIN cadastrado.");
    },
    [concluirNaNuvem, abrirLocal],
  );

  const sair = useCallback(() => {
    encerrarSessao();
    void nuvem.sairNuvem();
    cadastroEnviado.current = null;
    setUid(null);
    setMilitares([]);
    setPermutas([]);
    definir(() => null);
  }, [definir]);

  const atualizar = useCallback(
    (fn: (atual: Dados) => Dados) => definir((atual) => (atual ? fn(atual) : atual)),
    [definir],
  );

  const estadoNuvem = useMemo(
    () => ({ conectado: uid !== null, atualizando, militares, permutas, recarregar }),
    [uid, atualizando, militares, permutas, recarregar],
  );

  const valor = useMemo(
    () => ({
      pronto,
      dados,
      nuvem: estadoNuvem,
      entrar,
      cadastrar,
      enviarParaNuvem,
      entrarSoLocal,
      sair,
      atualizar,
    }),
    [pronto, dados, estadoNuvem, entrar, cadastrar, enviarParaNuvem, entrarSoLocal, sair, atualizar],
  );

  return <AppContexto.Provider value={valor}>{children}</AppContexto.Provider>;
}

export function useApp(): Contexto {
  const ctx = useContext(AppContexto);
  if (!ctx) throw new Error("useApp precisa estar dentro de AppProvider");
  return ctx;
}

/** Para telas internas: só são renderizadas com um militar logado. */
export function useDados() {
  const { dados, atualizar, sair, nuvem: estado } = useApp();
  if (!dados) throw new Error("Nenhum militar logado");
  return { dados, atualizar, sair, nuvem: estado };
}
