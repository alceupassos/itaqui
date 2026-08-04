"use client";

import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { UNITS } from "@/lib/data";
import { useScope } from "./ScopeContext";
import { SCOPES } from "@/lib/analytics";

const PAGES = [
  { href: "/", label: "Visão CEO", hint: "consolidado do grupo" },
  { href: "/receita", label: "Receita & Rentabilidade", hint: "margem, produtos, orçado" },
  { href: "/clientes", label: "Clientes & Concentração", hint: "Pareto, cross-sell" },
  { href: "/renovacoes", label: "Renovações & Churn", hint: "agenda, NRR, risco" },
  { href: "/caixa", label: "Caixa & Inadimplência", hint: "aging, cobrança, DSO" },
  { href: "/oraculo", label: "Oráculo", hint: "perguntas e cenários" },
  { href: "/metodologia", label: "Metodologia & Governança", hint: "fórmulas, definições, acessos" },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { setScope } = useScope();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const go = (href: string) => { router.push(href); setOpen(false); };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="chip px-3 py-2 flex items-center gap-2.5 text-[11px] text-ink-3 hover:text-gold hover:border-gold/35 transition-colors"
        aria-label="Abrir busca de comandos"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
          <circle cx="11" cy="11" r="6.4" /><path d="M20 20l-3.6-3.6" />
        </svg>
        <span className="hidden md:inline">Buscar</span>
        <kbd className="hidden md:inline text-[9px] px-1.5 py-0.5 rounded border border-line text-ink-4">⌘K</kbd>
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[14vh] px-4"
          style={{ background: "rgba(4,7,5,.72)", backdropFilter: "blur(6px)" }}
          onClick={() => setOpen(false)}>
          <div className="brief-panel w-full max-w-[560px]" onClick={(e) => e.stopPropagation()}>
            <Command className="surface overflow-hidden" label="Comandos do cockpit">
              <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line">
                <span className="text-gold/70 text-[13px]">›</span>
                <Command.Input
                  autoFocus
                  placeholder="Ir para um hub, trocar de unidade, abrir o Oráculo…"
                  className="flex-1 bg-transparent outline-none text-[13px] text-ink placeholder:text-ink-4"
                />
                <kbd className="text-[9px] px-1.5 py-0.5 rounded border border-line text-ink-4">ESC</kbd>
              </div>
              <Command.List className="max-h-[380px] overflow-auto p-2">
                <Command.Empty className="px-3 py-6 text-[12px] text-ink-3 text-center">Nada encontrado.</Command.Empty>

                <Command.Group heading="Hubs">
                  {PAGES.map((p) => (
                    <Command.Item key={p.href} value={`${p.label} ${p.hint}`} onSelect={() => go(p.href)}
                      className="px-3 py-2.5 rounded-[10px] text-[12.5px] text-ink-2 cursor-pointer flex items-center justify-between gap-3 data-[selected=true]:bg-white/[0.06] data-[selected=true]:text-ink">
                      <span>{p.label}</span><span className="text-[10px] text-ink-4">{p.hint}</span>
                    </Command.Item>
                  ))}
                </Command.Group>

                <Command.Group heading="Unidades">
                  {UNITS.map((u) => (
                    <Command.Item key={u.id} value={`unidade ${u.name} ${u.nature}`} onSelect={() => go(`/unidade/${u.id}`)}
                      className="px-3 py-2.5 rounded-[10px] text-[12.5px] text-ink-2 cursor-pointer flex items-center gap-2.5 data-[selected=true]:bg-white/[0.06] data-[selected=true]:text-ink">
                      <span className="w-[7px] h-[7px] rounded-full" style={{ background: u.color }} />
                      {u.name}
                      <span className="ml-auto text-[10px] text-ink-4">{u.nature}</span>
                    </Command.Item>
                  ))}
                </Command.Group>

                <Command.Group heading="Escopo de análise">
                  {SCOPES.map((s) => (
                    <Command.Item key={s.id} value={`escopo ${s.label}`} onSelect={() => { setScope(s.id); setOpen(false); }}
                      className="px-3 py-2.5 rounded-[10px] text-[12.5px] text-ink-2 cursor-pointer flex items-center gap-2.5 data-[selected=true]:bg-white/[0.06] data-[selected=true]:text-ink">
                      <span className="w-[7px] h-[7px] rounded-full" style={{ background: s.color }} />
                      Filtrar por {s.label}
                    </Command.Item>
                  ))}
                </Command.Group>
              </Command.List>
            </Command>
          </div>
        </div>
      )}
    </>
  );
}
