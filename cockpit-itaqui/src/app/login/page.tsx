"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ItaquiGlyph, ItaquiMark } from "@/components/shell/Marks";

type Step = "credentials" | "totp";

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [digits, setDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [capsLock, setCapsLock] = useState(false);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);

  /* contagem regressiva do desafio / bloqueio */
  useEffect(() => {
    if (countdown <= 0) return;
    const t = setInterval(() => setCountdown((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(t);
  }, [countdown]);

  useEffect(() => {
    if (step === "totp") boxes.current[0]?.focus();
  }, [step]);

  /* o vídeo é decorativo: se o navegador bloquear autoplay, o gradiente assume */
  useEffect(() => {
    videoRef.current?.play().catch(() => {});
  }, []);

  async function submitCredentials(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.retryAfter) setCountdown(json.retryAfter);
        setError(json.debug ? `${json.error} (${json.debug})` : json.error ?? "Não foi possível entrar.");
        return;
      }
      setPassword("");
      setCountdown(json.expiresIn ?? 300);
      setStep("totp");
    } catch {
      setError("Falha de comunicação com o servidor.");
    } finally {
      setBusy(false);
    }
  }

  async function submitTotp(code: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ code }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.restart) {
          setStep("credentials");
          setDigits(["", "", "", "", "", ""]);
        } else {
          setDigits(["", "", "", "", "", ""]);
          boxes.current[0]?.focus();
        }
        if (json.retryAfter) setCountdown(json.retryAfter);
        setError(json.error ?? "Código inválido.");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Falha de comunicação com o servidor.");
    } finally {
      setBusy(false);
    }
  }

  function onDigit(i: number, v: string) {
    const only = v.replace(/\D/g, "");
    if (!only && v !== "") return;
    const next = [...digits];
    if (only.length > 1) {
      // colagem do código inteiro
      const chars = only.slice(0, 6).split("");
      for (let k = 0; k < 6; k++) next[k] = chars[k] ?? "";
      setDigits(next);
      if (next.every(Boolean)) submitTotp(next.join(""));
      else boxes.current[Math.min(chars.length, 5)]?.focus();
      return;
    }
    next[i] = only;
    setDigits(next);
    if (only && i < 5) boxes.current[i + 1]?.focus();
    if (next.every(Boolean)) submitTotp(next.join(""));
  }

  function onDigitKey(i: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[i] && i > 0) boxes.current[i - 1]?.focus();
    if (e.key === "ArrowLeft" && i > 0) boxes.current[i - 1]?.focus();
    if (e.key === "ArrowRight" && i < 5) boxes.current[i + 1]?.focus();
  }

  const mmss = `${String(Math.floor(countdown / 60)).padStart(2, "0")}:${String(countdown % 60).padStart(2, "0")}`;

  return (
    <div className="fixed inset-0 overflow-hidden" style={{ background: "var(--color-void)" }}>
      {/* vídeo em loop */}
      <video
        ref={videoRef}
        className="absolute inset-0 w-full h-full object-cover"
        style={{ opacity: "var(--login-video)" as unknown as number, filter: "saturate(108%) contrast(106%)" }}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden
        poster="/textures/hero-lime.png"
      >
        <source src="/video/login-loop.mp4" type="video/mp4" />
      </video>

      {/* camadas de acabamento */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(1100px 700px at 50% 50%, transparent 8%, var(--login-veil) 52%, var(--color-void) 88%), linear-gradient(180deg, var(--login-veil), transparent 30%, transparent 68%, var(--login-veil))",
        }}
      />
      <div className="app-grain" style={{ opacity: 0.22 }} />

      {/* conteúdo */}
      <div className="relative z-10 h-full grid place-items-center px-5 overflow-auto py-10">
        <div className="w-full max-w-[416px] animate-rise">
          <div className="flex flex-col items-center mb-9">
            <span
              className="grid place-items-center mb-5 floaty"
              style={{
                width: 62,
                height: 62,
                borderRadius: 20,
                border: "1px solid rgba(209, 249, 92,.30)",
                background: "radial-gradient(circle at 34% 26%, rgba(209, 249, 92,.16), rgba(0,0,0,.55))",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,.12), 0 0 44px -12px rgba(209, 249, 92,.85)",
              }}
            >
              <ItaquiGlyph size={30} />
            </span>
            <ItaquiMark height={26} />
            <div className="text-[9px] font-semibold tracking-[0.34em] text-lime/70 mt-3">
              COCKPIT DO CEO
            </div>
          </div>

          <div className="surface p-7">
            {/* passos */}
            <div className="flex items-center gap-3 mb-7">
              <StepDot active={step === "credentials"} done={step === "totp"} label="Credenciais" />
              <span className="flex-1 h-[1px]" style={{ background: step === "totp" ? "rgba(209, 249, 92,.5)" : "rgba(255,255,255,.08)" }} />
              <StepDot active={step === "totp"} done={false} label="Verificação" />
            </div>

            {step === "credentials" ? (
              <form onSubmit={submitCredentials} noValidate>
                <h1 className="text-[19px] font-semibold text-ink mb-1.5 tracking-tight">Acesso restrito</h1>
                <p className="text-[12px] text-ink-3 mb-6 leading-relaxed">
                  Este painel contém informação financeira consolidada das quatro unidades do grupo.
                </p>

                <Field label="E-mail corporativo">
                  <input
                    type="email"
                    name="email"
                    autoComplete="username"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-transparent outline-none text-[13.5px] text-ink placeholder:text-ink-4"
                    placeholder="nome@grupoitaqui.com.br"
                  />
                </Field>

                <Field label="Senha" hint={capsLock ? "Caps Lock ativado" : undefined}>
                  <input
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    required
                    maxLength={256}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyUp={(e) => setCapsLock(e.getModifierState?.("CapsLock") ?? false)}
                    className="w-full bg-transparent outline-none text-[13.5px] text-ink placeholder:text-ink-4"
                    placeholder="••••••••••••"
                  />
                </Field>

                {error && <ErrorBox message={error} countdown={countdown} />}

                <SubmitButton busy={busy} disabled={!email || !password || countdown > 0}>
                  {countdown > 0 ? `Aguarde ${mmss}` : "Continuar"}
                </SubmitButton>
              </form>
            ) : (
              <div>
                <h1 className="text-[19px] font-semibold text-ink mb-1.5 tracking-tight">Segundo fator</h1>
                <p className="text-[12px] text-ink-3 mb-6 leading-relaxed">
                  Digite o código de seis dígitos gerado pelo seu aplicativo autenticador.
                </p>

                <div className="flex justify-between gap-2 mb-5">
                  {digits.map((dg, i) => (
                    <input
                      key={i}
                      ref={(el) => { boxes.current[i] = el; }}
                      value={dg}
                      onChange={(e) => onDigit(i, e.target.value)}
                      onKeyDown={(e) => onDigitKey(i, e)}
                      inputMode="numeric"
                      autoComplete={i === 0 ? "one-time-code" : "off"}
                      maxLength={6}
                      aria-label={`Dígito ${i + 1}`}
                      className="inset-well text-center outline-none text-[20px] font-semibold tnum text-ink transition-all focus:ring-1 focus:ring-lime/50"
                      style={{ width: 52, height: 60, caretColor: "var(--color-lime)" }}
                    />
                  ))}
                </div>

                <div className="flex items-center justify-between mb-5 text-[11px]">
                  <span className="text-ink-3">
                    Expira em <span className="tnum text-lime">{mmss}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => { setStep("credentials"); setDigits(["", "", "", "", "", ""]); setError(null); }}
                    className="text-ink-3 hover:text-lime transition-colors"
                  >
                    Usar outra conta
                  </button>
                </div>

                {error && <ErrorBox message={error} countdown={countdown} />}

                <SubmitButton
                  busy={busy}
                  disabled={!digits.every(Boolean)}
                  onClick={() => submitTotp(digits.join(""))}
                >
                  Entrar no cockpit
                </SubmitButton>
              </div>
            )}
          </div>

          <p className="text-center text-[10px] text-ink-4 mt-6 leading-relaxed">
            Acesso monitorado e registrado em trilha de auditoria.
            <br />
            Sessão encerra automaticamente após 8 horas.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ peças */

function StepDot({ active, done, label }: { active: boolean; done: boolean; label: string }) {
  const color = active || done ? "var(--color-lime)" : "#3C5044";
  return (
    <span className="flex items-center gap-2">
      <span
        className={`w-[7px] h-[7px] rounded-full ${active ? "pulse-dot" : ""}`}
        style={{ background: color, boxShadow: active ? `0 0 10px ${color}` : undefined }}
      />
      <span
        className="text-[9px] font-semibold uppercase tracking-[0.18em]"
        style={{ color: active || done ? "var(--color-ink-2)" : "#3C5044" }}
      >
        {label}
      </span>
    </span>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block mb-4">
      <span className="flex items-center justify-between mb-2">
        <span className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-ink-3">{label}</span>
        {hint && <span className="text-[9.5px] text-warn">{hint}</span>}
      </span>
      <span className="inset-well flex items-center px-4 py-3 transition-all focus-within:ring-1 focus-within:ring-lime/40">
        {children}
      </span>
    </label>
  );
}

function ErrorBox({ message, countdown }: { message: string; countdown: number }) {
  return (
    <div
      role="alert"
      className="mb-4 px-4 py-3 rounded-[12px] animate-rise"
      style={{ background: "rgba(224,112,90,.10)", border: "1px solid rgba(224,112,90,.28)" }}
    >
      <div className="text-[12px] text-down leading-relaxed">{message}</div>
      {countdown > 0 && (
        <div className="text-[10.5px] text-ink-4 mt-1.5 tnum">
          Nova tentativa liberada em {countdown}s
        </div>
      )}
    </div>
  );
}

function SubmitButton({
  busy, disabled, children, onClick,
}: { busy: boolean; disabled?: boolean; children: React.ReactNode; onClick?: () => void }) {
  return (
    <button
      type={onClick ? "button" : "submit"}
      onClick={onClick}
      disabled={busy || disabled}
      className="w-full py-3.5 rounded-[13px] text-[12px] font-semibold uppercase tracking-[0.16em] transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:brightness-105 active:scale-[.99]"
      style={{
        background: "linear-gradient(180deg, #E8FFA8, #A6DC49)",
        color: "#0C1A08",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), 0 10px 26px -12px rgba(209, 249, 92,.75)",
      }}
    >
      {busy ? "Verificando…" : children}
    </button>
  );
}
