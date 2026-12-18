import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeftRight, ChevronLeft, ChevronRight, Star } from "lucide-react";
import { toast } from "sonner";
import { CamposExtra, type ValoresExtra } from "@/components/app/campos-extra";
import { Campo, Cartao, Segmentado, Selo, Titulo } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useDados } from "@/hooks/use-app";
import { novoId } from "@/lib/armazenamento";
import { cabecalho } from "@/lib/seo";
import { cn } from "@/lib/utils";
import {
  ROTULO_STATUS,
  classificacaoDoDia,
  dataPagamento,
  diaSemana,
  diasDoMes,
  ehMajorado,
  formatarBRL,
  formatarData,
  formatarHoras,
  hojeISO,
  horasNoMes,
  mesDe,
  nomeMes,
  numeroDe,
  somarMes,
  statusDia,
  valorExtra,
  type StatusDia,
} from "@/lib/regras";

export const Route = createFileRoute("/calendario")({
  validateSearch: (s: Record<string, unknown>): { mes?: string } => {
    const mes = s["mes"];
    return typeof mes === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ? { mes } : {};
  },
  head: () =>
    cabecalho(
      "Calendário & Escala",
      "Escala mensal com ordinários, folgas, extras obrigatórios e dias majorados.",
    ),
  component: Calendario,
});

const CORES: Record<StatusDia, string> = {
  ordinario: "bg-ordinario text-ordinario-foreground",
  folga: "bg-folga text-folga-foreground",
  extra: "bg-extra text-extra-foreground",
};

const SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];
const NOME_DIA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

function Calendario() {
  const { dados } = useDados();
  const { perfil, config, extras, permutas } = dados;
  const busca = Route.useSearch();
  const mes = busca.mes ?? mesDe(hojeISO());
  const [aberto, setAberto] = useState<string | null>(null);
  const dias = diasDoMes(mes);
  const vazios = diaSemana(dias[0] ?? `${mes}-01`);
  const hoje = hojeISO();

  return (
    <div className="space-y-4">
      <Titulo titulo="Calendário & Escala" descricao="Toque em um dia para registrar extra ou permuta." />

      <Cartao className="p-3">
        <div className="mb-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <Button asChild variant="outline" size="icon" aria-label="Mês anterior">
            <Link to="/calendario" search={{ mes: somarMes(mes, -1) }}>
              <ChevronLeft className="size-5" />
            </Link>
          </Button>
          <h2 className="truncate text-center text-2xl font-bold uppercase">{nomeMes(mes)}</h2>
          <Button asChild variant="outline" size="icon" aria-label="Próximo mês">
            <Link to="/calendario" search={{ mes: somarMes(mes, 1) }}>
              <ChevronRight className="size-5" />
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted-foreground">
          {SEMANA.map((d, i) => (
            <div key={i} className="py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: vazios }, (_, i) => (
            <div key={`v${i}`} />
          ))}
          {dias.map((dia) => {
            const status = statusDia(dia, perfil.inicioOrdinario, config.ciclo);
            const majorado = ehMajorado(dia, config.feriados);
            const horas = extras.filter((e) => e.data === dia).reduce((s, e) => s + e.horas, 0);
            const temPermuta = permutas.some((p) => p.dataOriginal === dia);
            return (
              <button
                key={dia}
                type="button"
                onClick={() => setAberto(dia)}
                aria-label={`${formatarData(dia)}: ${status ? ROTULO_STATUS[status] : "sem escala"}${majorado ? ", dia majorado" : ""}${horas > 0 ? `, extra de ${formatarHoras(horas)}` : ""}`}
                className={cn(
                  "relative flex aspect-square flex-col items-center justify-center rounded-lg text-sm font-semibold transition-transform active:scale-95",
                  status ? CORES[status] : "border bg-card text-muted-foreground",
                  majorado && "ring-2 ring-inset ring-majorado",
                  dia === hoje && "outline-2 outline-offset-1 outline-primary",
                )}
              >
                {majorado ? (
                  <span className="absolute right-0.5 top-0.5 rounded-full bg-primary p-0.5">
                    <Star className="size-2.5 fill-majorado text-majorado" aria-hidden />
                  </span>
                ) : null}
                {temPermuta ? (
                  <span className="absolute left-0.5 top-0.5 rounded-full bg-card p-0.5">
                    <ArrowLeftRight className="size-2.5 text-primary" aria-hidden />
                  </span>
                ) : null}
                <span>{Number(dia.slice(8))}</span>
                {horas > 0 ? (
                  <span className="rounded-full bg-card px-1 text-[10px] font-bold leading-tight text-primary">
                    {formatarHoras(horas)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </Cartao>

      <Cartao>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Legenda
        </h2>
        <ul className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <li className="flex items-center gap-2">
            <span className="size-4 shrink-0 rounded bg-ordinario" /> Serviço Ordinário (sem extra)
          </li>
          <li className="flex items-center gap-2">
            <span className="size-4 shrink-0 rounded bg-folga" /> Folga (possível extra voluntário)
          </li>
          <li className="flex items-center gap-2">
            <span className="size-4 shrink-0 rounded bg-extra" /> Extra Obrigatório (remunerado)
          </li>
          <li className="flex items-center gap-2">
            <span className="flex size-4 shrink-0 items-center justify-center rounded bg-primary">
              <Star className="size-3 fill-majorado text-majorado" aria-hidden />
            </span>
            Dia Majorado ({formatarBRL(config.valorMajorado)}/h)
          </li>
        </ul>
      </Cartao>

      {aberto ? <DiaDialog key={aberto} dia={aberto} aoFechar={() => setAberto(null)} /> : null}
    </div>
  );
}

function DiaDialog({ dia, aoFechar }: { dia: string; aoFechar: () => void }) {
  const { dados, atualizar } = useDados();
  const { perfil, config } = dados;
  const status = statusDia(dia, perfil.inicioOrdinario, config.ciclo);
  const majorado = ehMajorado(dia, config.feriados);
  const existente = dados.extras.find((e) => e.data === dia);
  const permutasDoDia = dados.permutas.filter((p) => p.dataOriginal === dia);

  const [valores, setValores] = useState<ValoresExtra>({
    horas: existente ? String(existente.horas).replace(".", ",") : "",
    classificacao: existente?.classificacao ?? classificacaoDoDia(dia, config.feriados),
    tipo: existente?.tipo ?? (status === "extra" ? "obrigatorio" : "voluntario"),
    local: existente?.local ?? "",
  });
  const [houvePermuta, setHouvePermuta] = useState(false);
  const [direcao, setDirecao] = useState<"cobri" | "cobriram">("cobri");
  const [colega, setColega] = useState("");

  const horas = valores.horas.trim() === "" ? 0 : numeroDe(valores.horas);
  const horasValidas = Number.isFinite(horas) && horas > 0;

  function salvar() {
    if (valores.horas.trim() !== "" && !horasValidas) {
      toast.error("Informe uma quantidade de horas válida.");
      return;
    }
    if (houvePermuta && !colega.trim()) {
      toast.error("Informe o nome ou a matrícula do colega da permuta.");
      return;
    }
    if (!horasValidas && !houvePermuta) {
      toast.error("Marque as horas do extra ou registre uma permuta.");
      return;
    }
    if (horasValidas) {
      const noMes = horasNoMes(dados.extras, mesDe(dia), existente?.id) + horas;
      if (noMes > config.tetoMensal) {
        toast.warning(
          `Com este extra o mês fica com ${formatarHoras(noMes)}, acima do teto de ${formatarHoras(config.tetoMensal)}.`,
        );
      }
    }
    atualizar((d) => ({
      ...d,
      extras: horasValidas
        ? existente
          ? d.extras.map((e) =>
              e.id === existente.id
                ? { ...e, horas, classificacao: valores.classificacao, tipo: valores.tipo, local: valores.local.trim() }
                : e,
            )
          : [
              ...d.extras,
              {
                id: novoId(),
                data: dia,
                horas,
                classificacao: valores.classificacao,
                tipo: valores.tipo,
                local: valores.local.trim(),
              },
            ]
        : d.extras,
      permutas: houvePermuta
        ? [
            ...d.permutas,
            {
              id: novoId(),
              tipo: status === "ordinario" ? "ordinario" : "extra",
              direcao,
              colega: colega.trim(),
              dataOriginal: dia,
              dataCompensacao: "",
              status: "pendente",
            },
          ]
        : d.permutas,
    }));
    toast.success("Dia atualizado.");
    aoFechar();
  }

  function removerExtra() {
    if (!existente) return;
    atualizar((d) => ({ ...d, extras: d.extras.filter((e) => e.id !== existente.id) }));
    toast.success("Extra removido.");
    aoFechar();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && aoFechar()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl uppercase">
            {NOME_DIA[diaSemana(dia)]}, {formatarData(dia)}
          </DialogTitle>
          <DialogDescription asChild>
            <div className="flex flex-wrap gap-1.5">
              {status ? <Selo tom={status}>{ROTULO_STATUS[status]}</Selo> : <Selo tom="neutro">Sem escala</Selo>}
              {majorado ? (
                <Selo tom="majorado">
                  <Star className="size-3 fill-current" aria-hidden /> Majorado
                </Selo>
              ) : null}
            </div>
          </DialogDescription>
        </DialogHeader>

        <CamposExtra id="dia" valores={valores} aoMudar={setValores} config={config} />

        {horasValidas ? (
          <p className="rounded-lg bg-muted px-3 py-2 text-sm">
            Valor:{" "}
            <strong>{formatarBRL(valorExtra({ horas, classificacao: valores.classificacao }, config))}</strong>{" "}
            · pagamento em <strong>{formatarData(dataPagamento(dia))}</strong>
          </p>
        ) : null}

        <div className="space-y-3 rounded-lg border p-3">
          <label className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm font-medium">
            Houve permuta neste dia
            <Switch checked={houvePermuta} onCheckedChange={setHouvePermuta} />
          </label>
          {permutasDoDia.length > 0 ? (
            <ul className="space-y-1 text-xs text-muted-foreground">
              {permutasDoDia.map((p) => (
                <li key={p.id}>
                  Já registrada: {p.direcao === "cobri" ? "cobri" : "fui coberto por"} {p.colega} (
                  {p.status})
                </li>
              ))}
            </ul>
          ) : null}
          {houvePermuta ? (
            <>
              <Segmentado
                rotulo="Direção da permuta"
                valor={direcao}
                aoMudar={setDirecao}
                opcoes={[
                  { valor: "cobri", rotulo: "Eu cobri (+1)" },
                  { valor: "cobriram", rotulo: "Me cobriram (-1)" },
                ]}
              />
              <Campo rotulo="Colega (nome ou matrícula)" htmlFor="dia-colega">
                <Input
                  id="dia-colega"
                  value={colega}
                  onChange={(e) => setColega(e.target.value)}
                  className="h-11 text-base"
                />
              </Campo>
            </>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <Button onClick={salvar} className="h-12 text-base font-semibold">
            Salvar
          </Button>
          {existente ? (
            <Button variant="outline" onClick={removerExtra} className="h-11 text-destructive">
              Remover extra deste dia
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
