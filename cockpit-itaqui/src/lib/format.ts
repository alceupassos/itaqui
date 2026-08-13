const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const brlCents = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const num1 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const fmtBRL = (v: number) => brl.format(Math.round(v));
export const fmtBRLCents = (v: number) => brlCents.format(v);
export const fmtNum = (v: number) => num.format(Math.round(v));
export const fmtNum1 = (v: number) => num1.format(v);

export function fmtCompact(v: number): string {
  const a = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (a >= 1_000_000_000) return `${sign}R$ ${num1.format(a / 1_000_000_000)} bi`;
  if (a >= 1_000_000) return `${sign}R$ ${num1.format(a / 1_000_000)} mi`;
  if (a >= 1_000) return `${sign}R$ ${num.format(a / 1_000)} mil`;
  return `${sign}R$ ${num.format(a)}`;
}

export function fmtCompactPlain(v: number): string {
  const a = Math.abs(v);
  const sign = v < 0 ? "-" : "";
  if (a >= 1_000_000_000) return `${sign}${num1.format(a / 1_000_000_000)}bi`;
  if (a >= 1_000_000) return `${sign}${num1.format(a / 1_000_000)}mi`;
  if (a >= 1_000) return `${sign}${num.format(a / 1_000)}k`;
  return `${sign}${num.format(a)}`;
}

export const fmtPct = (v: number, digits = 1) =>
  `${v > 0 ? "+" : ""}${v.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;

/**
 * Percentual, ou um traço quando não há o que medir.
 *
 * `null` não é zero. A taxa de renovação de uma janela sem nenhum vencimento
 * resolvido não é 0% nem 100% — ela não existe, e os dois números têm cara de
 * medição real. O traço é a única saída honesta, e centralizá-lo aqui evita
 * espalhar `?? "—"` por trinta pontos de exibição.
 */
export const fmtPctAbs = (v: number | null | undefined, digits = 1) =>
  v == null
    ? "—"
    : `${v.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;

export const fmtDays = (v: number) => `${num.format(v)} d`;

export function toneOf(v: number, invert = false): "up" | "down" | "flat" {
  const x = invert ? -v : v;
  if (x > 0.15) return "up";
  if (x < -0.15) return "down";
  return "flat";
}
