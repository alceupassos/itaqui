import { ItaquiGlyph, ItaquiMark } from "./Marks";

export function Logo({ size = 38 }: { size?: number }) {
  return (
    <div className="flex items-center gap-3.5 select-none group">
      <span
        className="relative grid place-items-center shrink-0 transition-transform duration-500 group-hover:scale-105"
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.32,
          border: "1px solid rgba(209, 249, 92,.28)",
          background: "radial-gradient(circle at 34% 26%, rgba(209, 249, 92,.14), rgba(0,0,0,.5))",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,.10), 0 0 20px -8px rgba(209, 249, 92,.9)",
        }}
      >
        <ItaquiGlyph size={size * 0.56} animate />
      </span>
      <div className="leading-none">
        <ItaquiMark height={22} />
        <div className="text-[8.5px] font-semibold tracking-[0.30em] text-lime/70 mt-[5px]">COCKPIT DO CEO</div>
      </div>
    </div>
  );
}
