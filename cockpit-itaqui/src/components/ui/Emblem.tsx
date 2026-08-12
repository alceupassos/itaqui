"use client";

import Image from "next/image";
import type { UnitId } from "@/lib/types";
import { alpha } from "@/lib/theme";

const SRC: Record<UnitId, string> = {
  forum: "/textures/emblem-forum.png",
  instituto: "/textures/emblem-instituto.png",
  distrito: "/textures/emblem-distrito.png",
  invest: "/textures/emblem-invest.png",
};

/** Emblema tridimensional da unidade — recorte circular com halo na cor da marca. */
export function Emblem({ unit, size = 34, color, glow = true }: { unit: UnitId; size?: number; color: string; glow?: boolean }) {
  return (
    <span
      className="relative shrink-0 inline-block overflow-hidden transition-transform duration-500 hover:scale-105"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        border: `1px solid ${alpha(color, 23)}`,
        background: `radial-gradient(circle at 34% 26%, ${alpha(color, 10)}, rgba(0,0,0,.55))`,
        boxShadow: glow ? `inset 0 1px 0 rgba(255,255,255,.10), 0 0 ${size * 0.5}px -${size * 0.22}px ${color}` : undefined,
      }}
    >
      {/* O relevo dos emblemas vem do bitmap; a cor, não. A imagem é reduzida a
          luminância e recebe o matiz da unidade por cima — assim as quatro
          marcas ficam na mesma família verde sem refazer os arquivos. */}
      <Image
        src={SRC[unit]}
        alt=""
        fill
        sizes={`${size * 2}px`}
        style={{ objectFit: "cover", transform: "scale(1.28)", filter: "grayscale(1) contrast(112%) brightness(108%)" }}
        priority={false}
      />
      <span
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        style={{ background: color, mixBlendMode: "color" }}
      />
      <span
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        style={{ background: `radial-gradient(circle at 34% 26%, ${alpha(color, 18)}, transparent 68%)` }}
      />
    </span>
  );
}
