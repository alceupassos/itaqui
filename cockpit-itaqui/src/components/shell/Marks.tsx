"use client";

import type { UnitId } from "@/lib/types";
import { alpha } from "@/lib/theme";

/**
 * Marcas do Grupo Itaqui redesenhadas para o cockpit.
 *
 * Origem: arquivos oficiais em /logos. O símbolo e o logotipo "itaqui" são os
 * paths vetoriais originais; as marcas das unidades foram redesenhadas como
 * lockups para funcionar em fundo escuro, em qualquer tamanho, sem bitmap.
 *
 * `tone`: "lime" (gradiente areia do cockpit) · "unit" (cor da unidade) · "plain" (currentColor).
 */

export type MarkTone = "lime" | "unit" | "plain";

const GOLD_CSS = "linear-gradient(96deg, #F2FFD4 0%, var(--color-lime) 46%, #7FA524 100%)";

/** Símbolo oficial do grupo — a espiral com o ponto. Vetor original. */
const GLYPH_PATH =
  "M7.84038 20.5409C6.72033 20.5409 6.10184 20.1901 6.10184 19.7401C6.10184 19.2902 6.68115 18.9394 7.80002 18.9394C8.63991 18.9394 9.53976 19.2718 10.0989 19.7603C9.51958 20.3266 8.54019 20.5415 7.84038 20.5415M3.00759 8.59005C3.00759 5.47325 5.60384 2.93755 8.79483 2.93755C11.9858 2.93755 14.5821 5.47325 14.5821 8.59005C14.5821 11.7069 11.9858 14.2426 8.79483 14.2426C5.60384 14.2426 3.00759 11.7069 3.00759 8.59005ZM13.2383 19.0961L10.5987 17.2804C10.4764 17.2044 10.3417 17.1344 10.2016 17.0679C14.3844 16.4079 17.5891 12.8584 17.5891 8.58946C17.5891 3.85282 13.6437 0 8.79424 0C3.94482 0 0 3.85342 0 8.59005C0 12.38 2.52739 15.6024 6.0217 16.7397C4.32411 17.1653 3.30259 18.2456 3.30259 19.7401C3.30259 21.5173 5.0815 22.962 7.90093 22.962C9.53976 22.962 11.1388 22.3566 12.1776 21.4775C13.5772 22.4735 14.9768 23 16.2761 23C16.9154 23 17.5351 22.8837 18.0942 22.629V20.0328C17.5351 20.3254 17.0151 20.4631 16.4963 20.4631C15.4766 20.4631 14.477 19.955 13.2383 19.0961Z";

/** Logotipo oficial "itaqui" — path vetorial original. */
const ITAQUI_PATH =
  "M26.13.51h-7.15v7.57c0 2.25-1.82 4.07-4.07 4.07H.65v37.14H7.8V18.34h11.18v18.79c0 7.59 4.86 12.16 12.38 12.16h5.75V43.1h-5.23c-3.54 0-5.75-2.21-5.75-6.19V18.34h10.98v-6.19H26.13zM64.93 33c0 6.85-3.91 11.2-10.68 11.2-4.13 0-6.93-2.28-6.93-5.67 0-3.91 3.17-6.41 8.03-6.41h9.58zm-8.77-21.44c-8.77 0-15.4 5.45-15.99 12.75h6.63c.22-3.76 3.98-7 9.14-7 5.75 0 8.99 3.09 8.99 7.59 0 1.33-.81 2.21-2.51 2.21h-7.74c-8.77 0-14.44 4.42-14.44 11.57 0 6.63 5.01 11.2 12.6 11.2 5.6 0 10.32-2.58 12.08-6.63v6.04h7.15V25.34c0-8.25-6.34-13.78-15.92-13.78M163.89 0h-.34c-2.24 0-4.05 1.81-4.05 4.05s1.81 4.05 4.05 4.05h.34c2.24 0 4.05-1.81 4.05-4.05S166.13 0 163.89 0m3.44 12.15h-7.15v37.14h7.15zM4.05 8.11h.34c2.24 0 4.05-1.81 4.05-4.05S6.63.01 4.39.01h-.34C1.81.01 0 1.82 0 4.06s1.81 4.05 4.05 4.05m140.94 4.04v20.12c0 6.48-4.2 11.2-10.02 11.2-5.23 0-8.69-3.98-8.69-9.87V12.16h-7.15V35c0 8.84 5.45 14.88 13.85 14.88 5.53 0 10.02-2.51 12.01-7.15v6.56h7.15V12.16h-7.15zM93.54 57.98c-2.5 0-3.89-.8-3.89-1.83s1.3-1.83 3.79-1.83c1.88 0 3.89.76 5.14 1.88-1.3 1.3-3.48 1.79-5.05 1.79M82.74 30.64c0-7.13 5.8-12.93 12.93-12.93s12.93 5.8 12.93 12.93-5.8 12.93-12.93 12.93-12.93-5.8-12.93-12.93m22.87 24.04-5.9-4.15c-.27-.17-.57-.33-.89-.49 9.35-1.51 16.51-9.63 16.51-19.4 0-10.84-8.82-19.65-19.65-19.65s-19.65 8.82-19.65 19.65c0 8.67 5.65 16.05 13.46 18.65-3.79.97-6.08 3.45-6.08 6.87 0 4.07 3.98 7.37 10.28 7.37 3.66 0 7.24-1.39 9.56-3.4 3.13 2.28 6.26 3.48 9.16 3.48 1.43 0 2.81-.27 4.06-.85v-5.94c-1.25.67-2.41.98-3.57.98-2.28 0-4.51-1.16-7.28-3.13";

const bgOf = (tone: MarkTone, color?: string) =>
  tone === "lime"
    ? GOLD_CSS
    : tone === "unit" && color
      ? `linear-gradient(96deg, ${color}, ${alpha(color, 70)})`
      : "currentColor";

/* ------------------------------------------------------------------ símbolo */

export function ItaquiGlyph({
  size = 22, tone = "lime", color, animate = false,
}: { size?: number; tone?: MarkTone; color?: string; animate?: boolean }) {
  const w = (19 / 23) * size;
  const id = `glyph-${tone}-${(color ?? "g").replace("#", "")}`;
  return (
    <svg
      width={w} height={size} viewBox="0 0 19 23" fill="none" role="img" aria-label="Grupo Itaqui"
      className={animate ? "transition-transform duration-700 hover:rotate-[8deg]" : undefined}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F2FFD4" />
          <stop offset="46%" stopColor="var(--color-lime)" />
          <stop offset="100%" stopColor="#7FA524" />
        </linearGradient>
      </defs>
      <path d={GLYPH_PATH} fill={tone === "lime" ? `url(#${id})` : tone === "unit" ? (color ?? "currentColor") : "currentColor"} />
    </svg>
  );
}

/* ------------------------------------------------------------------ logotipo do grupo */

export function ItaquiMark({
  height = 22, tone = "lime", color,
}: { height?: number; tone?: MarkTone; color?: string }) {
  const w = (168 / 64) * height;
  const id = `itq-${tone}-${(color ?? "g").replace("#", "")}`;
  return (
    <svg width={w} height={height} viewBox="0 0 168 64" fill="none" role="img" aria-label="Grupo Itaqui">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F2FFD4" />
          <stop offset="46%" stopColor="var(--color-lime)" />
          <stop offset="100%" stopColor="#7FA524" />
        </linearGradient>
      </defs>
      <path d={ITAQUI_PATH} fill={tone === "lime" ? `url(#${id})` : tone === "unit" ? (color ?? "currentColor") : "currentColor"} />
    </svg>
  );
}

/* ------------------------------------------------------------------ lockups das unidades */

/** Prefixo "it" em peso forte + nome em peso leve — mesma lógica das marcas originais. */
function Lockup({
  strong, light, height, tone, color, glyph,
}: {
  strong: string; light: string; height: number; tone: MarkTone; color?: string; glyph?: boolean;
}) {
  return (
    <span className="inline-flex items-center" style={{ gap: height * 0.36 }}>
      {glyph && <ItaquiGlyph size={height * 1.18} tone={tone} color={color} />}
      <span
        style={{
          fontSize: height,
          lineHeight: 1,
          letterSpacing: "-0.022em",
          background: bgOf(tone, color),
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
          whiteSpace: "nowrap",
        }}
      >
        <span style={{ fontWeight: 700 }}>{strong}</span>
        <span style={{ fontWeight: 300, marginLeft: height * 0.13 }}>{light}</span>
      </span>
    </span>
  );
}

/** Qualificador acima do logotipo "itaqui" original — padrão do Distrito. */
function QualifiedMark({
  qualifier, height, tone, color, glyph,
}: { qualifier: string; height: number; tone: MarkTone; color?: string; glyph?: boolean }) {
  return (
    <span className="inline-flex items-center" style={{ gap: height * 0.34 }}>
      {glyph && <ItaquiGlyph size={height * 2} tone={tone} color={color} />}
      <span className="inline-flex flex-col" style={{ gap: height * 0.18 }}>
        <span
          style={{
            fontSize: height * 0.6,
            fontWeight: 400,
            letterSpacing: "0.03em",
            lineHeight: 1,
            background: bgOf(tone, color),
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          {qualifier}
        </span>
        <ItaquiMark height={height * 1.06} tone={tone} color={color} />
      </span>
    </span>
  );
}

export function ForumMark(p: { height?: number; tone?: MarkTone; color?: string; glyph?: boolean }) {
  return <Lockup strong="it" light="forum" height={p.height ?? 20} tone={p.tone ?? "lime"} color={p.color ?? "var(--color-lime)"} glyph={p.glyph} />;
}

export function InvestMark(p: { height?: number; tone?: MarkTone; color?: string; glyph?: boolean }) {
  return <Lockup strong="it" light="invest" height={p.height ?? 20} tone={p.tone ?? "lime"} color={p.color ?? "var(--color-invest)"} glyph={p.glyph} />;
}

export function DistritoMark(p: { height?: number; tone?: MarkTone; color?: string; glyph?: boolean }) {
  return <QualifiedMark qualifier="distrito" height={p.height ?? 15} tone={p.tone ?? "lime"} color={p.color ?? "var(--color-up)"} glyph={p.glyph} />;
}

export function InstitutoMark(p: { height?: number; tone?: MarkTone; color?: string; glyph?: boolean }) {
  return <QualifiedMark qualifier="instituto" height={p.height ?? 15} tone={p.tone ?? "lime"} color={p.color ?? "var(--color-instituto)"} glyph={p.glyph} />;
}

/* ------------------------------------------------------------------ seletor por unidade */

export function UnitMark({
  unit, height = 20, tone = "lime", color, glyph = false,
}: { unit: UnitId; height?: number; tone?: MarkTone; color?: string; glyph?: boolean }) {
  switch (unit) {
    case "forum": return <ForumMark height={height} tone={tone} color={color} glyph={glyph} />;
    case "instituto": return <InstitutoMark height={height * 0.78} tone={tone} color={color} glyph={glyph} />;
    case "distrito": return <DistritoMark height={height * 0.78} tone={tone} color={color} glyph={glyph} />;
    default: return <InvestMark height={height} tone={tone} color={color} glyph={glyph} />;
  }
}
