"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

/**
 * Textura ambiente com parallax suave — dá profundidade sem competir com o dado.
 */
export function Texture({
  src, side = "right", size = 460, opacity = 0.32, blend = "screen", parallax = true,
}: {
  src: string;
  side?: "left" | "right";
  size?: number;
  opacity?: number;
  blend?: "screen" | "lighten" | "normal";
  parallax?: boolean;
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
        opacity,
        mixBlendMode: blend,
        maskImage: "radial-gradient(closest-side, #000 42%, transparent 78%)",
        WebkitMaskImage: "radial-gradient(closest-side, #000 42%, transparent 78%)",
        transition: "transform 700ms cubic-bezier(.2,.7,.3,1)",
      } as React.CSSProperties}
    >
      <Image src={src} alt="" fill sizes="480px" style={{ objectFit: "contain" }} priority={false} />
    </div>
  );
}
