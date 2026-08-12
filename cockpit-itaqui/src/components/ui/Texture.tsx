"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

/**
 * Textura ambiente com parallax suave — dá profundidade sem competir com o dado.
 */
export function Texture({
  src, side = "right", size = 460, opacity = 0.32, blend = "screen", parallax = true,
  /**
   * As texturas foram geradas na paleta antiga, em dourado. Em vez de refazer
   * os arquivos, o matiz é girado para o verde-limão da marca — resultado
   * idêntico, sem novo download.
   */
  tint = "hue-rotate(46deg) saturate(126%) brightness(104%)",
}: {
  src: string;
  side?: "left" | "right";
  size?: number;
  opacity?: number;
  blend?: "screen" | "lighten" | "normal";
  parallax?: boolean;
  tint?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!parallax) return;
    const el = ref.current;
    if (!el) return;
    const parent = el.parentElement;
    if (!parent) return;
    const move = (e: MouseEvent) => {
      const r = parent.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width - 0.5) * 18;
      const y = ((e.clientY - r.top) / r.height - 0.5) * 12;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };
    const reset = () => { el.style.transform = "translate3d(0,0,0)"; };
    parent.addEventListener("mousemove", move);
    parent.addEventListener("mouseleave", reset);
    return () => { parent.removeEventListener("mousemove", move); parent.removeEventListener("mouseleave", reset); };
  }, [parallax]);

  /* O tipo de mixBlendMode no React é uma união fechada dos modos de mistura e
     não admite var(). O valor sai daqui como string simples e só então é
     estreitado, que é o jeito honesto de dizer "o navegador resolve isto". */
  const blendValue: string = `var(--texture-blend, ${blend})`;

  return (
    <div
      ref={ref}
      aria-hidden
      className="absolute pointer-events-none floaty"
      style={{
        [side]: -size * 0.16,
        top: "50%",
        marginTop: -size * 0.34,
        width: size,
        height: size * 0.58,
        /* screen sobre fundo claro devolve branco puro — era isso que lavava o
           card no tema claro. O modo de mistura e a força passam a vir do tema:
           clareia no escuro, escurece de leve no claro. O prop `blend` continua
           valendo como intenção, mas quem decide é a variável. */
        opacity: `calc(${opacity} * var(--texture-scale, 1))`,
        filter: tint,
        mixBlendMode: blendValue as React.CSSProperties["mixBlendMode"],
        maskImage: "radial-gradient(closest-side, #000 42%, transparent 78%)",
        WebkitMaskImage: "radial-gradient(closest-side, #000 42%, transparent 78%)",
        transition: "transform 700ms cubic-bezier(.2,.7,.3,1)",
      } as React.CSSProperties}
    >
      <Image src={src} alt="" fill sizes="480px" style={{ objectFit: "contain" }} priority={false} />
    </div>
  );
}
