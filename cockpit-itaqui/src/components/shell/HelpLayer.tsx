"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useScope } from "./ScopeContext";

/**
 * Modo explicativo.
 *
 * Com o "?" aceso, passar o mouse sobre qualquer peça marcada abre um modal
 * curto dizendo o que ela é e por que está na tela. Fora desse modo o cockpit
 * não mostra nada disso — quem usa todo dia não precisa de legenda, e dica que
 * aparece sozinha vira ruído na terceira vez.
 *
 * A marcação vive no próprio elemento, em `data-help="Título|Explicação"`.
 * Ficar junto do componente é deliberado: lista central de textos desatualiza
 * no primeiro refactor, porque ninguém lembra de abrir o outro arquivo.
 *
 * Duas decisões de implementação que não são detalhe:
 *
 * 1. Tudo sai em portal no `body`. `position: fixed` deixa de ser relativo à
 *    viewport quando qualquer ancestral tem `filter`, `backdrop-filter` ou
 *    `transform` — e a classe `.surface`, que envolve metade do cockpit, usa
 *    `backdrop-filter`. Sem o portal o painel se ancorava no card em vez da
 *    tela, esticava a página e empurrava o conteúdo para baixo.
 *
 * 2. O alvo é guardado por identidade de elemento. `mouseover` borbulha de
 *    cada descendente, então mexer o mouse dentro de um mesmo card dispara
 *    dezenas de eventos por segundo; recriar o estado a cada um remontava o
 *    painel e produzia a piscada.
 */

const PANEL_W = 330;
const GAP = 12;

export function HelpLayer() {
  const { help, toggleHelp } = useScope();
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const currentEl = useRef<HTMLElement | null>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!help) {
      currentEl.current = null;
      setEl(null);
      return;
    }

    const onOver = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest?.("[data-help]") as HTMLElement | null;
      // só reage quando o alvo muda de fato — senão o painel remonta a cada pixel
      if (target === currentEl.current) return;
      currentEl.current = target;
      setEl(target);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") toggleHelp(); };

    document.addEventListener("mouseover", onOver);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("keydown", onKey);
    };
  }, [help, toggleHelp]);

  if (!help || !mounted) return null;

  return createPortal(
    <>
      <div
        style={{ position: "fixed", left: 0, right: 0, bottom: 20, zIndex: 90, display: "flex", justifyContent: "center", pointerEvents: "none" }}
      >
        <div
          className="surface px-4 py-2.5 flex items-center gap-3"
          style={{ borderColor: "rgb(var(--accent-rgb) / .45)", pointerEvents: "auto" }}
        >
          <span className="text-[11.5px] text-ink-2">
            Modo explicativo — passe o mouse sobre qualquer elemento.
          </span>
          <button
            onClick={toggleHelp}
            className="text-[10px] font-semibold uppercase tracking-[0.16em] px-2.5 py-1 rounded-[8px]"
            style={{ background: "linear-gradient(180deg,#E8FFA8,#A6DC49)", color: "#0C1A08" }}
          >
            Sair · Esc
          </button>
        </div>
      </div>

      {el && <HelpPanel el={el} />}
    </>,
    document.body,
  );
}

function HelpPanel({ el }: { el: HTMLElement }) {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const raw = el.getAttribute("data-help") ?? "";
  const [title, ...rest] = raw.split("|");
  const body = rest.join("|").trim();

  /**
   * A posição é recalculada a cada rolagem, não descartada.
   *
   * Antes o painel era apagado no primeiro evento de scroll. Numa tela alta
   * isso significava que os cards de baixo praticamente nunca conseguiam
   * mostrar explicação: bastava o gesto de rolar até eles para o painel sumir.
   * Agora ele acompanha o elemento — e como `getBoundingClientRect` já é
   * relativo à viewport, seguir é mais barato do que recriar.
   */
  useLayoutEffect(() => {
    let frame = 0;
    const place = () => {
      const r = el.getBoundingClientRect();
      const h = ref.current?.offsetHeight ?? 150;
      const openDown = window.innerHeight - r.bottom > h + GAP * 2;
      setPos({
        top: openDown ? r.bottom + GAP : Math.max(GAP, r.top - h - GAP),
        left: Math.min(
          Math.max(GAP, r.left + r.width / 2 - PANEL_W / 2),
          window.innerWidth - PANEL_W - GAP,
        ),
      });
    };
    const onMove = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    };
    place();
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [el]);

  return (
    <div
      ref={ref}
      className="surface filament p-4"
      style={{
        position: "fixed",
        zIndex: 91,
        width: PANEL_W,
        top: pos?.top ?? -9999,
        left: pos?.left ?? -9999,
        opacity: pos ? 1 : 0,
        transition: "opacity 160ms ease",
        pointerEvents: "none",
      }}
    >
      <div className="text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-4 mb-1.5">
        O que é isto
      </div>
      <div className="text-[13px] font-semibold text-ink leading-snug mb-1.5">{title.trim()}</div>
      <div className="text-[11.5px] text-ink-2 leading-relaxed">{body}</div>
    </div>
  );
}
