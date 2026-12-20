import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeftRight, Check, ChevronLeft, ChevronRight, Star } from "lucide-react";
import { Cartao, Titulo } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { useDados } from "@/hooks/use-app";
import { cabecalho } from "@/lib/seo";
import { cn } from "@/lib/utils";
import {
  HORAS_MELHOR_CENARIO,
  HORAS_PIOR_CENARIO,
  ROTULO_STATUS,
  diaSemana,
  diasDoMes,
  ehMajorado,
  folgaSimulavel,
  formatarBRL,
  formatarData,
  formatarHoras,
  hojeISO,
  mesDe,
  nomeMes,
  simularMes,
  somarMes,
  statusDia,
} from "@/lib/regras";

export const Route = createFileRoute("/simulacao")({
  validateSearch: (s: Record<string, unknown>): { mes?: string } => {
    const mes = s["mes"];
    return typeof mes === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ? { mes } : {};
  },
  head: () =>
    cabecalho(
      "Simulação",
      "Simule extras voluntários nas folgas e veja o pior (16h) e o melhor (20h) cenário do mês.",
    ),
  component: Simulacao,
});

const SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];

function Simulacao() {
  const { dados, atualizar } = useDados();
  const { perfil, config, extras, permutas, simulacao } = dados;
  const busca = Route.useSearch();
  const mes = busca.mes ?? mesDe(hojeISO());
  const dias = diasDoMes(mes);
  const vazios = diaSemana(dias[0] ?? `${mes}-01`);
  const { pior, melhor } = simularMes(mes, dados, simulacao);
  const marcadosNoMes = simulacao.filter((d) => mesDe(d) === mes && folgaSimulavel(d, dados)).length;

  function alternar(dia: string) {
    atualizar((d) => ({
      ...d,
      simulacao: d.simulacao.includes(dia)
        ? d.simulacao.filter((x) => x !== dia)
        : [...d.simulacao, dia].sort(),
    }));
  }

  const cartoes = [
    { titulo: "Valor em extras obrigatórios", pior: pior.obrigatorios, melhor: melhor.obrigatorios, cor: "border-l-extra", id: "obrigatorios" },
    { titulo: "Valor em extras voluntários", pior: pior.voluntarios, melhor: melhor.voluntarios, cor: "border-l-folga", id: "voluntarios" },
    { titulo: "Ambos juntos (Total)", pior: pior.total, melhor: melhor.total, cor: "border-l-majorado", id: "total" },
  ];

  return (
    <div className="space-y-4">
      <Titulo
        titulo="Simulação"
        descricao="Toque nas folgas (verde) para simular extras voluntários."
      />

      <Cartao className="p-3">
        <div className="mb-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <Button asChild variant="outline" size="icon" aria-label="Mês anterior">
            <Link to="/simulacao" search={{ mes: somarMes(mes, -1) }}>
              <ChevronLeft className="size-5" />
            </Link>
          </Button>
          <h2 className="truncate text-center text-2xl font-bold uppercase">{nomeMes(mes)}</h2>
          <Button asChild variant="outline" size="icon" aria-label="Próximo mês">
            <Link to="/simulacao" search={{ mes: somarMes(mes, 1) }}>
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
            const simulavel = folgaSimulavel(dia, dados);
            const marcado = simulavel && simulacao.includes(dia);
            const classe = cn(
              "relative flex aspect-square flex-col items-center justify-center rounded-lg text-sm font-semibold",
              status === "ordinario" && "bg-ordinario text-ordinario-foreground",
              status === "extra" && "bg-extra text-extra-foreground",
              status === "folga" &&
                (marcado || horas > 0
                  ? "bg-folga text-folga-foreground"
                  : "border-2 border-folga bg-folga/15 text-foreground"),
              !status && "border bg-card text-muted-foreground",
              majorado && "ring-2 ring-inset ring-majorado",
            );
            const conteudo = (
              <>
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
                ) : marcado ? (
                  <Check className="size-3.5" aria-hidden />
                ) : null}
              </>
            );
            const rotulo = `${formatarData(dia)}: ${status ? ROTULO_STATUS[status] : "sem escala"}${majorado ? ", dia majorado" : ""}${horas > 0 ? `, extra registrado de ${formatarHoras(horas)}` : ""}`;
            return simulavel ? (
              <button
                key={dia}
                type="button"
                aria-pressed={marcado}
                aria-label={rotulo}
                onClick={() => alternar(dia)}
                className={cn(classe, "transition-transform active:scale-95")}
              >
                {conteudo}
              </button>
            ) : (
              <div key={dia} role="img" aria-label={rotulo} className={classe}>
                {conteudo}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted-foreground" data-testid="folgas-marcadas">
          {marcadosNoMes === 1 ? "1 folga marcada" : `${marcadosNoMes} folgas marcadas`} · vermelho =
          ordinário, azul = extra obrigatório, estrela = dia majorado. Extras já registrados contam
          com as horas reais.
        </p>
      </Cartao>

      {melhor.acimaDoTeto ? (
        <p
          role="alert"
          className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 rounded-xl border-2 border-ordinario bg-ordinario/10 px-3 py-2.5 text-sm font-semibold"
        >
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-ordinario" aria-hidden />
          {pior.acimaDoTeto
            ? `Atenção: mesmo no pior cenário (${formatarHoras(pior.horas)}) a simulação passa do teto de ${formatarHoras(config.tetoMensal)} no mês.`
            : `Atenção: no melhor cenário (${formatarHoras(melhor.horas)}) a simulação passa do teto de ${formatarHoras(config.tetoMensal)} no mês.`}
        </p>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-3">
        {cartoes.map((c) => (
          <Cartao key={c.id} className={cn("border-l-4", c.cor)}>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              {c.titulo}
            </h2>
            <dl className="mt-2 grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">
                  Pior cenário ({HORAS_PIOR_CENARIO}h)
                </dt>
                <dd className="font-display text-2xl font-bold" data-testid={`${c.id}-pior`}>
                  {formatarBRL(c.pior)}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-muted-foreground">
                  Melhor cenário ({HORAS_MELHOR_CENARIO}h)
                </dt>
                <dd className="font-display text-2xl font-bold" data-testid={`${c.id}-melhor`}>
                  {formatarBRL(c.melhor)}
                </dd>
              </div>
            </dl>
            {c.id === "total" ? (
              <p className="mt-2 text-sm text-muted-foreground" data-testid="horas-simuladas">
                {formatarHoras(pior.horas)} a {formatarHoras(melhor.horas)} de{" "}
                {formatarHoras(config.tetoMensal)} no mês
              </p>
            ) : null}
          </Cartao>
        ))}
      </div>

      <Button
        variant="outline"
        disabled={marcadosNoMes === 0}
        onClick={() =>
          atualizar((d) => ({ ...d, simulacao: d.simulacao.filter((x) => mesDe(x) !== mes) }))
        }
        className="h-12 w-full text-base font-semibold"
      >
        Limpar Simulação
      </Button>
    </div>
  );
}
