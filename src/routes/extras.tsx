import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CamposExtra, type ValoresExtra } from "@/components/app/campos-extra";
import { Campo, Cartao, Selo, Titulo } from "@/components/app/ui";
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
import { novoId } from "@/lib/armazenamento";
import { cabecalho } from "@/lib/seo";
import {
  classificacaoDoDia,
  dataPagamento,
  dataValida,
  formatarBRL,
  formatarData,
  formatarHoras,
  hojeISO,
  horasNoMes,
  mesDe,
  nomeMes,
  numeroDe,
  statusDia,
  valorExtra,
  type Dados,
  type Extra,
} from "@/lib/regras";

interface Filtros {
  comp?: string;
  rec?: string;
}

const MES = /^\d{4}-(0[1-9]|1[0-2])$/;

export const Route = createFileRoute("/extras")({
  validateSearch: (s: Record<string, unknown>): Filtros => {
    const r: Filtros = {};
    const comp = s["comp"];
    const rec = s["rec"];
    if (typeof comp === "string" && MES.test(comp)) r.comp = comp;
    if (typeof rec === "string" && MES.test(rec)) r.rec = rec;
    return r;
  },
  head: () =>
    cabecalho(
      "Registrar Extra",
      "Cadastre, edite e filtre serviços extras com cálculo automático do valor e do pagamento.",
    ),
  component: Extras,
});

function sugestao(data: string, dados: Dados): Pick<ValoresExtra, "classificacao" | "tipo"> {
  return {
    classificacao: classificacaoDoDia(data, dados.config.feriados),
    tipo:
      statusDia(data, dados.perfil.inicioOrdinario, dados.config.ciclo) === "extra"
        ? "obrigatorio"
        : "voluntario",
  };
}

function Extras() {
  const { dados, atualizar } = useDados();
  const { config, extras } = dados;
  const filtros = Route.useSearch();
  const navegar = Route.useNavigate();

  const [editando, setEditando] = useState<string | null>(null);
  const [data, setData] = useState(hojeISO());
  const [valores, setValores] = useState<ValoresExtra>(() => ({
    horas: "",
    local: "",
    ...sugestao(hojeISO(), dados),
  }));

  const horas = numeroDe(valores.horas);
  const horasValidas = valores.horas.trim() !== "" && Number.isFinite(horas) && horas > 0;

  function mudarData(nova: string) {
    setData(nova);
    if (dataValida(nova)) setValores((v) => ({ ...v, ...sugestao(nova, dados) }));
  }

  function limpar() {
    setEditando(null);
    setData(hojeISO());
    setValores({ horas: "", local: "", ...sugestao(hojeISO(), dados) });
  }

  function salvar(e: FormEvent) {
    e.preventDefault();
    if (!dataValida(data)) { toast.error("Informe a data do serviço."); return; }
    if (!horasValidas) { toast.error("Informe a quantidade de horas pagas."); return; }
    const noMes = horasNoMes(extras, mesDe(data), editando ?? undefined) + horas;
    if (noMes > config.tetoMensal) {
      toast.warning(
        `Com este extra o mês fica com ${formatarHoras(noMes)}, acima do teto de ${formatarHoras(config.tetoMensal)}.`,
      );
    }
    const registro: Extra = {
      id: editando ?? novoId(),
      data,
      horas,
      local: valores.local.trim(),
      tipo: valores.tipo,
      classificacao: valores.classificacao,
    };
    atualizar((d) => ({
      ...d,
      extras: editando
        ? d.extras.map((x) => (x.id === editando ? registro : x))
        : [...d.extras, registro],
    }));
    toast.success(editando ? "Extra atualizado." : "Extra registrado.");
    limpar();
  }

  function editar(extra: Extra) {
    setEditando(extra.id);
    setData(extra.data);
    setValores({
      horas: String(extra.horas).replace(".", ","),
      local: extra.local,
      tipo: extra.tipo,
      classificacao: extra.classificacao,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function excluir(extra: Extra) {
    atualizar((d) => ({ ...d, extras: d.extras.filter((x) => x.id !== extra.id) }));
    if (editando === extra.id) limpar();
    toast("Extra excluído.", {
      action: {
        label: "Desfazer",
        onClick: () => atualizar((d) => ({ ...d, extras: [...d.extras, extra] })),
      },
    });
  }

  function filtrar(chave: keyof Filtros, valor: string) {
    void navegar({
      to: ".",
      replace: true,
      search: (anterior) => {
        const novo: Filtros = { ...anterior };
        if (valor === "todos") delete novo[chave];
        else novo[chave] = valor;
        return novo;
      },
    });
  }

  const competencias = [...new Set(extras.map((e) => mesDe(e.data)))].sort();
  const recebimentos = [...new Set(extras.map((e) => mesDe(dataPagamento(e.data))))].sort();
  const lista = extras
    .filter((e) => !filtros.comp || mesDe(e.data) === filtros.comp)
    .filter((e) => !filtros.rec || mesDe(dataPagamento(e.data)) === filtros.rec)
    .sort((a, b) => b.data.localeCompare(a.data));
  const totalLista = lista.reduce((s, e) => s + valorExtra(e, config), 0);

  return (
    <div className="space-y-4">
      <Titulo titulo="Registrar Extra" descricao="O valor e a data de pagamento são calculados sozinhos." />

      <Cartao>
        <form onSubmit={salvar} className="space-y-4">
          <h2 className="text-xl font-bold uppercase">{editando ? "Editar extra" : "Novo extra"}</h2>
          <Campo rotulo="Data do serviço" htmlFor="extra-data">
            <Input
              id="extra-data"
              type="date"
              value={data}
              onChange={(e) => mudarData(e.target.value)}
              className="h-11 text-base"
            />
          </Campo>
          <CamposExtra id="extra" valores={valores} aoMudar={setValores} config={config} />

          <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted p-3 text-sm">
            <div>
              <p className="text-muted-foreground">Valor do extra</p>
              <p className="font-display text-2xl font-bold" data-testid="valor-extra">
                {horasValidas
                  ? formatarBRL(valorExtra({ horas, classificacao: valores.classificacao }, config))
                  : "—"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Pagamento previsto</p>
              <p className="font-display text-2xl font-bold" data-testid="pagamento-previsto">
                {dataValida(data) ? formatarData(dataPagamento(data)) : "—"}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" className="h-12 flex-1 text-base font-semibold">
              {editando ? "Salvar alterações" : "Registrar extra"}
            </Button>
            {editando ? (
              <Button type="button" variant="outline" onClick={limpar} className="h-12">
                Cancelar edição
              </Button>
            ) : null}
          </div>
        </form>
      </Cartao>

      <Cartao>
        <h2 className="text-xl font-bold uppercase">Extras registrados</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Campo rotulo="Mês de competência">
            <Select value={filtros.comp ?? "todos"} onValueChange={(v) => filtrar("comp", v)}>
              <SelectTrigger aria-label="Mês de competência" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                {competencias.map((m) => (
                  <SelectItem key={m} value={m}>
                    {nomeMes(m)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Campo>
          <Campo rotulo="Mês de recebimento">
            <Select value={filtros.rec ?? "todos"} onValueChange={(v) => filtrar("rec", v)}>
              <SelectTrigger aria-label="Mês de recebimento" className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                {recebimentos.map((m) => (
                  <SelectItem key={m} value={m}>
                    {nomeMes(m)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Campo>
        </div>

        {lista.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Nenhum extra para mostrar.</p>
        ) : (
          <>
            <p className="mt-4 text-sm text-muted-foreground">
              {lista.length} {lista.length === 1 ? "extra" : "extras"} ·{" "}
              {formatarHoras(lista.reduce((s, e) => s + e.horas, 0))} ·{" "}
              <strong className="text-foreground">{formatarBRL(totalLista)}</strong>
            </p>
            <ul className="mt-2 divide-y">
              {lista.map((e) => (
                <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-3">
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-semibold">
                      {formatarData(e.data)} · {e.local || "Sem local"}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <Selo tom={e.tipo === "obrigatorio" ? "extra" : "folga"}>
                        {e.tipo === "obrigatorio" ? "Obrigatório" : "Voluntário"}
                      </Selo>
                      {e.classificacao === "majorado" ? (
                        <Selo tom="majorado">
                          <Star className="size-3 fill-current" aria-hidden /> Majorado
                        </Selo>
                      ) : (
                        <Selo tom="neutro">Normal</Selo>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {formatarHoras(e.horas)} ·{" "}
                      <strong className="text-foreground">{formatarBRL(valorExtra(e, config))}</strong>{" "}
                      · paga em {formatarData(dataPagamento(e.data))}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={`Editar extra de ${formatarData(e.data)}`}
                      onClick={() => editar(e)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={`Excluir extra de ${formatarData(e.data)}`}
                      onClick={() => excluir(e)}
                      className="text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Cartao>
    </div>
  );
}
