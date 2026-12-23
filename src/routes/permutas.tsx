import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PermutasNuvem } from "@/components/app/permutas-nuvem";
import { Campo, Cartao, Segmentado, Selo, Titulo } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDados } from "@/hooks/use-app";
import { novoId } from "@/lib/armazenamento";
import { cabecalho } from "@/lib/seo";
import {
  dataValida,
  formatarData,
  hojeISO,
  saldosPermutas,
  type Permuta,
} from "@/lib/regras";

export const Route = createFileRoute("/permutas")({
  // Vindos do "Escalados do Dia": colega e dia já preenchidos no pedido.
  validateSearch: (s: Record<string, unknown>): { para?: string; dia?: string } => {
    const para = s["para"];
    const dia = s["dia"];
    return {
      ...(typeof para === "string" || typeof para === "number" ? { para: String(para) } : {}),
      ...(typeof dia === "string" && dataValida(dia) ? { dia } : {}),
    };
  },
  head: () =>
    cabecalho(
      "Permutas",
      "Controle de trocas de serviço: quem você cobriu, quem cobriu você e o saldo com cada colega.",
    ),
  component: Permutas,
});

function plural(n: number) {
  return `${n} ${n === 1 ? "serviço" : "serviços"}`;
}

function Permutas() {
  const { dados, atualizar } = useDados();
  const busca = Route.useSearch();
  const [tipo, setTipo] = useState<Permuta["tipo"]>("ordinario");
  const [direcao, setDirecao] = useState<Permuta["direcao"]>("cobri");
  const [colega, setColega] = useState("");
  const [dataOriginal, setDataOriginal] = useState(hojeISO());
  const [dataCompensacao, setDataCompensacao] = useState("");

  const saldos = saldosPermutas(dados.permutas);
  const lista = [...dados.permutas].sort((a, b) => b.dataOriginal.localeCompare(a.dataOriginal));

  function salvar(e: FormEvent) {
    e.preventDefault();
    if (!colega.trim()) { toast.error("Informe o nome ou a matrícula do colega."); return; }
    if (!dataValida(dataOriginal)) { toast.error("Informe a data original do serviço."); return; }
    const nova: Permuta = {
      id: novoId(),
      tipo,
      direcao,
      colega: colega.trim(),
      dataOriginal,
      dataCompensacao: dataValida(dataCompensacao) ? dataCompensacao : "",
      status: "pendente",
    };
    atualizar((d) => ({ ...d, permutas: [...d.permutas, nova] }));
    setColega("");
    setDataCompensacao("");
    toast.success("Permuta registrada.");
  }

  function mudarStatus(id: string, status: Permuta["status"]) {
    atualizar((d) => ({
      ...d,
      permutas: d.permutas.map((p) => (p.id === id ? { ...p, status } : p)),
    }));
  }

  function excluir(p: Permuta) {
    atualizar((d) => ({ ...d, permutas: d.permutas.filter((x) => x.id !== p.id) }));
    toast("Permuta excluída.", {
      action: {
        label: "Desfazer",
        onClick: () => atualizar((d) => ({ ...d, permutas: [...d.permutas, p] })),
      },
    });
  }

  return (
    <div className="space-y-4">
      <Titulo titulo="Permutas" descricao="Trocas de serviço com colegas e o saldo de cada um." />

      <PermutasNuvem
        key={`${busca.para ?? ""}-${busca.dia ?? ""}`}
        {...(busca.para ? { para: busca.para } : {})}
        {...(busca.dia ? { dia: busca.dia } : {})}
      />

      <h2 className="pt-2 text-xl font-bold uppercase">Controle manual</h2>
      <p className="-mt-3 text-sm text-muted-foreground">
        Anotações suas, para trocas combinadas fora do aplicativo. Ficam só neste aparelho.
      </p>

      <Cartao>
        <h2 className="text-xl font-bold uppercase">Resumo por colega</h2>
        {saldos.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Nenhuma permuta pendente.</p>
        ) : (
          <ul className="mt-2 divide-y">
            {saldos.map((s) => (
              <li key={s.colega} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
                <p className="truncate font-semibold">{s.colega}</p>
                {s.saldo > 0 ? (
                  <Selo tom="folga">Te deve {plural(s.saldo)}</Selo>
                ) : s.saldo < 0 ? (
                  <Selo tom="ordinario">Você deve {plural(-s.saldo)}</Selo>
                ) : (
                  <Selo tom="neutro">Empatados</Selo>
                )}
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <Cartao>
        <form onSubmit={salvar} className="space-y-4">
          <h2 className="text-xl font-bold uppercase">Nova permuta</h2>
          <Campo rotulo="Tipo de permuta">
            <Segmentado
              rotulo="Tipo de permuta"
              valor={tipo}
              aoMudar={setTipo}
              opcoes={[
                { valor: "ordinario", rotulo: "Ordinário" },
                { valor: "extra", rotulo: "Extra Obrigatório" },
              ]}
            />
          </Campo>
          <Campo rotulo="Direção">
            <Segmentado
              rotulo="Direção"
              valor={direcao}
              aoMudar={setDirecao}
              opcoes={[
                { valor: "cobri", rotulo: "Eu cobri um colega (Saldo +1)" },
                { valor: "cobriram", rotulo: "Colega me cobriu (Saldo -1)" },
              ]}
            />
          </Campo>
          <Campo rotulo="Nome / Matrícula do colega" htmlFor="permuta-colega">
            <Input
              id="permuta-colega"
              value={colega}
              onChange={(e) => setColega(e.target.value)}
              className="h-11 text-base"
            />
          </Campo>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo rotulo="Data original" htmlFor="permuta-original">
              <Input
                id="permuta-original"
                type="date"
                value={dataOriginal}
                onChange={(e) => setDataOriginal(e.target.value)}
                className="h-11 text-base"
              />
            </Campo>
            <Campo rotulo="Data de compensação (opcional)" htmlFor="permuta-compensacao">
              <Input
                id="permuta-compensacao"
                type="date"
                value={dataCompensacao}
                onChange={(e) => setDataCompensacao(e.target.value)}
                className="h-11 text-base"
              />
            </Campo>
          </div>
          <Button type="submit" className="h-12 w-full text-base font-semibold">
            Registrar permuta
          </Button>
        </form>
      </Cartao>

      <Cartao>
        <h2 className="text-xl font-bold uppercase">Histórico</h2>
        {lista.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Nenhuma permuta registrada.</p>
        ) : (
          <ul className="mt-2 divide-y">
            {lista.map((p) => (
              <li key={p.id} className="space-y-2 py-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{p.colega}</p>
                    <p className="text-sm text-muted-foreground">
                      {p.direcao === "cobri" ? "Eu cobri (+1)" : "Me cobriu (-1)"} ·{" "}
                      {p.tipo === "ordinario" ? "Ordinário" : "Extra Obrigatório"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Serviço em {formatarData(p.dataOriginal)}
                      {p.dataCompensacao ? ` · compensa em ${formatarData(p.dataCompensacao)}` : ""}
                    </p>
                  </div>
                  <Selo tom={p.status === "pendente" ? "majorado" : "folga"}>
                    {p.status === "pendente" ? "Pendente" : "Quitada"}
                  </Selo>
                </div>
                <div className="flex gap-2">
                  {p.status === "pendente" ? (
                    <Button size="sm" onClick={() => mudarStatus(p.id, "quitada")}>
                      <Check className="size-4" /> Dar baixa
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => mudarStatus(p.id, "pendente")}>
                      <RotateCcw className="size-4" /> Reabrir
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive"
                    onClick={() => excluir(p)}
                    aria-label={`Excluir permuta com ${p.colega}`}
                  >
                    <Trash2 className="size-4" /> Excluir
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </div>
  );
}
