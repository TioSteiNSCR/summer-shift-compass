import { createFileRoute } from "@tanstack/react-router";
import { Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { Barra, Cartao, Titulo } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { useDados } from "@/hooks/use-app";
import { baixarArquivo } from "@/lib/armazenamento";
import { cabecalho } from "@/lib/seo";
import {
  formatarBRL,
  formatarData,
  formatarHoras,
  nomeMes,
  previsao,
  relatorioCSV,
  resumoWhatsApp,
  totalPrevisto,
} from "@/lib/regras";

export const Route = createFileRoute("/financeiro")({
  head: () =>
    cabecalho(
      "Previsão Financeira",
      "Quanto vai cair na conta em cada data de pagamento, com resumo para WhatsApp e CSV.",
    ),
  component: Financeiro,
});

function Financeiro() {
  const { dados } = useDados();
  const linhas = previsao(dados.extras, dados.config);
  const total = totalPrevisto(dados.extras, dados.config);

  async function copiar() {
    const texto = resumoWhatsApp(dados);
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      const area = document.createElement("textarea");
      area.value = texto;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    toast.success("Resumo copiado. Cole no WhatsApp.");
  }

  function exportar() {
    baixarArquivo(
      `extras-${dados.perfil.matricula}.csv`,
      `\uFEFF${relatorioCSV(dados)}`,
      "text/csv;charset=utf-8",
    );
    toast.success("Relatório exportado.");
  }

  return (
    <div className="space-y-4">
      <Titulo titulo="Previsão Financeira" descricao="Cada mês trabalhado é pago no último dia útil do mês seguinte." />

      <Cartao className="bg-primary text-primary-foreground">
        <p className="text-xs font-semibold uppercase tracking-widest text-majorado">Total previsto</p>
        <p className="font-display text-5xl font-bold" data-testid="total-previsto">
          {formatarBRL(total)}
        </p>
        <p className="mt-1 text-sm text-primary-foreground/75">
          Meta: {formatarBRL(dados.perfil.meta)}
        </p>
        <div className="mt-3">
          <Barra rotulo="Progresso da meta" valor={total} maximo={dados.perfil.meta} tom="majorado" />
        </div>
      </Cartao>

      {linhas.length === 0 ? (
        <Cartao>
          <p className="text-sm text-muted-foreground">
            Registre extras para ver a previsão de pagamento.
          </p>
        </Cartao>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {linhas.map((l) => (
            <Cartao key={l.pagamento} className="border-l-4 border-l-folga">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Cai em {formatarData(l.pagamento)}
              </p>
              <p className="font-display text-3xl font-bold">{formatarBRL(l.valor)}</p>
              <p className="text-sm text-muted-foreground">
                Referente a {nomeMes(l.competencia)} · {l.quantidade}{" "}
                {l.quantidade === 1 ? "serviço" : "serviços"}
              </p>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
                <div className="rounded-lg bg-muted p-2">
                  <dt className="text-xs text-muted-foreground">Total</dt>
                  <dd className="font-semibold">{formatarHoras(l.horas)}</dd>
                </div>
                <div className="rounded-lg bg-muted p-2">
                  <dt className="text-xs text-muted-foreground">Normal</dt>
                  <dd className="font-semibold">{formatarHoras(l.horasNormal)}</dd>
                </div>
                <div className="rounded-lg bg-majorado/20 p-2">
                  <dt className="text-xs text-muted-foreground">Majorado</dt>
                  <dd className="font-semibold">{formatarHoras(l.horasMajorado)}</dd>
                </div>
              </dl>
            </Cartao>
          ))}
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <Button onClick={copiar} className="h-12 text-base font-semibold">
          <Copy className="size-4" /> Copiar Resumo para WhatsApp
        </Button>
        <Button onClick={exportar} variant="outline" className="h-12 text-base font-semibold">
          <Download className="size-4" /> Exportar Relatório em CSV
        </Button>
      </div>
    </div>
  );
}
