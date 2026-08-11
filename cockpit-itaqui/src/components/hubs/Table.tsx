"use client";

import type { ReactNode } from "react";

export interface Col<T> {
  key: string;
  head: string;
  align?: "left" | "right" | "center";
  width?: string;
  render: (row: T, i: number) => ReactNode;
}

export function DataTable<T>({
  cols, rows, maxHeight = 460, rowKey,
}: { cols: Col<T>[]; rows: T[]; maxHeight?: number; rowKey: (r: T, i: number) => string }) {
  return (
    <div className="overflow-auto -mx-1 px-1" style={{ maxHeight }}>
      <table className="w-full text-[12px]">
        <thead className="sticky top-0 z-10">
          <tr>
            {cols.map((c) => (
              <th
                key={c.key}
                className={`text-[9.5px] font-semibold uppercase tracking-[0.16em] text-ink-3 pb-2.5 pt-1 whitespace-nowrap ${
                  c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left"
                }`}
                style={{ width: c.width, background: "linear-gradient(180deg, var(--fade) 70%, transparent)" }}
              >
                {c.head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={rowKey(r, i)} className="border-t border-line hover:bg-white/[0.028] transition-colors group">
              {cols.map((c) => (
                <td
                  key={c.key}
                  className={`py-2.5 ${c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left"}`}
                >
                  {c.render(r, i)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
