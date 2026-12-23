import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeftRight, RefreshCw } from "lucide-react";
import { SemNuvem } from "@/components/app/permutas-nuvem";
import { Cartao, Titulo } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDados } from "@/hooks/use-app";
import { lerVoluntariosDoDia } from "@/lib/nuvem";
import { cabecalho } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { dataValida, formatarData, hojeISO, situacaoNoDia, type Situacao } from "@/lib/regras";

export const Route = createFileRoute("/escalados")({
  validateSearch: (s: Record<string, unknown>): { dia?: string } => {
    const dia = s["dia"];
    return typeof dia === "string" && dataValida(dia) ? { dia } : {};
  },
  head: () =>
    cabecalho(
      "Escalados do Dia",
      "Quem está de serviço ordinário, extra obrigatório, extra voluntário ou de folga em cada data.",
    ),
  component: Escalados,
});

const GRUPOS: { situacao: Situacao; titulo: string; cor: string }[] = [
  { situacao: "ordinario", titulo: "Serviço Ordinário", cor: "border-l-ordinario" },
  { situacao: "extra", titulo: "Extra Obrigatório", cor: "border-l-extra" },
  { situacao: "voluntario", titulo: "Extra Voluntário", cor: "border-l-majorado" },
  { situacao: "folga", titulo: "De Folga", cor: "border-l-folga" },
  { situacao: "sem-escala", titulo: "Escala ainda não iniciada", cor: "border-l-border" },
];

function Escalados() {
  const { dados, nuvem } = useDados();
  const navegar = Route.useNavigate();
  const dia = Route.useSearch().dia ?? hojeISO();
  const eu = dados.perfil.matricula;

  const voluntarios = useQuery({
    queryKey: ["voluntarios-do-dia", dia],
    queryFn: () => lerVoluntariosDoDia(dia),
    enabled: nuvem.conectado,
  });

  if (!nuvem.conectado) {
    return (
      <div className="space-y-4">
        <Titulo titulo="Escalados do Dia" descricao="Todos os militares cadastrados, por situação." />
        <SemNuvem titulo="Escalados do Dia" />
      </div>
    );
  }

  const fizeram = new Set(voluntarios.data ?? []);
  const porSituacao = (s: Situacao) =>
    nuvem.militares.filter(
      (m) => situacaoNoDia(dia, m, nuvem.permutas, fizeram.has(m.matricula)) === s,
    );

  return (
    <div className="space-y-4">
      <Titulo titulo="Escalados do Dia" descricao="Todos os militares cadastrados, por situação." />

      <Cartao className="p-3">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <div className="space-y-1.5">
            <label htmlFor="escalados-dia" className="text-sm font-medium">
              Data
            </label>
            <Input
              id="escalados-dia"
              type="date"
              value={dia}
              onChange={(e) => {
                const novo = e.target.value;
                if (dataValida(novo)) void navegar({ to: ".", search: { dia: novo }, replace: true });
              }}
              className="h-11 text-base"
            />
          </div>
          <Button
            variant="outline"
            className="h-11"
            disabled={nuvem.atualizando || voluntarios.isFetching}
            onClick={() => {
              void nuvem.recarregar();
              void voluntarios.refetch();
            }}
          >
            <RefreshCw className="size-4" /> Atualizar
          </Button>
        </div>
        {voluntarios.isError ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            Não foi possível ler os extras voluntários deste dia.
          </p>
        ) : null}
      </Cartao>

      {GRUPOS.map(({ situacao, titulo, cor }) => {
        const lista = porSituacao(situacao);
        if (situacao === "sem-escala" && lista.length === 0) return null;
        return (
          <Cartao key={situacao} className={cn("border-l-4", cor)}>
            <h2 className="text-xl font-bold uppercase">
              {titulo} <span className="text-muted-foreground">({lista.length})</span>
            </h2>
            {lista.length === 0 ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Ninguém em {formatarData(dia)}.
              </p>
            ) : (
              <ul className="mt-1 divide-y">
                {lista.map((m) => (
                  <li
                    key={m.matricula}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {m.nomeGuerra}
                        {m.matricula === eu ? " (você)" : ""}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">
                        Mat. {m.matricula} · Ala {m.ala}
                      </p>
                    </div>
                    {situacao === "folga" && m.matricula !== eu ? (
                      <Button asChild size="sm" variant="outline">
                        <Link to="/permutas" search={{ para: m.matricula, dia }}>
                          <ArrowLeftRight className="size-4" /> Solicitar Permuta
                        </Link>
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Cartao>
        );
      })}
    </div>
  );
}
