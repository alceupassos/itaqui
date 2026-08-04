"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { Scope } from "@/lib/analytics";
import { getDataset } from "@/lib/data";
import type { Dataset } from "@/lib/types";

export type Period = "mes" | "trimestre" | "ano" | "12m";

interface ScopeCtx {
  scope: Scope;
  setScope: (s: Scope) => void;
  period: Period;
  setPeriod: (p: Period) => void;
  dataset: Dataset;
}

const Ctx = createContext<ScopeCtx | null>(null);

export function ScopeProvider({ children }: { children: ReactNode }) {
  const [scope, setScope] = useState<Scope>("grupo");
  const [period, setPeriod] = useState<Period>("12m");
  const dataset = useMemo(() => getDataset(), []);
  const value = useMemo(() => ({ scope, setScope, period, setPeriod, dataset }), [scope, period, dataset]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useScope() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useScope fora do provider");
  return v;
}
