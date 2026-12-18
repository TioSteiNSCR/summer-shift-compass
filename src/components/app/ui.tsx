import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Rodape({ className }: { className?: string }) {
  return (
    <p className={cn("text-center text-[11px] tracking-wide text-muted-foreground", className)}>
      Desenvolvido por Aguiar
    </p>
  );
}

export function Titulo({ titulo, descricao }: { titulo: string; descricao?: string }) {
  return (
    <header className="mb-4">
      <h1 className="text-3xl font-bold uppercase leading-none text-foreground">{titulo}</h1>
      {descricao ? <p className="mt-1 text-sm text-muted-foreground">{descricao}</p> : null}
    </header>
  );
}

export function Cartao({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={cn("rounded-xl border bg-card p-4 shadow-(--shadow-card)", className)}>
      {children}
    </section>
  );
}

export function Barra({
  valor,
  maximo,
  tom = "primary",
  rotulo,
}: {
  valor: number;
  maximo: number;
  tom?: "primary" | "folga" | "majorado" | "destructive";
  rotulo: string;
}) {
  const pct = maximo > 0 ? Math.min(100, Math.max(0, (valor / maximo) * 100)) : 0;
  const cores = {
    primary: "bg-extra",
    folga: "bg-folga",
    majorado: "bg-majorado",
    destructive: "bg-destructive",
  };
  return (
    <div
      role="progressbar"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-500", cores[tom])}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function Segmentado<T extends string>({
  rotulo,
  valor,
  opcoes,
  aoMudar,
}: {
  rotulo: string;
  valor: T;
  opcoes: { valor: T; rotulo: string }[];
  aoMudar: (v: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={rotulo}
      className="grid gap-1 rounded-lg bg-muted p-1"
      style={{ gridTemplateColumns: `repeat(${opcoes.length}, minmax(0, 1fr))` }}
    >
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={o.valor === valor}
          onClick={() => aoMudar(o.valor)}
          className={cn(
            "min-h-10 rounded-md px-2 py-2 text-sm font-medium leading-tight transition-colors",
            o.valor === valor
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}

export function Selo({
  tom,
  children,
}: {
  tom: "ordinario" | "folga" | "extra" | "majorado" | "neutro";
  children: ReactNode;
}) {
  const cores = {
    ordinario: "bg-ordinario/10 text-ordinario",
    folga: "bg-folga/12 text-folga",
    extra: "bg-extra/10 text-extra",
    majorado: "bg-majorado/25 text-majorado-foreground",
    neutro: "bg-muted text-muted-foreground",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
        cores[tom],
      )}
    >
      {children}
    </span>
  );
}

export function Campo({
  rotulo,
  htmlFor,
  children,
}: {
  rotulo: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-foreground">
        {rotulo}
      </label>
      {children}
    </div>
  );
}
