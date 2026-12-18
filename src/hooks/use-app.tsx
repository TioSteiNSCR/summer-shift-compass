import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  autenticar,
  cadastrarConta,
  carregarDados,
  encerrarSessao,
  lerSessao,
  salvarDados,
} from "@/lib/armazenamento";
import type { Dados, Perfil } from "@/lib/regras";

interface Contexto {
  pronto: boolean;
  dados: Dados | null;
  entrar: (matricula: string, pin: string) => Promise<string | null>;
  cadastrar: (perfil: Perfil, pin: string) => Promise<string | null>;
  sair: () => void;
  atualizar: (fn: (atual: Dados) => Dados) => void;
}

const AppContexto = createContext<Contexto | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [pronto, setPronto] = useState(false);
  const [dados, setDados] = useState<Dados | null>(null);

  useEffect(() => {
    const matricula = lerSessao();
    if (matricula) {
      const salvos = carregarDados(matricula);
      if (salvos) setDados(salvos);
      else encerrarSessao();
    }
    setPronto(true);
  }, []);

  useEffect(() => {
    if (dados) salvarDados(dados);
  }, [dados]);

  const entrar = useCallback(async (matricula: string, pin: string) => {
    const r = await autenticar(matricula, pin);
    if (!r.ok) return r.erro;
    setDados(r.valor);
    return null;
  }, []);

  const cadastrar = useCallback(async (perfil: Perfil, pin: string) => {
    const r = await cadastrarConta(perfil, pin);
    if (!r.ok) return r.erro;
    setDados(r.valor);
    return null;
  }, []);

  const sair = useCallback(() => {
    encerrarSessao();
    setDados(null);
  }, []);

  const atualizar = useCallback((fn: (atual: Dados) => Dados) => {
    setDados((atual) => (atual ? fn(atual) : atual));
  }, []);

  const valor = useMemo(
    () => ({ pronto, dados, entrar, cadastrar, sair, atualizar }),
    [pronto, dados, entrar, cadastrar, sair, atualizar],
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
  const { dados, atualizar, sair } = useApp();
  if (!dados) throw new Error("Nenhum militar logado");
  return { dados, atualizar, sair };
}
