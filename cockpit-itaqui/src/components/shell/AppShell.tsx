"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { SCOPES } from "@/lib/analytics";
import { UNITS } from "@/lib/data";
import { Emblem } from "@/components/ui/Emblem";
import { Logo } from "./Logo";
import { CommandPalette } from "./CommandPalette";
import { LiveTicker } from "./LiveTicker";
import { ThemeToggle } from "./ThemeToggle";
import { ScopeProvider, useScope, type Period } from "./ScopeContext";
import {
  IconGrid, IconChart, IconUsers, IconRefresh, IconWallet, IconOracle,
  IconBell, IconSliders, IconShield,
} from "./Icons";

const NAV = [
  { href: "/", label: "Visão CEO", icon: IconGrid, short: "CEO" },
  { href: "/receita", label: "Receita & Rentabilidade", icon: IconChart, short: "Receita" },
  { href: "/clientes", label: "Clientes & Concentração", icon: IconUsers, short: "Clientes" },
  { href: "/renovacoes", label: "Renovações & Churn", icon: IconRefresh, short: "Renovações" },
  { href: "/caixa", label: "Caixa & Inadimplência", icon: IconWallet, short: "Caixa" },
  { href: "/oraculo", label: "Oráculo", icon: IconOracle, short: "Oráculo" },
  { href: "/metodologia", label: "Metodologia & Governança", icon: IconShield, short: "Metodologia" },
];

const PERIODS: { id: Period; label: string }[] = [
  { id: "mes", label: "Mês" },
  { id: "trimestre", label: "Trimestre" },
  { id: "ano", label: "Ano (YTD)" },
  { id: "12m", label: "Últimos 12m" },
];

function Rail() {
  const path = usePathname();
  return (
    <nav className="hidden lg:flex flex-col items-center gap-3 w-[68px] shrink-0 pt-2">
      {NAV.map((n) => {
        const active = path === n.href;
        const Icon = n.icon;
        return (
          <Link
            key={n.href}
            href={n.href}
            title={n.label}
            data-active={active}
            className="rail-btn w-[46px] h-[46px] grid place-items-center text-ink-2 data-[active=true]:text-[#1B140A] group relative"
          >
            <Icon />
            <span className="pointer-events-none absolute left-[56px] whitespace-nowrap chip px-2.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink opacity-0 group-hover:opacity-100 transition-opacity z-50">
              {n.label}
            </span>
          </Link>
        );
      })}
      <div className="mt-auto pb-2">
        <div className="rail-btn w-[46px] h-[46px] grid place-items-center text-ink-3">
          <IconSliders />
        </div>
      </div>
    </nav>
  );
}

function TopBar() {
  const path = usePathname();
  return (
    <header className="flex items-center justify-between gap-6 mb-6">
      <div className="flex items-center gap-7 min-w-0">
        <Logo />
        <div className="hidden xl:flex items-center gap-1.5 p-1.5 chip">
          {NAV.map((n) => {
            const active = path === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
                data-active={active}
                className="tab-pill px-3.5 py-2 text-[11.5px] font-medium text-ink-2 data-[active=true]:text-[#1B140A] whitespace-nowrap"
              >
                {n.short}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <ThemeToggle />
        <CommandPalette />
        <button className="chip w-9 h-9 grid place-items-center text-ink-3 hover:text-gold transition-colors relative" aria-label="Alertas">
          <IconBell />
          <span className="absolute top-1.5 right-1.5 w-[6px] h-[6px] rounded-full bg-gold pulse-dot" />
        </button>
        <LogoutButton />
        <div className="hidden md:flex items-center gap-3 pl-3 border-l border-line">
          <div className="w-9 h-9 rounded-full grid place-items-center text-[12px] font-semibold"
            style={{ background: "linear-gradient(150deg,#F2E0BC,#A87F3F)", color: "#1B140A" }}>
            AP
          </div>
          <div className="leading-tight">
            <div className="text-[12.5px] font-semibold text-ink">Alceu Passos</div>
            <div className="text-[10px] text-ink-3">CEO · Grupo Itaqui</div>
          </div>
        </div>
      </div>
    </header>
  );
}

function LogoutButton() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      onClick={async () => {
        if (busy) return;
        setBusy(true);
        await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
        window.location.href = "/login";
      }}
      title="Encerrar sessão"
      aria-label="Encerrar sessão"
      className="chip w-9 h-9 grid place-items-center text-ink-3 hover:text-down transition-colors"
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 17l5-5-5-5" /><path d="M20 12H9" /><path d="M12 20H6a2 2 0 01-2-2V6a2 2 0 012-2h6" />
      </svg>
    </button>
  );
}

function FilterBar({ title, subtitle }: { title: string; subtitle: string }) {
  const { scope, setScope, period, setPeriod, dataset } = useScope();
  const [openScope, setOpenScope] = useState(false);
  const [openPeriod, setOpenPeriod] = useState(false);
  const current = SCOPES.find((s) => s.id === scope)!;

  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-[26px] font-semibold tracking-tight leading-none">
            <span className="text-ink">{title.split(" ")[0]} </span>
            <span className="text-gradient-gold">{title.split(" ").slice(1).join(" ")}</span>
          </h1>
          <span className="chip px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-ink-3">
            {dataset.asOf}
          </span>
        </div>
        <p className="text-[12.5px] text-ink-3 mt-2 max-w-2xl leading-relaxed">{subtitle}</p>
      </div>

      <div className="flex items-center gap-2.5 flex-wrap">
        <div className="relative">
          <button
            onClick={() => { setOpenScope((v) => !v); setOpenPeriod(false); }}
            className="chip px-3.5 py-2.5 flex items-center gap-2.5 text-[11.5px] hover:border-gold/40 transition-colors"
          >
            <span className="w-[7px] h-[7px] rounded-full" style={{ background: current.color, boxShadow: `0 0 9px ${current.color}` }} />
            <span className="text-ink-3">Unidade:</span>
            <span className="font-semibold text-ink">{current.label}</span>
            <span className="text-ink-4 text-[9px]">▾</span>
          </button>
          {openScope && (
            <div className="absolute right-0 top-[calc(100%+8px)] z-50 surface p-1.5 min-w-[212px]">
              {SCOPES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => { setScope(s.id); setOpenScope(false); }}
                  className={`w-full text-left px-3 py-2.5 rounded-[10px] text-[12px] flex items-center gap-2.5 transition-colors ${
                    s.id === scope ? "bg-white/[0.07] text-ink" : "text-ink-2 hover:bg-white/[0.04]"
                  }`}
                >
                  <span className="w-[7px] h-[7px] rounded-full" style={{ background: s.color }} />
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative">
          <button
            onClick={() => { setOpenPeriod((v) => !v); setOpenScope(false); }}
            className="chip px-3.5 py-2.5 flex items-center gap-2.5 text-[11.5px] hover:border-gold/40 transition-colors"
          >
            <span className="text-ink-3">Período:</span>
            <span className="font-semibold text-ink">{PERIODS.find((p) => p.id === period)!.label}</span>
            <span className="text-ink-4 text-[9px]">▾</span>
          </button>
          {openPeriod && (
            <div className="absolute right-0 top-[calc(100%+8px)] z-50 surface p-1.5 min-w-[168px]">
              {PERIODS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => { setPeriod(p.id); setOpenPeriod(false); }}
                  className={`w-full text-left px-3 py-2.5 rounded-[10px] text-[12px] transition-colors ${
                    p.id === period ? "bg-white/[0.07] text-ink" : "text-ink-2 hover:bg-white/[0.04]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <button className="chip w-[42px] h-[42px] grid place-items-center text-gold/80 hover:text-gold transition-colors" aria-label="Ajustes">
          <IconSliders />
        </button>
      </div>
    </div>
  );
}

function UnitStrip() {
  const path = usePathname();
  const { setScope } = useScope();
  return (
    <div className="flex items-center gap-2.5 mb-5 overflow-x-auto pb-1">
      <span className="text-[9.5px] font-semibold uppercase tracking-[0.22em] text-ink-4 shrink-0 pr-1">
        Unidades
      </span>
      {UNITS.map((u) => {
        const href = `/unidade/${u.id}`;
        const active = path === href;
        return (
          <Link
            key={u.id}
            href={href}
            onClick={() => setScope(u.id)}
            className="chip px-3.5 py-2 flex items-center gap-2.5 shrink-0 transition-all hover:-translate-y-[2px]"
            style={active ? { borderColor: `${u.color}66`, boxShadow: `inset 0 1px 0 rgba(255,255,255,.09), 0 8px 20px -10px ${u.color}88` } : undefined}
          >
            <Emblem unit={u.id} size={24} color={u.color} glow={active} />
            <span className={`text-[11.5px] font-medium ${active ? "text-ink" : "text-ink-2"}`}>{u.name}</span>
            <span className="text-[9.5px] uppercase tracking-[0.12em] text-ink-4 hidden md:inline">{u.nature.split(",")[0]}</span>
          </Link>
        );
      })}
    </div>
  );
}

export function PageFrame({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <>
      <LiveTicker />
      <FilterBar title={title} subtitle={subtitle} />
      <UnitStrip />
      {children}
      <footer className="mt-10 pt-5 border-t border-line flex flex-wrap items-center justify-between gap-3 text-[10px] uppercase tracking-[0.18em] text-ink-4">
        <span>© 2026 Grupo Itaqui · Cockpit de Gestão</span>
        <span className="flex items-center gap-2">
          Motor analítico operacional
          <span className="w-[6px] h-[6px] rounded-full bg-up pulse-dot" />
        </span>
      </footer>
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();

  // A tela de login tem moldura própria — não carrega shell nem dataset.
  if (path === "/login") return <>{children}</>;

  return (
    <ScopeProvider>
      <div className="app-bg" />
      <div className="app-grain" />
      <div className="relative z-10 min-h-screen px-4 md:px-7 py-6">
        <div className="max-w-[1560px] mx-auto">
          <TopBar />
          <div className="flex gap-6">
            <Rail />
            <main className="flex-1 min-w-0">{children}</main>
          </div>
        </div>
      </div>
    </ScopeProvider>
  );
}

export { useScope };
