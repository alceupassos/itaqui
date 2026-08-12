"use client";

/**
 * Ilustração de ambiente.
 *
 * Duas peças, ambas vetoriais e desenhadas com as mesmas curvas do símbolo do
 * grupo: no topo, uma forma polimórfica que lembra o dossel da mata; no rodapé,
 * uma malha topográfica, referência ao território do Distrito.
 *
 * São vetores e não imagens por três razões: acompanham o tema claro/escuro sem
 * segunda versão, não custam download, e nunca ficam borradas. O movimento é
 * respiração — 19 e 27 segundos por ciclo — para dar vida sem puxar o olho para
 * longe do dado. O botão de stickers desliga a camada inteira.
 */
export function Ambient() {
  return (
    <div className="app-ambient" aria-hidden>
      {/* dossel — topo */}
      <svg
        className="absolute breathe"
        style={{ top: "-14%", right: "-8%", width: "min(1120px, 82vw)", height: "auto" }}
        viewBox="0 0 900 640"
        fill="none"
      >
        <defs>
          <radialGradient id="amb-canopy" cx="52%" cy="34%" r="66%">
            <stop offset="0%" stopColor="var(--color-lime)" stopOpacity="0.30" />
            <stop offset="46%" stopColor="var(--color-lime)" stopOpacity="0.09" />
            <stop offset="100%" stopColor="var(--color-lime)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="amb-leaf" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--color-lime)" stopOpacity="0.20" />
            <stop offset="100%" stopColor="var(--color-teal)" stopOpacity="0.05" />
          </linearGradient>
          <filter id="amb-soft" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="26" />
          </filter>
        </defs>

        <ellipse cx="470" cy="250" rx="400" ry="270" fill="url(#amb-canopy)" filter="url(#amb-soft)" />

        {/* folhas polimórficas — cada uma é a mesma curva, girada e escalada */}
        {LEAVES.map((l, i) => (
          <path
            key={i}
            d={LEAF}
            fill="url(#amb-leaf)"
            stroke="var(--color-lime)"
            strokeOpacity={0.13}
            strokeWidth={1.1}
            transform={`translate(${l.x} ${l.y}) rotate(${l.r}) scale(${l.s})`}
          />
        ))}
      </svg>

      {/* malha topográfica — rodapé */}
      <svg
        className="absolute breathe-slow"
        style={{ bottom: "-18%", left: "-10%", width: "min(1280px, 96vw)", height: "auto" }}
        viewBox="0 0 1200 420"
        fill="none"
      >
        <defs>
          <linearGradient id="amb-topo" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-lime)" stopOpacity="0.20" />
            <stop offset="100%" stopColor="var(--color-lime)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {RINGS.map((k) => (
          <path
            key={k}
            d={topoRing(k)}
            stroke="url(#amb-topo)"
            strokeWidth={1}
            fill="none"
          />
        ))}
      </svg>
    </div>
  );
}

/** Curva única de folha — todas as peças do dossel são esta forma transformada. */
const LEAF =
  "M0 0 C34 -46 96 -62 148 -40 C118 14 58 34 0 0 Z";

const LEAVES = [
  { x: 258, y: 214, r: -18, s: 1.5 },
  { x: 372, y: 138, r: 24, s: 1.15 },
  { x: 520, y: 200, r: -42, s: 1.34 },
  { x: 604, y: 296, r: 12, s: 0.94 },
  { x: 434, y: 322, r: 62, s: 1.08 },
  { x: 690, y: 174, r: -8, s: 0.8 },
  { x: 316, y: 372, r: -66, s: 0.72 },
  { x: 566, y: 96, r: 44, s: 0.66 },
];

const RINGS = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/**
 * Curvas de nível: mesma senoide com amplitude e fase deslocadas por anel.
 * Determinístico — não usa aleatoriedade, então servidor e cliente desenham
 * exatamente a mesma coisa e não há divergência de hidratação.
 */
function topoRing(k: number): string {
  const base = 118 + k * 34;
  const amp = 40 - k * 2.6;
  const phase = k * 0.62;
  const pts: string[] = [];
  for (let x = 0; x <= 1200; x += 40) {
    const t = x / 190;
    const y = base + Math.sin(t + phase) * amp + Math.sin(t * 2.3 + phase * 1.7) * (amp * 0.34);
    pts.push(`${x} ${y.toFixed(1)}`);
  }
  return `M${pts[0]} ` + pts.slice(1).map((p) => `L${p}`).join(" ");
}
