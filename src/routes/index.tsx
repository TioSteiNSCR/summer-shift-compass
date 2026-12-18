import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, Star } from "lucide-react";
import { Barra, Cartao, Selo, Titulo } from "@/components/app/ui";
import { useDados } from "@/hooks/use-app";
import { cabecalho } from "@/lib/seo";
import {
  ROTULO_STATUS,
  diasDoMes,
  ehMajorado,
  formatarBRL,
  formatarData,
  formatarHoras,
  hojeISO,
  horasNoMes,
  mesDe,
  nomeMes,
  previsao,
  statusDia,
  totalPrevisto,
} from "@/lib/regras";

export const Route = createFileRoute("/")({
  head: () =>
    cabecalho(
      "Início",
      "Resumo do mês: horas extras, teto de 288h, valores a receber e meta financeira.",
    ),
  component: Inicio,
});

function Inicio() {
  const { dados } = useDados();
  const { perfil, config, extras, permutas } = dados;
  const hoje = hojeISO();
  const mes = mesDe(hoje);
  const horas = horasNoMes(extras, mes);
  const pct = (horas / config.tetoMensal) * 100;
  const doMes = extras.filter((e) => mesDe(e.data) === mes);
  const ordinarios = diasDoMes(mes).filter(
    (d) => statusDia(d, perfil.inicioOrdinario, config.ciclo) === "ordinario",
  ).length;
  const pendentes = permutas.filter((p) => p.status === "pendente").length;
  const linhas = previsao(extras, config);
  const total = totalPrevisto(extras, config);
  const falta = Math.max(0, perfil.meta - total);
  const statusHoje = statusDia(hoje, perfil.inicioOrdinario, config.ciclo);

  const contadores = [
    { rotulo: "Ordinários", valor: ordinarios, cor: "border-ordinario" },
    {
      rotulo: "Extras obrigatórios",
      valor: doMes.filter((e) => e.tipo === "obrigatorio").length,
      cor: "border-extra",
    },
    {
      rotulo: "Extras voluntários",
      valor: doMes.filter((e) => e.tipo === "voluntario").length,
      cor: "border-folga",
    },
    { rotulo: "Permutas pendentes", valor: pendentes, cor: "border-majorado" },
  ];

  return (
    <div className="space-y-4">
      <Titulo
        titulo={`Olá, ${perfil.nomeGuerra}`}
        descricao={`Ala ${perfil.ala} · Matrícula ${perfil.matricula} · ${nomeMes(mes)}`}
      />

      <Cartao className="bg-primary text-primary-foreground">
        <p className="text-xs font-semibold uppercase tracking-widest text-majorado">
          Hoje · {formatarData(hoje)}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <p className="font-display text-2xl font-bold uppercase">
            {statusHoje ? ROTULO_STATUS[statusHoje] : "Escala ainda não iniciada"}
          </p>
          {ehMajorado(hoje, config.feriados) ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-majorado px-2 py-0.5 text-xs font-semibold text-majorado-foreground">
              <Star className="size-3 fill-current" aria-hidden /> Dia majorado
            </span>
          ) : null}
        </div>
        <Link
          to="/calendario"
          className="mt-2 inline-block text-sm text-primary-foreground/80 underline underline-offset-4"
        >
          Ver escala do mês
        </Link>
      </Cartao>

      <div className="grid gap-4 lg:grid-cols-2">
        <Cartao>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Horas extras no mês
          </h2>
          <p className="mt-1 font-display text-4xl font-bold" data-testid="horas-mes">
            {formatarHoras(horas)}{" "}
            <span className="text-xl text-muted-foreground">
              / {formatarHoras(config.tetoMensal)}
            </span>
          </p>
          <div className="mt-3">
            <Barra
              rotulo="Horas extras usadas do teto mensal"
              valor={horas}
              maximo={config.tetoMensal}
              tom={pct >= 100 ? "destructive" : pct >= 85 ? "majorado" : "primary"}
            />
          </div>
          {pct >= 85 ? (
            <p
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-lg bg-majorado/20 px-3 py-2 text-sm font-medium text-foreground"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-ordinario" aria-hidden />
              {pct >= 100
                ? "Teto mensal atingido. Horas acima do limite podem não ser pagas."
                : `Atenção: faltam só ${formatarHoras(config.tetoMensal - horas)} para o teto mensal.`}
            </p>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Restam {formatarHoras(config.tetoMensal - horas)} até o teto.
            </p>
          )}
        </Cartao>

        <Cartao>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Meta financeira
          </h2>
          <p className="mt-1 font-display text-4xl font-bold">
            {formatarBRL(total)}{" "}
            <span className="text-xl text-muted-foreground">/ {formatarBRL(perfil.meta)}</span>
          </p>
          <div className="mt-3">
            <Barra rotulo="Progresso da meta financeira" valor={total} maximo={perfil.meta} tom="folga" />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            {falta > 0 ? `Faltam ${formatarBRL(falta)} para a meta.` : "Meta atingida. Parabéns!"}
          </p>
        </Cartao>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {contadores.map((c) => (
          <div key={c.rotulo} className={`rounded-xl border border-l-4 bg-card p-3 ${c.cor}`}>
            <p className="font-display text-3xl font-bold leading-none">{c.valor}</p>
            <p className="mt-1 text-xs font-medium text-muted-foreground">{c.rotulo}</p>
          </div>
        ))}
      </div>

      <Cartao>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Valor a receber por mês de crédito
        </h2>
        {linhas.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Nenhum extra registrado ainda.{" "}
            <Link to="/extras" className="font-medium text-extra underline underline-offset-4">
              Registrar o primeiro
            </Link>
          </p>
        ) : (
          <ul className="mt-2 divide-y">
            {linhas.map((l) => (
              <li
                key={l.pagamento}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{nomeMes(mesDe(l.pagamento))}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    Cai em {formatarData(l.pagamento)} · {formatarHoras(l.horas)}
                  </p>
                </div>
                <Selo tom="folga">{formatarBRL(l.valor)}</Selo>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </div>
  );
}
