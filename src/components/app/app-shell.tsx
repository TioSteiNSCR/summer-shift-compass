import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  Calculator,
  CalendarDays,
  CirclePlus,
  ClipboardCheck,
  Flame,
  LayoutDashboard,
  Menu,
  Settings,
  Users,
  Wallet,
} from "lucide-react";
import { useApp } from "@/hooks/use-app";
import { Login } from "./login";
import { Rodape } from "./ui";

// "barra": aparece na barra inferior do celular; os demais ficam em "Mais".
export const ITENS = [
  { para: "/", curto: "Início", longo: "Início / Dashboard", Icone: LayoutDashboard, barra: true },
  { para: "/calendario", curto: "Escala", longo: "Calendário & Escala", Icone: CalendarDays, barra: true },
  { para: "/escalados", curto: "Do Dia", longo: "Escalados do Dia", Icone: Users, barra: true },
  { para: "/simulacao", curto: "Simulação", longo: "Simulação", Icone: Calculator, barra: true },
  { para: "/permutas", curto: "Permutas", longo: "Permutas", Icone: ArrowLeftRight, barra: true },
  { para: "/extras", curto: "Extra", longo: "Registrar Extra", Icone: CirclePlus, barra: false },
  { para: "/financeiro", curto: "Finanças", longo: "Previsão Financeira", Icone: Wallet, barra: false },
  { para: "/checklist", curto: "Checklist", longo: "Checklist de Materiais", Icone: ClipboardCheck, barra: false },
] as const;

const ABA =
  "flex min-w-0 flex-col items-center gap-0.5 border-t-2 border-transparent px-0.5 pb-1 pt-2 text-[11px] font-medium text-muted-foreground";
const ABA_ATIVA = { className: "border-ordinario text-foreground font-semibold" };

function Marca() {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-majorado/50 bg-navy-soft">
        <Flame className="size-5 text-majorado" aria-hidden />
      </div>
      <div className="min-w-0 leading-tight">
        <p className="truncate font-display text-lg font-bold uppercase tracking-wide">
          Controle de Extras
        </p>
        <p className="truncate text-[11px] uppercase tracking-[0.18em] text-majorado">
          CBMPB · Operação Verão
        </p>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { pronto, dados } = useApp();

  if (!pronto) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-primary">
        <Flame className="size-10 animate-pulse text-majorado" aria-label="Carregando" />
        <Rodape className="text-primary-foreground/60" />
      </div>
    );
  }
  if (!dados) return <Login />;

  return (
    <div className="min-h-dvh bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-sidebar p-4 text-sidebar-foreground lg:flex">
        <Marca />
        <nav aria-label="Principal" className="mt-8 flex flex-1 flex-col gap-1">
          {ITENS.map(({ para, longo, Icone }) => (
            <Link
              key={para}
              to={para}
              activeOptions={{ exact: true }}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
              activeProps={{
                className: "bg-sidebar-accent text-sidebar-foreground border-l-4 border-majorado",
              }}
            >
              <Icone className="size-5 shrink-0" aria-hidden />
              {longo}
            </Link>
          ))}
        </nav>
        <Link
          to="/perfil"
          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-foreground"
          activeProps={{ className: "bg-sidebar-accent text-sidebar-foreground" }}
        >
          <Settings className="size-5 shrink-0" aria-hidden />
          <span className="min-w-0 truncate">
            {dados.perfil.nomeGuerra} · Perfil e backup
          </span>
        </Link>
        <Rodape className="mt-3 text-sidebar-foreground/50" />
      </aside>

      <header className="sticky top-0 z-20 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 bg-primary px-4 py-3 text-primary-foreground lg:hidden">
        <Marca />
        <Link
          to="/perfil"
          aria-label="Perfil e backup"
          className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-navy-soft"
        >
          <Settings className="size-5" aria-hidden />
        </Link>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 pb-32 pt-5 lg:ml-64 lg:max-w-none lg:px-10 lg:pb-12 lg:pt-8">
        <div className="mx-auto max-w-4xl">
          {children}
          <Rodape className="mt-8 hidden lg:block" />
        </div>
      </main>

      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="grid grid-cols-6">
          {ITENS.filter((i) => i.barra).map(({ para, curto, Icone }) => (
            <Link key={para} to={para} activeOptions={{ exact: true }} className={ABA} activeProps={ABA_ATIVA}>
              <Icone className="size-5" aria-hidden />
              {curto}
            </Link>
          ))}
          <Link to="/mais" className={ABA} activeProps={ABA_ATIVA}>
            <Menu className="size-5" aria-hidden />
            Mais
          </Link>
        </div>
        <Rodape className="pb-1 text-[10px]" />
      </nav>
    </div>
  );
}
