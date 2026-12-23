import { useState, type FormEvent } from "react";
import { Check, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDados } from "@/hooks/use-app";
import { cancelarPermuta, pedirPermuta, responderPermuta } from "@/lib/nuvem";
import { dataValida, formatarData, hojeISO, statusDoDia, type PermutaNuvem } from "@/lib/regras";
import { Campo, Cartao, Segmentado, Selo } from "./ui";

const TIPO = { ordinario: "Ordinário", obrigatorio: "Extra Obrigatório" } as const;

export function SemNuvem({ titulo }: { titulo: string }) {
  return (
    <Cartao>
      <h2 className="text-xl font-bold uppercase">{titulo}</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Disponível com a conta na nuvem. Para conectar, saia (em Perfil) e entre de novo com sua
        matrícula e PIN, com internet.
      </p>
    </Cartao>
  );
}

export function PermutasNuvem({ para, dia }: { para?: string; dia?: string }) {
  const { dados, nuvem } = useDados();
  const eu = dados.perfil.matricula;
  const colegas = nuvem.militares.filter((m) => m.matricula !== eu);
  const diaInicial = dia ?? hojeISO();
  const [destino, setDestino] = useState(para ?? "");
  const [dataOrigem, setDataOrigem] = useState(diaInicial);
  const [dataPagamento, setDataPagamento] = useState("");
  const [tipo, setTipo] = useState<PermutaNuvem["tipo"]>(
    statusDoDia(diaInicial, dados) === "extra" ? "obrigatorio" : "ordinario",
  );
  const [ocupado, setOcupado] = useState(false);

  if (!nuvem.conectado) return <SemNuvem titulo="Permutas entre militares" />;

  const nome = (matricula: string) => {
    const m = nuvem.militares.find((x) => x.matricula === matricula);
    return m ? `${m.nomeGuerra} (${matricula})` : `Mat. ${matricula}`;
  };
  const minhas = nuvem.permutas
    .filter((p) => p.solicitante === eu || p.destino === eu)
    .sort((a, b) => b.dataOrigem.localeCompare(a.dataOrigem));
  const recebidas = minhas.filter((p) => p.destino === eu && p.status === "pendente");
  const demais = minhas.filter((p) => !(p.destino === eu && p.status === "pendente"));

  async function executar(acao: () => Promise<void>, sucesso: string) {
    setOcupado(true);
    try {
      await acao();
      toast.success(sucesso);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível concluir.");
    } finally {
      await nuvem.recarregar();
      setOcupado(false);
    }
  }

  function solicitar(e: FormEvent) {
    e.preventDefault();
    if (!destino) return void toast.error("Escolha o militar.");
    if (!dataValida(dataOrigem)) return void toast.error("Informe o dia cedido.");
    if (!dataValida(dataPagamento)) return void toast.error("Informe o dia de compensação.");
    if (dataPagamento === dataOrigem) {
      return void toast.error("O dia de compensação precisa ser diferente do dia cedido.");
    }
    void executar(async () => {
      await pedirPermuta({ solicitante: eu, destino, dataOrigem, dataPagamento, tipo });
      setDataPagamento("");
    }, "Pedido de permuta enviado.");
  }

  function descricao(p: PermutaNuvem) {
    return `${TIPO[p.tipo]} · cede ${formatarData(p.dataOrigem)}${
      p.dataPagamento ? ` · compensa ${formatarData(p.dataPagamento)}` : ""
    }`;
  }

  return (
    <>
      <Cartao>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <h2 className="truncate text-xl font-bold uppercase">Pedidos para você</h2>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void nuvem.recarregar()}
            disabled={nuvem.atualizando}
          >
            <RefreshCw className="size-4" /> Atualizar
          </Button>
        </div>
        {recebidas.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Nenhum pedido aguardando sua resposta.</p>
        ) : (
          <ul className="mt-2 divide-y">
            {recebidas.map((p) => (
              <li key={p.id} className="space-y-2 py-3">
                <p className="font-semibold">{nome(p.solicitante)}</p>
                <p className="text-sm text-muted-foreground">
                  Pede que você assuma o serviço dele em {formatarData(p.dataOrigem)} (
                  {TIPO[p.tipo]})
                  {p.dataPagamento
                    ? ` e assume o seu em ${formatarData(p.dataPagamento)}.`
                    : "."}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={ocupado}
                    onClick={() =>
                      void executar(() => responderPermuta(p.id, "aceita"), "Permuta aceita.")
                    }
                  >
                    <Check className="size-4" /> Aceitar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive"
                    disabled={ocupado}
                    onClick={() =>
                      void executar(() => responderPermuta(p.id, "recusada"), "Permuta recusada.")
                    }
                  >
                    <X className="size-4" /> Recusar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <Cartao>
        <form onSubmit={solicitar} className="space-y-4">
          <h2 className="text-xl font-bold uppercase">Solicitar permuta</h2>
          <Campo rotulo="Militar" htmlFor="permuta-militar">
            <Select value={destino} onValueChange={setDestino}>
              <SelectTrigger id="permuta-militar" className="h-11 w-full text-base">
                <SelectValue placeholder={colegas.length ? "Escolha o militar" : "Nenhum colega cadastrado"} />
              </SelectTrigger>
              <SelectContent>
                {colegas.map((m) => (
                  <SelectItem key={m.matricula} value={m.matricula}>
                    {m.nomeGuerra} · Mat. {m.matricula} · Ala {m.ala}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Campo>
          <Campo rotulo="Serviço cedido">
            <Segmentado
              rotulo="Serviço cedido"
              valor={tipo}
              aoMudar={setTipo}
              opcoes={[
                { valor: "ordinario", rotulo: TIPO.ordinario },
                { valor: "obrigatorio", rotulo: TIPO.obrigatorio },
              ]}
            />
          </Campo>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo rotulo="Dia cedido (ele assume o seu)" htmlFor="permuta-dia-cedido">
              <Input
                id="permuta-dia-cedido"
                type="date"
                value={dataOrigem}
                onChange={(e) => setDataOrigem(e.target.value)}
                className="h-11 text-base"
              />
            </Campo>
            <Campo rotulo="Dia de compensação (você assume o dele)" htmlFor="permuta-dia-compensacao">
              <Input
                id="permuta-dia-compensacao"
                type="date"
                value={dataPagamento}
                onChange={(e) => setDataPagamento(e.target.value)}
                className="h-11 text-base"
              />
            </Campo>
          </div>
          <Button type="submit" disabled={ocupado} className="h-12 w-full text-base font-semibold">
            Solicitar permuta
          </Button>
        </form>
      </Cartao>

      <Cartao>
        <h2 className="text-xl font-bold uppercase">Suas permutas</h2>
        {demais.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Nenhuma permuta com colegas ainda.</p>
        ) : (
          <ul className="mt-2 divide-y">
            {demais.map((p) => {
              const pedi = p.solicitante === eu;
              return (
                <li key={p.id} className="space-y-2 py-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {pedi ? `Para ${nome(p.destino)}` : `De ${nome(p.solicitante)}`}
                      </p>
                      <p className="text-sm text-muted-foreground">{descricao(p)}</p>
                    </div>
                    <Selo
                      tom={p.status === "aceita" ? "folga" : p.status === "recusada" ? "ordinario" : "majorado"}
                    >
                      {p.status === "aceita" ? "Aceita" : p.status === "recusada" ? "Recusada" : "Pendente"}
                    </Selo>
                  </div>
                  {pedi && p.status === "pendente" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-destructive"
                      disabled={ocupado}
                      onClick={() => void executar(() => cancelarPermuta(p.id), "Pedido cancelado.")}
                    >
                      <X className="size-4" /> Cancelar pedido
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Cartao>
    </>
  );
}
