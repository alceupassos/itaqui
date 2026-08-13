"use client";

import { useMemo, useState } from "react";
import { PageFrame, useScope } from "@/components/shell/AppShell";
import { Surface, PanelHeader, Dots } from "@/components/ui/Surface";
import { Badge, Dot, Meter, SectionTitle, Stat } from "@/components/ui/Bits";
import { ForecastChart } from "@/components/charts/ForecastChart";
import { Gauge } from "@/components/charts/Misc";
import { InsightCard, AlertRow } from "@/components/hubs/InsightCard";
import { Texture } from "@/components/ui/Texture";
import { headline, monthlyBudget, monthlyRevenue, scopeColor, scopeLabel } from "@/lib/analytics";
import { generateAlerts, generateInsights, revenueOutlook, type Severity } from "@/lib/oracle";
import { fmtCompact, fmtPctAbs } from "@/lib/format";
import { IconSpark, IconShield, IconTarget, IconTrend } from "@/components/shell/Icons";
import { alpha } from "@/lib/theme";
import { guardPayload } from "@/lib/guard";
import { VoiceAdit } from "@/components/hubs/VoiceAdit";

interface Answer {
  headline: string;
  body: string[];
  metrics: { label: string; value: string; hint?: string }[];
  recommendation: string;
  confidence: number;
  intent: string;
  /** aviso da base sintética — acompanha toda resposta, sem exceção */
  disclaimer?: string;
  source?: string;
  guard?: { blocked: boolean; flags: string[] };
}

const SUGGESTIONS = [
  "Onde está o maior risco de receita nos próximos 180 dias?",
  "Qual produto tem alta receita e baixa margem?",
  "Como está a concentração de clientes do grupo?",
  "Qual a projeção de fechamento do ano?",
  "Quais contas devo priorizar na cobrança?",
  "Onde estão as melhores oportunidades de cross-sell?",
];

const SEV_FILTERS: { id: Severity | "todos"; label: string; color: string }[] = [
  { id: "todos", label: "Todos", color: "var(--color-lime)" },
  { id: "critico", label: "Críticos", color: "var(--color-down)" },
  { id: "atencao", label: "Atenção", color: "var(--color-warn)" },
  { id: "oportunidade", label: "Oportunidades", color: "var(--color-lime)" },
  { id: "positivo", label: "Positivos", color: "var(--color-up)" },
];

export default function OraculoHub() {
  const { scope, dataset: d, win, period } = useScope();
  const m = d.currentMonth;
  const color = scopeColor(scope);

  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [sev, setSev] = useState<Severity | "todos">("todos");

  // simulador de cenarios
  const [priceDelta, setPriceDelta] = useState(0);
  const [volumeDelta, setVolumeDelta] = useState(0);
  const [discountDelta, setDiscountDelta] = useState(0);
  const [churnDelta, setChurnDelta] = useState(0);

  const kpi = useMemo(() => headline(d, scope, win), [d, scope, win]);
  const look = useMemo(() => revenueOutlook(d, scope, 6), [d, scope]);
  const insights = useMemo(() => generateInsights(d, scope), [d, scope]);
  const alerts = useMemo(() => generateAlerts(d, scope), [d, scope]);
  const rev = useMemo(() => monthlyRevenue(d, scope), [d, scope]);
  const bud = useMemo(() => monthlyBudget(d, scope), [d, scope]);

  // Aqui a janela do filtro entra como piso do histórico, nunca como teto: o
  // painel ao lado é previsão, e previsão desenhada sobre um ponto só (filtro
  // em "Mês") não mostra tendência nem sazonalidade — que é exatamente o que
  // o Holt-Winters está afirmando. Quem acompanha o filtro é o rótulo: a
  // eyebrow declara o próprio tamanho da série, para ninguém ler o gráfico
  // como se fosse a janela que o Oráculo respondeu logo acima.
  const histMonths = Math.min(m + 1, Math.max(18, win.months));
  const histFrom = m + 1 - histMonths;

  const filtered = sev === "todos" ? insights : insights.filter((i) => i.severity === sev);

  const sim = useMemo(() => {
    const base = look.yearProjection;
    // elasticidade: +1% de preco tende a reduzir ~0,6% de volume
    const priceEffect = 1 + priceDelta / 100;
    const elasticity = 1 - (priceDelta / 100) * 0.6;
    const volumeEffect = 1 + volumeDelta / 100;
    const discountEffect = 1 - discountDelta / 100;
    const churnEffect = 1 - (churnDelta / 100) * 0.55;
    const revenue = base * priceEffect * elasticity * volumeEffect * discountEffect * churnEffect;
    const marginPct = kpi.contributionPct + priceDelta * 0.62 - discountDelta * 0.78 - volumeDelta * 0.04;
    return {
      revenue,
      delta: ((revenue - base) / base) * 100,
      margin: marginPct,
      marginDelta: marginPct - kpi.contributionPct,
      result: revenue * (marginPct / 100),
      resultBase: base * (kpi.contributionPct / 100),
    };
  }, [look.yearProjection, priceDelta, volumeDelta, discountDelta, churnDelta, kpi.contributionPct]);

  async function ask(question: string) {
    const clean = question.trim();
    if (!clean || loading) return;
    setLoading(true);
    setQ(clean);
    try {
      const res = await fetch("/api/oracle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // O período segue junto: a resposta tem que falar da mesma janela que
        // os cards e os gráficos desta página estão mostrando.
        body: JSON.stringify({ question: clean, scope, periodo: period }),
      });
      const json = await res.json();
      if (json.error) {
        setAnswer({
          headline: "Não foi possível responder",
          body: ["Recarregue a página e tente novamente."],
          metrics: [], recommendation: "", confidence: 0, intent: "geral",
        });
      } else {
        setAnswer(guardPayload(json as Answer));
      }
    } catch {
      setAnswer({
        headline: "Motor local indisponível no momento",
        body: ["Recarregue a página e tente novamente."],
        metrics: [], recommendation: "", confidence: 0, intent: "geral",
      });
    } finally {
      setLoading(false);
    }
  }

  const totalImpact = insights.reduce((s, i) => s + i.impact, 0);
  const criticalCount = insights.filter((i) => i.severity === "critico").length;

  return (
    <PageFrame
      title="Oráculo Itaqui"
      subtitle="Console analítico do CEO: previsão, diagnóstico, simulação de cenários e recomendações priorizadas por valor em jogo. Opera com motor determinístico e auditável."
    >
      {/* console */}
      <Surface
          data-help="Console do Oráculo|Pergunte em português sobre os números do cockpit. A resposta sai do motor analítico local, com a mesma base da tela, e todo retorno carrega o aviso de que os dados são sintéticos." delay={0} className="p-6 mb-4 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none opacity-60"
          style={{ background: "radial-gradient(560px 200px at 18% 0%, rgba(209, 249, 92,0.10), transparent 68%)" }} />
        <Texture src="/textures/oracle-ring.png" side="right" size={340} opacity={0.30} />
        <div className="relative">
          <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-[13px] grid place-items-center shrink-0 floaty"
                style={{ background: "linear-gradient(150deg,#E8FFA8,#7FA524)", color: "#0C1A08" }}>
                <IconSpark />
              </span>
              <div>
                <div className="text-[15px] font-semibold text-ink">Pergunte ao Adit</div>
                {/* A janela vai junto do escopo porque ela viaja no corpo da
                    consulta: sem isso o CEO lê a resposta sem saber de qual
                    recorte ela fala, e troca de filtro sem entender por que o
                    número mudou. */}
                <div className="text-[11.5px] text-ink-3 mt-0.5">
                  Escopo atual: <span className="text-lime">{scopeLabel(scope)}</span> ·
                  janela <span className="text-lime">{win.label.toLowerCase()}</span> · dados de {d.asOf}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Badge tone="up" size="xs">Strategy.Ar5.28v</Badge>
              <Badge tone="neutral" size="xs">entrada sanitizada</Badge>
            </div>
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); ask(q); }}
            className="flex items-center gap-3 flex-wrap"
          >
            <div className="flex-1 min-w-[280px] inset-well flex items-center gap-3 px-4 py-3">
              <span className="text-lime/70 text-[13px]">›</span>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                maxLength={600}
                placeholder="Ex.: onde está o maior risco de receita nos próximos 180 dias?"
                className="flex-1 bg-transparent outline-none text-[13px] text-ink placeholder:text-ink-4"
              />
              <span className="text-[10px] tnum text-ink-4">{q.length}/600</span>
            </div>
            <VoiceAdit scope={scope} onTranscript={(pergunta) => setQ(pergunta)} />
            <button
              type="submit"
              disabled={loading || !q.trim()}
              className="px-6 py-3 rounded-[12px] text-[12px] font-semibold uppercase tracking-[0.14em] transition-all disabled:opacity-40"
              style={{ background: "linear-gradient(180deg,#E8FFA8,#A6DC49)", color: "#0C1A08", boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), 0 8px 20px -10px rgba(209, 249, 92,.6)" }}
            >
              {loading ? "Consultando…" : "Consultar"}
            </button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => ask(s)}
                className="chip px-3 py-2 text-[11px] text-ink-3 hover:text-lime hover:border-lime/35 transition-colors">
                {s}
              </button>
            ))}
          </div>

          {loading && (
            <div className="mt-6 inset-well p-5">
              <div className="h-3 rounded shimmer mb-3" style={{ width: "42%" }} />
              <div className="h-2.5 rounded shimmer mb-2" />
              <div className="h-2.5 rounded shimmer" style={{ width: "78%" }} />
            </div>
          )}

          {answer && !loading && (
            <div className="mt-6 animate-rise">
              {answer.guard?.blocked && (
                <div className="mb-4 inset-well px-4 py-3 flex items-center gap-3">
                  <span className="text-warn"><IconShield /></span>
                  <span className="text-[11.5px] text-ink-2">
                    Filtro de segurança acionado — a consulta foi respondida apenas com dados do escopo financeiro do cockpit.
                  </span>
                </div>
              )}
              <div className="flex items-start justify-between gap-4 mb-4 flex-wrap">
                <h3 className="text-[17px] font-semibold text-ink leading-snug max-w-3xl">{answer.headline}</h3>
                <Badge tone="lime" size="xs">confiança {answer.confidence}%</Badge>
              </div>
              {answer.metrics.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                  {answer.metrics.map((mt) => (
                    <div key={mt.label} className="inset-well px-4 py-3">
                      <div className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-ink-3 mb-1.5">{mt.label}</div>
                      <div className="text-[16px] font-semibold tnum text-ink">{mt.value}</div>
                      {mt.hint && <div className="text-[10px] text-ink-4 mt-1">{mt.hint}</div>}
                    </div>
                  ))}
                </div>
              )}
              <div className="space-y-2.5 mb-4">
                {answer.body.map((b, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <span className="mt-[7px]"><Dot color="var(--color-lime)" /></span>
                    <p className="text-[12.5px] text-ink-2 leading-relaxed">{b}</p>
                  </div>
                ))}
              </div>
              {answer.recommendation && (
                <div className="inset-well px-4 py-3.5 border-l-2" style={{ borderLeftColor: "var(--color-lime)" }}>
                  <div className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-lime/80 mb-1.5">Recomendação</div>
                  <p className="text-[12.5px] text-ink leading-relaxed">{answer.recommendation}</p>
                </div>
              )}

              {/* O aviso fecha toda resposta. O tom do Oráculo é de analista
                  sênior, e é justamente isso que torna o aviso obrigatório:
                  texto seguro sobre número inventado viaja fácil demais. */}
              {answer.disclaimer && (
                <div
                  className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-[11px]"
                  style={{
                    background: "color-mix(in srgb, var(--color-warn) 9%, transparent)",
                    border: "1px solid color-mix(in srgb, var(--color-warn) 26%, transparent)",
                  }}
                >
                  <span className="text-[11px] mt-[1px]" style={{ color: "var(--color-warn)" }}>▲</span>
                  <p className="text-[11px] text-ink-2 leading-relaxed">
                    {answer.disclaimer}
                    {answer.source === "motor-local" && " Respondido pelo motor analítico do cockpit."}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </Surface>

      {/* previsao + simulador */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface
          data-help="Previsão de receita|Projeção dos próximos meses com banda de confiança, a partir de tendência e sazonalidade da própria série. A banda é parte do número: previsão sem faixa de erro é chute com aparência de certeza." delay={60} className="xl:col-span-7 p-6">
          <PanelHeader
            eyebrow={`Modelo sazonal · erro médio histórico ${fmtPctAbs(look.mape)} · série de ${histMonths} meses`}
            title="Previsão de receita"
            right={<Badge tone="lime" size="xs">confiança {Math.round(look.confidence)}%</Badge>}
          />
          <ForecastChart
            histLabels={d.months.slice(histFrom, m + 1)}
            history={rev.slice(histFrom, m + 1)}
            fcLabels={look.labels}
            forecast={look.forecast}
            lower={look.lower}
            upper={look.upper}
            budget={bud.slice(histFrom, m + 1)}
            color={color}
            height={268}
          />
          <div className="mt-5 pt-5 border-t border-line grid grid-cols-2 md:grid-cols-4 gap-4">
            <Stat label="Pessimista" value={fmtCompact(look.scenarios.pessimista)} color="var(--color-down)" />
            <Stat label="Provável" value={fmtCompact(look.scenarios.provavel)} color="var(--color-lime)" />
            <Stat label="Otimista" value={fmtCompact(look.scenarios.otimista)} color="var(--color-up)" />
            <Stat label="Momentum 6m" value={fmtPctAbs(look.momentum)} color={look.momentum >= 0 ? "var(--color-up)" : "var(--color-down)"} />
          </div>
        </Surface>

        <Surface
          data-help="Simulador de cenários|Move preço, volume, desconto e churn e recalcula receita e margem. Usa elasticidade — subir preço reduz volume — para não produzir cenário que só existe no papel." delay={100} className="xl:col-span-5 p-6">
          <PanelHeader eyebrow="Simulação de cenários de rentabilidade" title="E se…" right={<Dots />} />
          <div className="space-y-5">
            {[
              { label: "Preço praticado", value: priceDelta, set: setPriceDelta, min: -15, max: 15, tone: "var(--color-lime)", hint: "elasticidade de −0,6% de volume por +1% de preço" },
              { label: "Volume de vendas", value: volumeDelta, set: setVolumeDelta, min: -25, max: 25, tone: "var(--color-up)", hint: "novas contas e expansão" },
              { label: "Descontos concedidos", value: discountDelta, set: setDiscountDelta, min: -10, max: 20, tone: "var(--color-down)", hint: "impacto direto na margem" },
              { label: "Churn", value: churnDelta, set: setChurnDelta, min: -30, max: 30, tone: "var(--color-warn)", hint: "variação da evasão da base" },
            ].map((s) => (
              <div key={s.label}>
                <div className="flex items-center justify-between gap-3 mb-2">
                  <span className="text-[11.5px] text-ink-2">{s.label}</span>
                  <span className="text-[12.5px] font-semibold tnum" style={{ color: s.tone }}>
                    {s.value > 0 ? "+" : ""}{s.value}%
                  </span>
                </div>
                <input
                  type="range" min={s.min} max={s.max} step={1} value={s.value}
                  onChange={(e) => s.set(Number(e.target.value))}
                  className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
                  style={{ background: `linear-gradient(90deg, ${alpha(s.tone, 33)}, ${s.tone})` }}
                />
                <div className="text-[9.5px] text-ink-4 mt-1.5">{s.hint}</div>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-5 border-t border-line grid grid-cols-3 gap-3">
            <div className="inset-well px-3 py-3 text-center">
              <div className="text-[9px] uppercase tracking-[0.14em] text-ink-4 mb-1.5">Receita ano</div>
              <div className="text-[14px] font-semibold tnum text-ink">{fmtCompact(sim.revenue)}</div>
              <div className="text-[10px] tnum mt-1" style={{ color: sim.delta >= 0 ? "var(--color-up)" : "var(--color-down)" }}>{fmtPctAbs(sim.delta)}</div>
            </div>
            <div className="inset-well px-3 py-3 text-center">
              <div className="text-[9px] uppercase tracking-[0.14em] text-ink-4 mb-1.5">Margem</div>
              <div className="text-[14px] font-semibold tnum text-ink">{fmtPctAbs(sim.margin)}</div>
              <div className="text-[10px] tnum mt-1" style={{ color: sim.marginDelta >= 0 ? "var(--color-up)" : "var(--color-down)" }}>{fmtPctAbs(sim.marginDelta)} p.p.</div>
            </div>
            <div className="inset-well px-3 py-3 text-center">
              <div className="text-[9px] uppercase tracking-[0.14em] text-ink-4 mb-1.5">Resultado</div>
              <div className="text-[14px] font-semibold tnum text-ink">{fmtCompact(sim.result)}</div>
              <div className="text-[10px] tnum mt-1" style={{ color: sim.result >= sim.resultBase ? "var(--color-up)" : "var(--color-down)" }}>
                {fmtCompact(sim.result - sim.resultBase)}
              </div>
            </div>
          </div>

          <button
            onClick={() => { setPriceDelta(0); setVolumeDelta(0); setDiscountDelta(0); setChurnDelta(0); }}
            className="mt-4 w-full chip py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-3 hover:text-lime transition-colors"
          >
            Restaurar cenário base
          </button>
        </Surface>
      </div>

      {/* painel de valor em jogo */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 mb-4">
        <Surface
          data-help="Diagnóstico|O que o motor encontrou fora do padrão, ordenado por valor em jogo. Cada item traz a evidência que o sustenta e quem responde por ele." delay={140} className="xl:col-span-3 p-6">
          <PanelHeader eyebrow="Diagnóstico consolidado" title="Valor em jogo" dense />
          <div className="flex justify-center py-3">
            <Gauge
              value={Math.min(100, (totalImpact / (kpi.revenueYtd || 1)) * 100)}
              label={fmtCompact(totalImpact)}
              sub="Total mapeado"
              color="var(--color-lime)"
              size={152}
            />
          </div>
          <div className="space-y-2.5 mt-3">
            {SEV_FILTERS.slice(1).map((f) => {
              const n = insights.filter((i) => i.severity === f.id).length;
              const v = insights.filter((i) => i.severity === f.id).reduce((s, i) => s + i.impact, 0);
              return (
                <div key={f.id} className="inset-well px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-[11px] text-ink-2">
                    <Dot color={f.color} />{f.label} <span className="text-ink-4">({n})</span>
                  </span>
                  <span className="text-[11.5px] font-semibold tnum" style={{ color: f.color }}>{fmtCompact(v)}</span>
                </div>
              );
            })}
          </div>
        </Surface>

        <Surface
          data-help="Alertas|Condições que passaram do limite definido na metodologia. Diferente do diagnóstico, aqui não há interpretação: é regra objetiva disparando." delay={180} className="xl:col-span-5 p-6">
          <PanelHeader eyebrow="Indicadores de alerta" title="Termômetro executivo" dense />
          <div className="grid grid-cols-2 gap-4">
            {[
              /* NRR sem safra vencida na janela: barra vazia e "—" no lugar do
                 número. `good: false` pintaria de vermelho um indicador que não
                 foi medido, então o `?? true` mantém o termômetro neutro. */
              { label: "NRR", value: kpi.nrr ?? 0, fmt: fmtPctAbs(kpi.nrr), good: kpi.nrr == null ? true : kpi.nrr >= 100, icon: <IconTrend /> },
              { label: "Churn 12m", value: 100 - kpi.churnRate12m * 4, fmt: fmtPctAbs(kpi.churnRate12m), good: kpi.churnRate12m < 10, icon: <IconShield /> },
              { label: "Vencido", value: 100 - kpi.overdueRate * 2.4, fmt: fmtPctAbs(kpi.overdueRate), good: kpi.overdueRate < 12, icon: <IconTarget /> },
              { label: "Concentração top 10", value: 100 - kpi.top10Share, fmt: fmtPctAbs(kpi.top10Share), good: kpi.top10Share < 45, icon: <IconSpark /> },
            ].map((x, i) => (
              <div key={x.label} className="inset-well p-4">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-3">{x.label}</span>
                  <span style={{ color: x.good ? "var(--color-up)" : "var(--color-down)" }}>{x.icon}</span>
                </div>
                <div className="text-[20px] font-semibold tnum text-ink mb-2.5">{x.fmt}</div>
                <Meter value={Math.max(0, Math.min(100, x.value))} color={x.good ? "var(--color-up)" : "var(--color-down)"} height={4} delay={i * 90} />
              </div>
            ))}
          </div>
          <div className="mt-4 pt-4 border-t border-line grid grid-cols-3 gap-3">
            <Stat label="Receita em risco" value={fmtCompact(kpi.revenueAtRisk)} color="var(--color-down)" />
            <Stat label="Vencido" value={fmtCompact(kpi.arOverdue)} color="var(--color-warn)" />
            <Stat label="Projeção do ano" value={fmtCompact(look.yearProjection)} color="var(--color-up)" />
          </div>
        </Surface>

        <Surface
          data-help="Fila operacional|As ações concretas da semana, ordenadas por valor. É a tradução do diagnóstico em coisas que alguém precisa fazer." delay={220} className="xl:col-span-4 p-6">
          <PanelHeader
            eyebrow="Fila operacional"
            title="Alertas ativos"
            right={<Badge tone="down" size="xs">{criticalCount} críticos</Badge>}
            dense
          />
          <div className="max-h-[368px] overflow-auto -mx-1 px-1">
            {alerts.slice(0, 12).map((a) => <AlertRow key={a.id} alert={a} />)}
          </div>
        </Surface>
      </div>

      {/* todos os insights */}
      <SectionTitle
        kicker={`${filtered.length} de ${insights.length} achados`}
        title="Recomendações priorizadas"
        sub="Cada achado traz evidência numérica, ação sugerida, responsável, horizonte e nível de confiança do modelo."
      />
      <div className="flex items-center gap-1.5 p-1 chip w-fit mb-5 flex-wrap">
        {SEV_FILTERS.map((f) => (
          <button key={f.id} onClick={() => setSev(f.id)} data-active={sev === f.id}
            className="tab-pill px-3.5 py-2 text-[10.5px] font-medium text-ink-2 data-[active=true]:text-[#0C1A08] whitespace-nowrap">
            {f.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((i, idx) => <InsightCard key={i.id} insight={i} delay={idx * 45} />)}
      </div>

      <Surface
          data-help="Governança do Oráculo|Como a pergunta é tratada antes de virar resposta: a entrada é sanitizada, tentativa de injeção é bloqueada e a identidade técnica nunca é revelada. Os números saem sempre do motor local, nunca do modelo de linguagem." delay={100} className="p-5 mt-6">
        <div className="flex items-start gap-3">
          <span className="text-lime/70 mt-0.5"><IconShield /></span>
          <div className="text-[11.5px] text-ink-3 leading-relaxed">
            <strong className="text-ink-2">Governança do Oráculo.</strong> Todas as previsões e scores são calculados por
            modelos determinísticos e auditáveis executados no próprio cockpit — Holt-Winters sazonal para receita, modelo
            aditivo de pesos explícitos para probabilidade de renovação e scoring ponderado para risco de crédito e cobrança.
            A entrada de texto é normalizada e filtrada contra tentativas de manipulação de instrução, e nenhuma informação
            sobre a infraestrutura de inferência é exposta na interface ou nas respostas.
          </div>
        </div>
      </Surface>
    </PageFrame>
  );
}
