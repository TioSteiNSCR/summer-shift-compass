import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  LOCAIS_SUGERIDOS,
  formatarBRL,
  type Classificacao,
  type Config,
  type TipoExtra,
} from "@/lib/regras";
import { Campo, Segmentado } from "./ui";

export interface ValoresExtra {
  horas: string;
  classificacao: Classificacao;
  tipo: TipoExtra;
  local: string;
}

const HORAS_RAPIDAS = ["16", "18", "20"];

export function CamposExtra({
  id,
  valores,
  aoMudar,
  config,
}: {
  id: string;
  valores: ValoresExtra;
  aoMudar: (v: ValoresExtra) => void;
  config: Config;
}) {
  return (
    <div className="space-y-4">
      <Campo rotulo="Horas pagas" htmlFor={`${id}-horas`}>
        <div className="grid grid-cols-4 gap-2">
          {HORAS_RAPIDAS.map((h) => (
            <button
              key={h}
              type="button"
              aria-pressed={valores.horas === h}
              onClick={() => aoMudar({ ...valores, horas: h })}
              className={cn(
                "min-h-11 rounded-lg border text-base font-semibold transition-colors",
                valores.horas === h
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-foreground hover:bg-accent",
              )}
            >
              {h}h
            </button>
          ))}
          <Input
            id={`${id}-horas`}
            inputMode="decimal"
            placeholder="Outra"
            aria-label="Horas pagas (valor livre)"
            value={valores.horas}
            onChange={(e) => aoMudar({ ...valores, horas: e.target.value })}
            className="h-11 text-center text-base"
          />
        </div>
      </Campo>

      <Campo rotulo="Classificação">
        <Segmentado
          rotulo="Classificação"
          valor={valores.classificacao}
          aoMudar={(classificacao) => aoMudar({ ...valores, classificacao })}
          opcoes={[
            { valor: "normal", rotulo: `Normal (${formatarBRL(config.valorNormal)}/h)` },
            { valor: "majorado", rotulo: `Majorado (${formatarBRL(config.valorMajorado)}/h)` },
          ]}
        />
      </Campo>

      <Campo rotulo="Tipo">
        <Segmentado
          rotulo="Tipo"
          valor={valores.tipo}
          aoMudar={(tipo) => aoMudar({ ...valores, tipo })}
          opcoes={[
            { valor: "obrigatorio", rotulo: "Extra Obrigatório" },
            { valor: "voluntario", rotulo: "Extra Voluntário" },
          ]}
        />
      </Campo>

      <Campo rotulo="Local / Posto" htmlFor={`${id}-local`}>
        <Input
          id={`${id}-local`}
          list={`${id}-locais`}
          placeholder="Ex.: Tambaú"
          value={valores.local}
          onChange={(e) => aoMudar({ ...valores, local: e.target.value })}
          className="h-11 text-base"
        />
        <datalist id={`${id}-locais`}>
          {LOCAIS_SUGERIDOS.map((l) => (
            <option key={l} value={l} />
          ))}
        </datalist>
      </Campo>
    </div>
  );
}
