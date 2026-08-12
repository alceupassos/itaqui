"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { periodWindow, type Period, type Scope, type Win } from "@/lib/analytics";
import { getDataset } from "@/lib/data";
import { hrefFor, hubFromPath, unitFromPath, type Hub } from "@/lib/nav";
import type { Dataset } from "@/lib/types";

export type { Period };

const PERIOD_KEY = "itq-period";
const STICKER_KEY = "itq-stickers";
const TICKER_KEY = "itq-tickers";
const VALID: Period[] = ["mes", "trimestre", "ano", "12m"];

interface ScopeCtx {
  /** unidade em foco — vem da URL, nao de estado local */
  scope: Scope;
  setScope: (s: Scope) => void;
  /** assunto em foco — tambem vem da URL */
  hub: Hub;
  period: Period;
  setPeriod: (p: Period) => void;
  /** janela de meses derivada do periodo; e o que todo calculo recebe */
  win: Win;
  dataset: Dataset;
  stickers: boolean;
  toggleStickers: () => void;
  /** faixas de pulso e acao no topo — mostradas ou nao, sem meio-termo */
  tickers: boolean;
  toggleTickers: () => void;
  /** modo explicativo: passar o mouse sobre qualquer peca abre o que ela significa */
  help: boolean;
  toggleHelp: () => void;
}

const Ctx = createContext<ScopeCtx | null>(null);

export function ScopeProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const dataset = useMemo(() => getDataset(), []);

  const hub = useMemo(() => hubFromPath(path), [path]);
  const unit = useMemo(() => unitFromPath(path), [path]);
  const scope: Scope = unit ?? "grupo";

  const [period, setPeriodState] = useState<Period>("12m");
  const [stickers, setStickers] = useState(true);
  const [tickers, setTickers] = useState(true);
  // o modo explicativo nao persiste: e uma consulta, nao uma preferencia
  const [help, setHelp] = useState(false);
  const toggleHelp = useCallback(() => setHelp((v) => !v), []);

  /* preferencias voltam do armazenamento local depois da hidratacao,
     para que servidor e cliente rendam identicos no primeiro passe */
  useEffect(() => {
    try {
      const p = localStorage.getItem(PERIOD_KEY) as Period | null;
      if (p && VALID.includes(p)) setPeriodState(p);
      setStickers(localStorage.getItem(STICKER_KEY) !== "off");
      setTickers(localStorage.getItem(TICKER_KEY) !== "off");
    } catch {
      /* armazenamento indisponivel: segue com o padrao */
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.stickers = stickers ? "on" : "off";
  }, [stickers]);


  const setPeriod = useCallback((p: Period) => {
    setPeriodState(p);
    try { localStorage.setItem(PERIOD_KEY, p); } catch { /* ignora */ }
  }, []);

  const toggleStickers = useCallback(() => {
    setStickers((v) => {
      const next = !v;
      try { localStorage.setItem(STICKER_KEY, next ? "on" : "off"); } catch { /* ignora */ }
      return next;
    });
  }, []);

  const toggleTickers = useCallback(() => {
    setTickers((v) => {
      const next = !v;
      try { localStorage.setItem(TICKER_KEY, next ? "on" : "off"); } catch { /* ignora */ }
      return next;
    });
  }, []);

  /** Trocar de unidade nunca troca de assunto: navega dentro do assunto atual. */
  const setScope = useCallback((s: Scope) => {
    router.push(hrefFor(hub, s === "grupo" ? null : s));
  }, [router, hub]);

  const win = useMemo(() => periodWindow(dataset, period), [dataset, period]);

  const value = useMemo<ScopeCtx>(
    () => ({ scope, setScope, hub, period, setPeriod, win, dataset, stickers, toggleStickers, tickers, toggleTickers, help, toggleHelp }),
    [scope, setScope, hub, period, setPeriod, win, dataset, stickers, toggleStickers, tickers, toggleTickers, help, toggleHelp],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useScope() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useScope fora do provider");
  return v;
}
