"use client";

import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { UNITS } from "@/lib/data";
import { useScope } from "./ScopeContext";
import { SCOPES } from "@/lib/analytics";
import { HUBS, hrefFor } from "@/lib/nav";

/** Complemento de cada assunto — o rótulo vem de HUBS, fonte única. */
const HINT: Record<string, string> = {
  visao: "consolidado, caixa do mês e prioridades",
  receita: "margem, produtos, orçado",
  clientes: "Pareto, cross-sell",
  renovacoes: "agenda, NRR, risco",
  caixa: "aging, cobrança, DSO, 13 semanas",
  oraculo: "perguntas e cenários",
  metodologia: "fórmulas, definições, acessos",
};

export function CommandPalette({ wide = false }: { wide?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { setScope, scope, hub } = useScope();
  const unit = scope === "grupo" ? null : scope;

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
        className={
          wide
            ? "chip w-full max-w-[420px] px-4 py-2.5 flex items-center gap-3 text-[12px] text-ink-3 hover:text-lime hover:border-lime/35 transition-colors"
            : "chip px-3 py-2 flex items-center gap-2.5 text-[11px] text-ink-3 hover:text-lime hover:border-lime/35 transition-colors"
        }
        aria-label="Abrir busca de comandos"
        data-help="Busca de comandos|Atalho ⌘K. Vai direto a qualquer assunto, unidade ou cliente sem passar pelo menu. Escolher um assunto preserva a unidade em foco, e escolher uma unidade preserva o assunto — a busca segue a mesma regra da navegação."
      >
        <svg width={wide ? 15 : 14} height={wide ? 15 : 14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
          <circle cx="11" cy="11" r="6.4" /><path d="M20 20l-3.6-3.6" />
        </svg>
        <span className={wide ? "flex-1 text-left" : "hidden md:inline"}>
          {wide ? "Buscar assunto, unidade ou cliente" : "Buscar"}
        </span>
        <kbd className="hidden md:inline text-[9px] px-1.5 py-0.5 rounded border border-line text-ink-4">⌘K</kbd>
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[14vh] px-4"
          style={{ background: "rgba(4,7,5,.72)", backdropFilter: "blur(6px)" }}
          onClick={() => setOpen(false)}>
          <div className="brief-panel w-full max-w-[560px]" onClick={(e) => e.stopPropagation()}>
            <Command className="surface overflow-hidden" label="Comandos do cockpit">
              <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line">
                <span className="text-lime/70 text-[13px]">›</span>
                <Command.Input
                  autoFocus
                  placeholder="Ir para um hub, trocar de unidade, abrir o Oráculo…"
                  className="flex-1 bg-transparent outline-none text-[13px] text-ink placeholder:text-ink-4"
                />
                <kbd className="text-[9px] px-1.5 py-0.5 rounded border border-line text-ink-4">ESC</kbd>
              </div>
              <Command.List className="max-h-[380px] overflow-auto p-2">
                <Command.Empty className="px-3 py-6 text-[12px] text-ink-3 text-center">Nada encontrado.</Command.Empty>

                {/* trocar de assunto preserva a unidade em foco */}
                <Command.Group heading={unit ? `Assuntos · ${SCOPES.find((s) => s.id === scope)!.label}` : "Assuntos · Grupo Itaqui"}>
                  {HUBS.map((h) => (
                    <Command.Item key={h.id} value={`${h.label} ${HINT[h.id] ?? ""}`} onSelect={() => go(hrefFor(h, unit))}
                      className="px-3 py-2.5 rounded-[10px] text-[12.5px] text-ink-2 cursor-pointer flex items-center justify-between gap-3 data-[selected=true]:bg-white/[0.06] data-[selected=true]:text-ink">
                      <span>{h.label}</span><span className="text-[10px] text-ink-4">{HINT[h.id]}</span>
                    </Command.Item>
                  ))}
                </Command.Group>

                {/* trocar de unidade preserva o assunto em foco */}
                <Command.Group heading={`Unidades · ${hub.short}`}>
                  <Command.Item value="unidade grupo itaqui consolidado" onSelect={() => { setScope("grupo"); setOpen(false); }}
                    className="px-3 py-2.5 rounded-[10px] text-[12.5px] text-ink-2 cursor-pointer flex items-center gap-2.5 data-[selected=true]:bg-white/[0.06] data-[selected=true]:text-ink">
                    <span className="w-[7px] h-[7px] rounded-full" style={{ background: "var(--color-lime)" }} />
                    Grupo Itaqui
                    <span className="ml-auto text-[10px] text-ink-4">consolidado das quatro unidades</span>
                  </Command.Item>
                  {UNITS.map((u) => (
                    <Command.Item key={u.id} value={`unidade ${u.name} ${u.nature}`} onSelect={() => { setScope(u.id); setOpen(false); }}
                      className="px-3 py-2.5 rounded-[10px] text-[12.5px] text-ink-2 cursor-pointer flex items-center gap-2.5 data-[selected=true]:bg-white/[0.06] data-[selected=true]:text-ink">
                      <span className="w-[7px] h-[7px] rounded-full" style={{ background: u.color }} />
                      {u.name}
                      <span className="ml-auto text-[10px] text-ink-4">{u.nature}</span>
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
