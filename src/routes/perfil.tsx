import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, LogOut, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Campo, Cartao, Segmentado, Titulo } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDados } from "@/hooks/use-app";
import { baixarArquivo, gerarBackup, lerBackup } from "@/lib/armazenamento";
import { cabecalho } from "@/lib/seo";
import { dataValida, formatarData, hojeISO, numeroDe, type Ciclo } from "@/lib/regras";

export const Route = createFileRoute("/perfil")({
  head: () =>
    cabecalho(
      "Perfil e Backup",
      "Dados do militar, valores da hora extra, ciclo de escala e backup em arquivo .json.",
    ),
  component: PerfilTela,
});

const br = (n: number) => n.toFixed(2).replace(".", ",");

function PerfilTela() {
  const { dados, atualizar, sair } = useDados();
  const { perfil, config } = dados;
  const arquivo = useRef<HTMLInputElement>(null);

  const [nome, setNome] = useState(perfil.nomeGuerra);
  const [ala, setAla] = useState(perfil.ala);
  const [inicio, setInicio] = useState(perfil.inicioOrdinario);
  const [meta, setMeta] = useState(br(perfil.meta));
  const [normal, setNormal] = useState(br(config.valorNormal));
  const [majorado, setMajorado] = useState(br(config.valorMajorado));
  const [teto, setTeto] = useState(String(config.tetoMensal));
  const [ciclo, setCiclo] = useState<Ciclo>(config.ciclo);
  const [feriado, setFeriado] = useState("");

  function salvar(e: FormEvent) {
    e.preventDefault();
    const n = { meta: numeroDe(meta), normal: numeroDe(normal), majorado: numeroDe(majorado), teto: numeroDe(teto) };
    if (!nome.trim()) { toast.error("Informe o nome de guerra."); return; }
    if (!dataValida(inicio)) { toast.error("Informe a data de início do ordinário."); return; }
    if (Object.values(n).some((v) => !Number.isFinite(v) || v < 0) || n.teto <= 0) {
      { toast.error("Confira os valores numéricos."); return; }
    }
    atualizar((d) => ({
      ...d,
      perfil: { ...d.perfil, nomeGuerra: nome.trim(), ala, inicioOrdinario: inicio, meta: n.meta },
      config: { ...d.config, valorNormal: n.normal, valorMajorado: n.majorado, tetoMensal: n.teto, ciclo },
    }));
    toast.success("Configurações salvas.");
  }

  function adicionarFeriado() {
    if (!dataValida(feriado)) { toast.error("Escolha a data do feriado."); return; }
    atualizar((d) => ({
      ...d,
      config: { ...d.config, feriados: [...new Set([...d.config.feriados, feriado])].sort() },
    }));
    setFeriado("");
  }

  function exportar() {
    baixarArquivo(
      `backup-extras-${perfil.matricula}-${hojeISO()}.json`,
      gerarBackup(dados),
      "application/json",
    );
    toast.success("Backup exportado.");
  }

  async function importar(e: ChangeEvent<HTMLInputElement>) {
    const escolhido = e.target.files?.[0];
    e.target.value = "";
    if (!escolhido) return;
    const r = lerBackup(await escolhido.text(), perfil.matricula);
    if (!r.ok) {
      toast.error(r.erro);
      return;
    }
    const restaurado = r.valor;
    atualizar(() => restaurado);
    setNome(restaurado.perfil.nomeGuerra);
    setAla(restaurado.perfil.ala);
    setInicio(restaurado.perfil.inicioOrdinario);
    setMeta(br(restaurado.perfil.meta));
    setNormal(br(restaurado.config.valorNormal));
    setMajorado(br(restaurado.config.valorMajorado));
    setTeto(String(restaurado.config.tetoMensal));
    setCiclo(restaurado.config.ciclo);
    toast.success(
      `Backup restaurado: ${restaurado.extras.length} extras e ${restaurado.permutas.length} permutas.`,
    );
  }

  return (
    <div className="space-y-4">
      <Titulo titulo="Perfil e Backup" descricao="Seus dados ficam salvos só neste dispositivo." />

      <form onSubmit={salvar} className="space-y-4">
        <Cartao className="space-y-4">
          <h2 className="text-xl font-bold uppercase">Militar</h2>
          <Campo rotulo="Nome de Guerra" htmlFor="p-nome">
            <Input id="p-nome" value={nome} onChange={(e) => setNome(e.target.value)} className="h-11 text-base" />
          </Campo>
          <Campo rotulo="Matrícula" htmlFor="p-matricula">
            <Input id="p-matricula" value={perfil.matricula} disabled className="h-11 text-base" />
          </Campo>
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo rotulo="Início do ordinário" htmlFor="p-inicio">
              <Input id="p-inicio" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} className="h-11 text-base" />
            </Campo>
            <Campo rotulo="Meta financeira (R$)" htmlFor="p-meta">
              <Input id="p-meta" inputMode="decimal" value={meta} onChange={(e) => setMeta(e.target.value)} className="h-11 text-base" />
            </Campo>
          </div>
        </Cartao>

        <Cartao className="space-y-4">
          <h2 className="text-xl font-bold uppercase">Regras de cálculo</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Campo rotulo="Hora normal (R$)" htmlFor="p-normal">
              <Input id="p-normal" inputMode="decimal" value={normal} onChange={(e) => setNormal(e.target.value)} className="h-11 text-base" />
            </Campo>
            <Campo rotulo="Hora majorada (R$)" htmlFor="p-majorado">
              <Input id="p-majorado" inputMode="decimal" value={majorado} onChange={(e) => setMajorado(e.target.value)} className="h-11 text-base" />
            </Campo>
            <Campo rotulo="Teto mensal (horas)" htmlFor="p-teto">
              <Input id="p-teto" inputMode="numeric" value={teto} onChange={(e) => setTeto(e.target.value)} className="h-11 text-base" />
            </Campo>
          </div>
          <Campo rotulo="Ciclo de escala">
            <Segmentado
              rotulo="Ciclo de escala"
              valor={ciclo}
              aoMudar={setCiclo}
              opcoes={[
                { valor: "6", rotulo: "Ciclo 6 dias" },
                { valor: "4", rotulo: "Ciclo 4 dias" },
              ]}
            />
            <p className="text-xs text-muted-foreground">
              {ciclo === "6"
                ? "Ordinário → Folga → Ordinário → Folga → Extra Obrigatório → Folga"
                : "Ordinário → Folga → Extra Obrigatório → Folga"}
            </p>
          </Campo>
          <Button type="submit" className="h-12 w-full text-base font-semibold">
            Salvar configurações
          </Button>
        </Cartao>
      </form>

      <Cartao className="space-y-3">
        <h2 className="text-xl font-bold uppercase">Feriados adicionais</h2>
        <p className="text-sm text-muted-foreground">
          Feriados nacionais de data fixa (como 25/12 e 01/01) já contam como majorados. Adicione
          aqui os locais ou móveis.
        </p>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <Input type="date" aria-label="Data do feriado" value={feriado} onChange={(e) => setFeriado(e.target.value)} className="h-11 text-base" />
          <Button type="button" variant="outline" onClick={adicionarFeriado} className="h-11">
            Adicionar
          </Button>
        </div>
        {config.feriados.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {config.feriados.map((f) => (
              <li key={f} className="inline-flex items-center gap-1 rounded-full bg-majorado/25 py-1 pl-3 pr-1 text-sm font-medium">
                {formatarData(f)}
                <button
                  type="button"
                  aria-label={`Remover feriado ${formatarData(f)}`}
                  onClick={() =>
                    atualizar((d) => ({
                      ...d,
                      config: { ...d.config, feriados: d.config.feriados.filter((x) => x !== f) },
                    }))
                  }
                  className="flex size-6 items-center justify-center rounded-full hover:bg-majorado/40"
                >
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </Cartao>

      <Cartao className="space-y-3">
        <h2 className="text-xl font-bold uppercase">Backup e Restauração</h2>
        <p className="text-sm text-muted-foreground">
          Para usar em outro celular: exporte aqui, cadastre a mesma matrícula no outro aparelho e
          importe o arquivo. Importar substitui os dados atuais desta matrícula.
        </p>
        <Button onClick={exportar} className="h-12 w-full text-base font-semibold">
          <Download className="size-4" /> Exportar Meus Dados (Backup .json)
        </Button>
        <Button variant="outline" onClick={() => arquivo.current?.click()} className="h-12 w-full text-base font-semibold">
          <Upload className="size-4" /> Importar Backup (.json)
        </Button>
        <input
          ref={arquivo}
          type="file"
          accept="application/json,.json"
          onChange={importar}
          className="hidden"
          data-testid="arquivo-backup"
        />
      </Cartao>

      <Button variant="outline" onClick={sair} className="h-12 w-full text-base font-semibold text-destructive">
        <LogOut className="size-4" /> Sair
      </Button>
    </div>
  );
}
