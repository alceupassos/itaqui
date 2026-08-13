"use client";

import { useEffect, useMemo, useState } from "react";
import { fmtCompact, fmtPctAbs } from "@/lib/format";
import { alpha } from "@/lib/theme";

/**
 * Participação de cada unidade na receita do grupo, em pizza.
 *
 * A pizza é a forma que o olho lê como parte-do-todo sem precisar de rótulo —
 * e é por isso que ela funciona aqui, onde a pergunta é "quanto do grupo é
 * cada empresa" e não "quanto cada uma cresceu".
 *
 * Ela desenha em varredura: as fatias aparecem no sentido horário, uma após a
 * outra, como quem preenche um relógio. Não é enfeite — a ordem da animação é
 * a ordem de tamanho, então o olho encontra a maior antes de o desenho
 * terminar.
 */

export interface CompositionItem {
  id: string;
  label: string;
  short: string;
  value: number;
  growth: number;
}

const UNIT_VAR: Record<string, string> = {
  forum: "var(--color-forum)",
  instituto: "var(--color-instituto)",
  distrito: "var(--color-distrito)",
  invest: "var(--color-invest)",
};
const colorOf = (id: string) => UNIT_VAR[id] ?? "var(--color-lime)";

const R = 78;          // raio da fatia
const FURO = 46;       // furo central: dá lugar ao total sem virar rosca fina
const CX = 96;
const TAU = Math.PI * 2;

/** Ponto na circunferência a partir do ângulo, com 12h como zero. */
function ponto(ang: number, raio: number) {
  const a = ang - Math.PI / 2;
  return [CX + Math.cos(a) * raio, CX + Math.sin(a) * raio];
}

/** Caminho de uma fatia com furo — dois arcos e duas retas. */
function fatia(de: number, ate: number, raio: number, furo: number) {
  const grande = ate - de > Math.PI ? 1 : 0;
  const [x1, y1] = ponto(de, raio);
  const [x2, y2] = ponto(ate, raio);
  const [x3, y3] = ponto(ate, furo);
  const [x4, y4] = ponto(de, furo);
  return `M${x1},${y1} A${raio},${raio} 0 ${grande} 1 ${x2},${y2} L${x3},${y3} A${furo},${furo} 0 ${grande} 0 ${x4},${y4} Z`;
}

export function GroupComposition({
  items, total, caption,
}: { items: CompositionItem[]; total: number; caption: string }) {
  const [aberto, setAberto] = useState(0);   // 0 a 1 — quanto da pizza já desenhou
  const [hover, setHover] = useState<string | null>(null);

  const sorted = useMemo(() => [...items].sort((a, b) => b.value - a.value), [items]);
  const safeTotal = total > 0 ? total : 1;

  /* Varredura em requestAnimationFrame, não em transição de CSS: um arco de
     SVG não interpola sozinho, porque o caminho inteiro muda a cada quadro. */
  useEffect(() => {
    let frame = 0;
    let inicio = 0;
    const dura = 900;
    const passo = (t: number) => {
      if (!inicio) inicio = t;
      const p = Math.min(1, (t - inicio) / dura);
      // desaceleração no fim, para a última fatia assentar em vez de bater
      setAberto(1 - Math.pow(1 - p, 3));
      if (p < 1) frame = requestAnimationFrame(passo);
    };
    frame = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(frame);
  }, [items, total]);

  // ângulos acumulados de cada fatia
  const fatias = useMemo(() => {
    let acc = 0;
    return sorted.map((it) => {
      const parte = (it.value / safeTotal) * TAU;
      const de = acc;
      acc += parte;
      return { it, de, ate: acc, share: (it.value / safeTotal) * 100 };
    });
  }, [sorted, safeTotal]);

  const destaque = hover ? fatias.find((f) => f.it.id === hover) : null;

  return (
    <div data-help="Composição do grupo|Quanto da receita do grupo vem de cada unidade na janela escolhida. A pizza soma sempre 100%: serve para ver dependência e desequilíbrio, não crescimento. A variação ao lado de cada linha é contra a janela anterior — é ali que aparece quem está puxando e quem está segurando o grupo.">
      <div className="flex items-center justify-center py-1">
        <svg width="192" height="192" viewBox="0 0 192 192" onMouseLeave={() => setHover(null)}>
          {/* trilho do furo, para a pizza não flutuar no vazio */}
          <circle cx={CX} cy={CX} r={(R + FURO) / 2} fill="none" stroke="var(--well-a)" strokeWidth={R - FURO} />

          {fatias.map(({ it, de, ate, share }) => {
            const fim = Math.min(ate, TAU * aberto);
            if (fim <= de) return null;
            const ativa = hover === it.id;
            const apagada = hover !== null && !ativa;
            return (
              <path
                key={it.id}
                d={fatia(de, fim, ativa ? R + 5 : R, FURO)}
                fill={colorOf(it.id)}
                opacity={apagada ? 0.32 : 1}
                onMouseEnter={() => setHover(it.id)}
                style={{
                  transition: "opacity 240ms ease",
                  filter: ativa ? `drop-shadow(0 4px 14px ${alpha(colorOf(it.id), 55)})` : undefined,
                  cursor: "default",
                }}
              />
            );
          })}

          {/* Centro: total, ou a fatia sob o mouse.
              O furo tem 92px de diâmetro. "R$ 87,3 mi" a 19px passa disso e
              vaza por cima da pizza — por isso o corpo cai para 16px, a linha
              de baixo encurta e as duas ganham respiro entre si. O texto do
              rodapé também sai daqui: legenda longa não cabe em furo. */}
          <text x={CX} y={CX - 3} textAnchor="middle" className="tnum"
            style={{ fill: destaque ? colorOf(destaque.it.id) : "var(--color-ink)", fontSize: 16, fontWeight: 600 }}>
            {destaque ? `${destaque.share.toFixed(1)}%` : fmtCompact(total)}
          </text>
          <text x={CX} y={CX + 13} textAnchor="middle"
            style={{ fill: "var(--color-ink-3)", fontSize: 8, letterSpacing: "0.12em" }}>
            {destaque ? destaque.it.short : "TOTAL"}
          </text>
        </svg>
      </div>

      {/* a janela em vigor vive fora do furo, onde há largura para ela */}
      <div className="text-center text-[10px] text-ink-4 tnum -mt-1">{caption}</div>

      {/* ---------------------------------------------------------- legenda */}
      <div className="mt-3 space-y-px">
        {fatias.map(({ it, share }, i) => {
          const ativa = hover === it.id;
          return (
            <div
              key={it.id}
              onMouseEnter={() => setHover(it.id)}
              onMouseLeave={() => setHover(null)}
              className="flex items-center gap-2.5 px-2 py-2 rounded-[9px] transition-colors"
              style={{
                background: ativa ? "var(--hover)" : "transparent",
                animation: `countUp 520ms cubic-bezier(.16,.84,.28,1) ${300 + i * 70}ms both`,
              }}
            >
              <span
                className="w-[8px] h-[8px] rounded-full shrink-0 transition-transform"
                style={{ background: colorOf(it.id), transform: ativa ? "scale(1.5)" : "none" }}
              />
              <span className="flex-1 min-w-0 text-[11.5px] text-ink-2 truncate">{it.label}</span>
              <span className="text-[11px] text-ink-3 tnum">{fmtCompact(it.value)}</span>
              <span className="text-[12.5px] font-semibold text-ink tnum w-[52px] text-right">
                {share.toFixed(1)}%
              </span>
              <span
                className="text-[10.5px] font-semibold tnum w-[52px] text-right"
                style={{ color: it.growth >= 0 ? "var(--color-up)" : "var(--color-down)" }}
              >
                {it.growth >= 0 ? "▲" : "▼"} {fmtPctAbs(Math.abs(it.growth))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
