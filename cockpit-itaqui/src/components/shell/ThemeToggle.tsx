"use client";

import { useEffect, useState } from "react";

export type Theme = "dark" | "light";
const KEY = "itq-theme";

/** Aplica o tema antes da primeira pintura, evitando piscada. */
export const themeScript = `(function(){try{var t=localStorage.getItem("${KEY}")||"dark";document.documentElement.setAttribute("data-theme",t);}catch(e){document.documentElement.setAttribute("data-theme","dark");}})();`;

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const saved = (localStorage.getItem(KEY) as Theme) || "dark";
    setTheme(saved);
    document.documentElement.setAttribute("data-theme", saved);
  }, []);

  function apply(next: Theme) {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem(KEY, next); } catch {}
  }

  return (
    <div
      className="chip flex items-center p-1 relative"
      role="group"
      aria-label="Alternar entre tema claro e escuro"
      data-help="Tema claro e escuro|Troca a paleta inteira. No claro o limão da marca vira verde escuro, porque limão puro sobre fundo branco é ausência de informação. Nenhum número muda — só a leitura."
      style={{ borderRadius: 999 }}
    >
      {/* pastilha deslizante */}
      <span
        aria-hidden
        className="absolute rounded-full transition-transform duration-500"
        style={{
          width: 28, height: 28, top: 4, left: 4,
          transform: `translateX(${theme === "light" ? 28 : 0}px)`,
          background: "linear-gradient(180deg, var(--color-lime-soft), var(--color-lime))",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,.55), 0 6px 14px -8px var(--color-lime)",
          transitionTimingFunction: "cubic-bezier(.2,.8,.3,1)",
        }}
      />
      {(["dark", "light"] as Theme[]).map((t) => (
        <button
          key={t}
          onClick={() => apply(t)}
          aria-pressed={theme === t}
          title={t === "dark" ? "Tema escuro" : "Tema claro"}
          className="relative z-10 w-7 h-7 grid place-items-center transition-colors duration-300"
          style={{ color: theme === t ? "var(--on-lime)" : "var(--color-ink-3)" }}
        >
          {t === "dark" ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20.5 14.5A8.5 8.5 0 019.5 3.5a8.5 8.5 0 1011 11z" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
            </svg>
          )}
        </button>
      ))}
    </div>
  );
}
