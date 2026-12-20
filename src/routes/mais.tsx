import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Settings } from "lucide-react";
import { ITENS } from "@/components/app/app-shell";
import { Titulo } from "@/components/app/ui";
import { cabecalho } from "@/lib/seo";

export const Route = createFileRoute("/mais")({
  head: () =>
    cabecalho("Mais", "Registrar extra, previsão financeira, checklist de materiais e perfil."),
  component: Mais,
});

const LINHA =
  "grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 font-medium";

function Mais() {
  return (
    <div className="space-y-4">
      <Titulo titulo="Mais" descricao="Outras telas do aplicativo." />
      <nav aria-label="Mais telas" className="divide-y overflow-hidden rounded-xl border bg-card">
        {ITENS.filter((i) => !i.barra).map(({ para, longo, Icone }) => (
          <Link key={para} to={para} className={LINHA}>
            <Icone className="size-5 shrink-0 text-extra" aria-hidden />
            <span className="truncate">{longo}</span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        ))}
        <Link to="/perfil" className={LINHA}>
          <Settings className="size-5 shrink-0 text-extra" aria-hidden />
          <span className="truncate">Perfil e Backup</span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      </nav>
    </div>
  );
}
