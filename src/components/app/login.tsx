import { useState, type FormEvent } from "react";
import { Flame } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApp, type RespostaAcesso } from "@/hooks/use-app";
import { PIN_MINIMO } from "@/lib/armazenamento";
import { dataValida, numeroDe } from "@/lib/regras";
import { Campo, Rodape, Segmentado } from "./ui";

export function Login() {
  const { entrar, cadastrar, enviarParaNuvem, entrarSoLocal } = useApp();
  const [modo, setModo] = useState<"entrar" | "cadastrar">("entrar");
  const [matricula, setMatricula] = useState("");
  const [pin, setPin] = useState("");
  const [nome, setNome] = useState("");
  const [ala, setAla] = useState<"1" | "2">("1");
  const [inicio, setInicio] = useState("2026-12-19");
  const [meta, setMeta] = useState("9000,00");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [convite, setConvite] = useState(false);
  const [pinNuvem, setPinNuvem] = useState("");
  const pinCurto = pin.length < PIN_MINIMO;

  function tratar(r: RespostaAcesso) {
    if (r.tipo === "oferecer-nuvem") setConvite(true);
    else if (r.tipo === "erro") setErro(r.erro);
  }

  async function executar(acao: () => Promise<RespostaAcesso>) {
    setErro(null);
    setEnviando(true);
    try {
      tratar(await acao());
    } catch {
      setErro("Algo deu errado. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (modo === "entrar") {
      void executar(() => entrar(matricula, pin));
      return;
    }
    const valorMeta = numeroDe(meta);
    if (!nome.trim()) setErro("Informe o nome de guerra.");
    else if (!dataValida(inicio)) setErro("Informe a data de início do ordinário.");
    else if (!Number.isFinite(valorMeta) || valorMeta < 0) setErro("Informe uma meta válida.");
    else {
      void executar(() =>
        cadastrar(
          { nomeGuerra: nome.trim(), matricula, ala, inicioOrdinario: inicio, meta: valorMeta },
          pin,
        ),
      );
    }
  }

  function responderConvite(aceitou: boolean) {
    setConvite(false);
    void executar(() =>
      aceitou ? enviarParaNuvem(matricula, pinCurto ? pinNuvem : pin) : entrarSoLocal(matricula, pin),
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-primary">
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-8">
        <div className="mb-6 flex flex-col items-center text-center text-primary-foreground">
          <div className="mb-3 flex size-16 items-center justify-center rounded-2xl border border-majorado/50 bg-navy-soft">
            <Flame className="size-9 text-majorado" aria-hidden />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-majorado">
            CBMPB · Operação Verão
          </p>
          <h1 className="mt-1 text-4xl font-bold uppercase leading-none">Controle de Extras</h1>
          <p className="mt-2 max-w-xs text-sm text-primary-foreground/70">
            Escala, serviços extras, permutas e previsão de pagamento.
          </p>
        </div>

        <form
          onSubmit={enviar}
          className="w-full max-w-sm space-y-4 rounded-2xl bg-card p-5 shadow-(--shadow-card)"
        >
          <Segmentado
            rotulo="Acesso"
            valor={modo}
            aoMudar={(m) => {
              setModo(m);
              setErro(null);
            }}
            opcoes={[
              { valor: "entrar", rotulo: "Entrar" },
              { valor: "cadastrar", rotulo: "Cadastrar" },
            ]}
          />

          {modo === "cadastrar" ? (
            <Campo rotulo="Nome de Guerra" htmlFor="nome">
              <Input
                id="nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                autoComplete="nickname"
                className="h-11 text-base"
              />
            </Campo>
          ) : null}

          <Campo rotulo="Matrícula Militar" htmlFor="matricula">
            <Input
              id="matricula"
              value={matricula}
              onChange={(e) => setMatricula(e.target.value)}
              inputMode="numeric"
              autoComplete="username"
              required
              className="h-11 text-base"
            />
          </Campo>

          <Campo rotulo="PIN / Senha" htmlFor="pin">
            <Input
              id="pin"
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              autoComplete={modo === "entrar" ? "current-password" : "new-password"}
              required
              minLength={modo === "entrar" ? 4 : PIN_MINIMO}
              className="h-11 text-base"
            />
          </Campo>

          {modo === "cadastrar" ? (
            <>
              <Campo rotulo="Ala">
                <Segmentado
                  rotulo="Ala"
                  valor={ala}
                  aoMudar={setAla}
                  opcoes={[
                    { valor: "1", rotulo: "Ala 1" },
                    { valor: "2", rotulo: "Ala 2" },
                  ]}
                />
              </Campo>
              <Campo rotulo="Início do ordinário" htmlFor="inicio">
                <Input
                  id="inicio"
                  type="date"
                  value={inicio}
                  onChange={(e) => setInicio(e.target.value)}
                  className="h-11 text-base"
                />
              </Campo>
              <Campo rotulo="Meta financeira (R$)" htmlFor="meta">
                <Input
                  id="meta"
                  inputMode="decimal"
                  value={meta}
                  onChange={(e) => setMeta(e.target.value)}
                  className="h-11 text-base"
                />
              </Campo>
            </>
          ) : null}

          {erro ? (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {erro}
            </p>
          ) : null}

          <Button type="submit" disabled={enviando} className="h-12 w-full text-base font-semibold">
            {modo === "entrar" ? "Entrar" : "Criar cadastro"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Seus dados ficam salvos neste dispositivo e na nuvem, para abrir em outro celular com a
            mesma matrícula e PIN. A opção Backup continua disponível.
          </p>
        </form>
      </div>

      <AlertDialog open={convite} onOpenChange={(aberto) => (aberto ? null : setConvite(false))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Salvar na nuvem?</AlertDialogTitle>
            <AlertDialogDescription>
              Sua matrícula ainda não está salva na nuvem. Deseja criar seu cadastro online e
              sincronizar os dados deste dispositivo automaticamente?
            </AlertDialogDescription>
          </AlertDialogHeader>
          {pinCurto ? (
            <Campo rotulo={`Novo PIN (mínimo de ${PIN_MINIMO} caracteres)`} htmlFor="pin-nuvem">
              <Input
                id="pin-nuvem"
                type="password"
                value={pinNuvem}
                onChange={(e) => setPinNuvem(e.target.value)}
                autoComplete="new-password"
                className="h-11 text-base"
              />
              <p className="text-xs text-muted-foreground">
                A nuvem não aceita PIN curto. Este novo PIN passa a valer também neste aparelho.
              </p>
            </Campo>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => responderConvite(false)}>
              Agora não
            </AlertDialogCancel>
            <Button
              onClick={() => responderConvite(true)}
              disabled={pinCurto && pinNuvem.length < PIN_MINIMO}
            >
              Sim, sincronizar
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Rodape className="pb-4 text-primary-foreground/60" />
    </div>
  );
}
