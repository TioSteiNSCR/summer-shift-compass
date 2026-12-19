import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, CircleCheck, ClipboardCheck, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Barra, Campo, Cartao, Selo, Titulo } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useDados } from "@/hooks/use-app";
import { novoId } from "@/lib/armazenamento";
import {
  AVISO_CHECKLIST,
  CATEGORIAS,
  RASCUNHO_VAZIO,
  horaAgora,
  resumoChecklist,
  type ChecklistFeito,
  type ItemChecklist,
  type RascunhoChecklist,
} from "@/lib/checklist";
import { LOCAIS_SUGERIDOS, formatarData, hojeISO, type Perfil } from "@/lib/regras";
import { cabecalho } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/checklist")({
  head: () =>
    cabecalho(
      "Checklist de Materiais",
      "Conferência dos materiais do posto de guarda-vidas, com relatório para print. Não substitui o checklist oficial do Bravo Verão.",
    ),
  component: ChecklistTela,
});

const dois = (n: number) => String(n).padStart(2, "0");

function Aviso({ className }: { className?: string }) {
  return (
    <div
      role="note"
      className={cn(
        "grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-xl border-2 border-ordinario bg-ordinario/10 p-4",
        className,
      )}
    >
      <TriangleAlert className="mt-0.5 size-6 shrink-0 text-ordinario" aria-hidden />
      <div className="min-w-0">
        <p className="font-display text-lg font-bold uppercase leading-tight text-ordinario">
          Atenção: não substitui o Bravo Verão
        </p>
        <p className="mt-1 text-sm font-medium text-foreground">{AVISO_CHECKLIST}</p>
      </div>
    </div>
  );
}

function ChecklistTela() {
  const { dados, atualizar } = useDados();
  const [abertoId, setAbertoId] = useState<string | null>(null);
  const aberto = dados.checklists.find((c) => c.id === abertoId);
  const rascunho = dados.checklistAtual ?? RASCUNHO_VAZIO;
  const resumo = resumoChecklist(rascunho.conferidos);

  function mudar(fn: (r: RascunhoChecklist) => RascunhoChecklist) {
    atualizar((d) => ({ ...d, checklistAtual: fn(d.checklistAtual ?? RASCUNHO_VAZIO) }));
  }

  function definir(itens: ItemChecklist[], valor: (item: ItemChecklist) => number | null) {
    mudar((r) => {
      const conferidos = { ...r.conferidos };
      for (const item of itens) {
        const v = valor(item);
        if (v === null) delete conferidos[item.id];
        else conferidos[item.id] = Math.max(0, Math.min(item.quantidade, v));
      }
      return { ...r, conferidos };
    });
  }

  function finalizar() {
    if (!rascunho.posto.trim()) {
      toast.error("Informe o posto.");
      return;
    }
    if (resumo.pendentes > 0) {
      toast.error(
        resumo.pendentes === 1
          ? "Falta conferir 1 item."
          : `Faltam conferir ${resumo.pendentes} itens.`,
      );
      return;
    }
    const feito: ChecklistFeito = {
      id: novoId(),
      data: hojeISO(),
      hora: horaAgora(),
      posto: rascunho.posto.trim(),
      observacao: rascunho.observacao.trim(),
      conferidos: rascunho.conferidos,
    };
    atualizar((d) => ({
      ...d,
      checklists: [feito, ...d.checklists].slice(0, 30),
      checklistAtual: null,
    }));
    setAbertoId(feito.id);
    window.scrollTo({ top: 0 });
  }

  if (aberto) {
    return <Relatorio feito={aberto} perfil={dados.perfil} aoVoltar={() => setAbertoId(null)} />;
  }

  return (
    <div className="space-y-4">
      <Titulo
        titulo="Checklist de Materiais"
        descricao="Confira os materiais do posto e gere um relatório para tirar print."
      />

      <Aviso />

      <Cartao className="space-y-3">
        <Campo rotulo="Posto" htmlFor="c-posto">
          <Input
            id="c-posto"
            list="c-postos"
            value={rascunho.posto}
            onChange={(e) => mudar((r) => ({ ...r, posto: e.target.value }))}
            placeholder="Ex.: Tambaú"
            className="h-11 text-base"
          />
          <datalist id="c-postos">
            {LOCAIS_SUGERIDOS.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </Campo>
        <div>
          <p className="mb-1.5 text-sm font-medium" data-testid="progresso-checklist">
            {resumo.total - resumo.pendentes} de {resumo.total} itens conferidos
          </p>
          <Barra
            rotulo="Itens conferidos"
            valor={resumo.total - resumo.pendentes}
            maximo={resumo.total}
            tom="folga"
          />
        </div>
      </Cartao>

      {resumo.categorias.map(({ categoria, pendentes, faltas }) => (
        <Cartao key={categoria.id}>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <h2 className="truncate text-xl font-bold uppercase">{categoria.nome}</h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => definir(categoria.itens, (i) => i.quantidade)}
              aria-label={`Marcar tudo de ${categoria.nome} como completo`}
            >
              <Check className="size-4" /> Tudo OK
            </Button>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {pendentes > 0
              ? `${pendentes} para conferir`
              : faltas.length > 0
                ? `${faltas.length} com falta`
                : "Categoria completa"}
            {" · toque no item se estiver completo, ou digite quantos encontrou."}
          </p>
          <ul className="mt-2 divide-y">
            {categoria.itens.map((item) => {
              const encontrado = rascunho.conferidos[item.id];
              const completo = encontrado !== undefined && encontrado >= item.quantidade;
              const falta = encontrado !== undefined && !completo;
              return (
                <li
                  key={item.id}
                  data-testid={`item-${item.id}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-1.5"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={completo}
                    onClick={() => definir([item], (i) => (completo ? null : i.quantidade))}
                    className="grid min-h-11 min-w-0 grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-2.5 rounded-lg px-1 text-left"
                  >
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-md border-2",
                        completo
                          ? "border-folga bg-folga text-folga-foreground"
                          : falta
                            ? "border-ordinario bg-ordinario/10"
                            : "border-input bg-card",
                      )}
                      aria-hidden
                    >
                      {completo ? <Check className="size-4" /> : null}
                    </span>
                    <span className="w-7 shrink-0 text-center font-display text-lg font-bold tabular-nums text-muted-foreground">
                      {dois(item.quantidade)}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium leading-tight">{item.nome}</span>
                      {falta ? (
                        <span className="block text-xs font-semibold text-ordinario">
                          Falta {item.quantidade - encontrado}
                        </span>
                      ) : null}
                    </span>
                  </button>
                  <Input
                    inputMode="numeric"
                    aria-label={`Quantidade encontrada: ${item.nome}`}
                    value={encontrado === undefined ? "" : String(encontrado)}
                    onChange={(e) => {
                      const texto = e.target.value.replace(/\D/g, "");
                      definir([item], () => (texto === "" ? null : Number(texto)));
                    }}
                    placeholder="—"
                    className={cn(
                      "h-10 w-14 shrink-0 px-1 text-center text-base tabular-nums",
                      falta && "border-ordinario text-ordinario",
                    )}
                  />
                </li>
              );
            })}
          </ul>
        </Cartao>
      ))}

      <Cartao className="space-y-3">
        <Campo rotulo="Observações (opcional)" htmlFor="c-obs">
          <Textarea
            id="c-obs"
            value={rascunho.observacao}
            onChange={(e) => mudar((r) => ({ ...r, observacao: e.target.value }))}
            placeholder="Ex.: cilindro com pouca carga"
            className="text-base"
          />
        </Campo>
        <Button onClick={finalizar} className="h-12 w-full text-base font-semibold">
          <ClipboardCheck className="size-4" /> Finalizar checklist
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => atualizar((d) => ({ ...d, checklistAtual: null }))}
          className="h-11 w-full"
        >
          Limpar e recomeçar
        </Button>
      </Cartao>

      {dados.checklists.length > 0 ? (
        <Cartao>
          <h2 className="text-xl font-bold uppercase">Checklists anteriores</h2>
          <ul className="mt-2 divide-y">
            {dados.checklists.map((c) => {
              const faltas = resumoChecklist(c.conferidos).comFalta;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setAbertoId(c.id);
                      window.scrollTo({ top: 0 });
                    }}
                    className="grid min-h-12 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2 text-left"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{c.posto}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {formatarData(c.data)} às {c.hora}
                      </span>
                    </span>
                    <Selo tom={faltas > 0 ? "ordinario" : "folga"}>
                      {faltas > 0 ? `${faltas} com falta` : "Completo"}
                    </Selo>
                  </button>
                </li>
              );
            })}
          </ul>
        </Cartao>
      ) : null}
    </div>
  );
}

function Relatorio({
  feito,
  perfil,
  aoVoltar,
}: {
  feito: ChecklistFeito;
  perfil: Perfil;
  aoVoltar: () => void;
}) {
  const resumo = resumoChecklist(feito.conferidos);
  const completo = resumo.comFalta === 0 && resumo.pendentes === 0;
  const info = [
    ["Guarda-vidas", perfil.nomeGuerra],
    ["Matrícula", perfil.matricula],
    ["Posto", feito.posto],
    ["Data e hora", `${formatarData(feito.data)} às ${feito.hora}`],
  ] as const;

  return (
    <div className="space-y-4">
      <section
        aria-label="Relatório do checklist"
        className="overflow-hidden rounded-xl border bg-card shadow-(--shadow-card)"
      >
        <div className="bg-primary px-4 py-3 text-primary-foreground">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-majorado">
            CBMPB · Operação Verão
          </p>
          <h1 className="text-2xl font-bold uppercase leading-tight">Relatório de Checklist</h1>
          <p className="text-xs text-primary-foreground/75">Conferência de materiais do posto</p>
        </div>

        <div className="space-y-3 p-4">
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
            {info.map(([rotulo, valor]) => (
              <div key={rotulo} className="min-w-0">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {rotulo}
                </dt>
                <dd className="break-words font-semibold">{valor}</dd>
              </div>
            ))}
          </dl>

          <p
            data-testid="situacao-checklist"
            className={cn(
              "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-lg px-3 py-2 font-display text-xl font-bold uppercase",
              completo ? "bg-folga/12 text-folga" : "bg-ordinario/10 text-ordinario",
            )}
          >
            {completo ? (
              <CircleCheck className="size-6 shrink-0" aria-hidden />
            ) : (
              <TriangleAlert className="size-6 shrink-0" aria-hidden />
            )}
            {completo
              ? `Material completo · ${resumo.completos}/${resumo.total} itens`
              : `${resumo.comFalta + resumo.pendentes} ${
                  resumo.comFalta + resumo.pendentes === 1 ? "item" : "itens"
                } com falta · ${resumo.completos}/${resumo.total} completos`}
          </p>

          <ul className="divide-y">
            {resumo.categorias.map(({ categoria, completos, faltas }) => (
              <li key={categoria.id} className="py-2">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <p className="truncate font-semibold">{categoria.nome}</p>
                  <Selo tom={completos === categoria.itens.length ? "folga" : "ordinario"}>
                    {completos}/{categoria.itens.length} completos
                  </Selo>
                </div>
                {faltas.length > 0 ? (
                  <ul className="mt-1 space-y-0.5 text-sm">
                    {faltas.map(({ item, encontrado, falta }) => (
                      <li key={item.id} className="text-ordinario">
                        <span className="font-semibold">Falta {falta}</span> · {item.nome} (tem{" "}
                        {encontrado} de {item.quantidade})
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>

          {feito.observacao ? (
            <p className="rounded-lg bg-muted px-3 py-2 text-sm">
              <span className="font-semibold">Observações:</span> {feito.observacao}
            </p>
          ) : null}

          <p className="rounded-lg border-2 border-ordinario bg-ordinario/10 px-3 py-2 text-xs font-semibold text-foreground">
            Relatório informal, sem validade oficial. Não substitui o checklist do sistema Bravo
            Verão, que continua obrigatório.
          </p>
        </div>
      </section>

      <p className="text-center text-sm text-muted-foreground">
        Tire um print desta tela para guardar ou enviar.
      </p>
      <Button onClick={aoVoltar} variant="outline" className="h-12 w-full text-base font-semibold">
        Voltar ao checklist
      </Button>
    </div>
  );
}
