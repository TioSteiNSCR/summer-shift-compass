import { useState, type FormEvent } from "react";
import { Flame } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApp } from "@/hooks/use-app";
import { dataValida, numeroDe } from "@/lib/regras";
import { Campo, Rodape, Segmentado } from "./ui";

export function Login() {
  const { entrar, cadastrar } = useApp();
  const [modo, setModo] = useState<"entrar" | "cadastrar">("entrar");
  const [matricula, setMatricula] = useState("");
  const [pin, setPin] = useState("");
  const [nome, setNome] = useState("");
  const [ala, setAla] = useState<"1" | "2">("1");
  const [inicio, setInicio] = useState("2026-12-19");
  const [meta, setMeta] = useState("9000,00");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    let falha: string | null;
    if (modo === "entrar") {
      falha = await entrar(matricula, pin);
    } else {
      const valorMeta = numeroDe(meta);
      if (!nome.trim()) falha = "Informe o nome de guerra.";
      else if (!dataValida(inicio)) falha = "Informe a data de início do ordinário.";
      else if (!Number.isFinite(valorMeta) || valorMeta < 0) falha = "Informe uma meta válida.";
      else {
        falha = await cadastrar(
          { nomeGuerra: nome.trim(), matricula, ala, inicioOrdinario: inicio, meta: valorMeta },
          pin,
        );
      }
    }
    setErro(falha);
    setEnviando(false);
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
              minLength={4}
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
            Seus dados ficam salvos neste dispositivo. Use a opção Backup para salvar ou transferir
            para outro celular.
          </p>
        </form>
      </div>
      <Rodape className="pb-4 text-primary-foreground/60" />
    </div>
  );
}
