"use client";

import { useMemo, useState } from "react";
import { PageFrame } from "@/components/shell/AppShell";
import { Surface, PanelHeader, Dots } from "@/components/ui/Surface";
import { Badge, Dot, SectionTitle, Stat } from "@/components/ui/Bits";
import { UNITS } from "@/lib/data";
import {
  ACCESS, DEFINITIONS, DELIVERABLES, FORMULAS, REQUIREMENTS, SOURCES,
} from "@/lib/methodology";
import { IconShield, IconLayers, IconTarget, IconBox } from "@/components/shell/Icons";
import { alpha } from "@/lib/theme";

const STATUS_TONE: Record<string, string> = {
  conectado: "var(--color-up)", planejado: "var(--color-warn)", "a migrar": "var(--color-instituto)",
  entregue: "var(--color-up)", parcial: "var(--color-warn)", "próxima fase": "var(--color-ink-3)",
};

export default function MetodologiaHub() {
  const [domain, setDomain] = useState<string>("todos");
  const domains = useMemo(() => ["todos", ...new Set(FORMULAS.map((f) => f.domain))], []);
  const formulas = domain === "todos" ? FORMULAS : FORMULAS.filter((f) => f.domain === domain);

  return (
    <PageFrame
      title="Metodologia & Governança"
      subtitle="Como cada número deste cockpit é calculado, o que significa cada termo, de onde vêm os dados e quem enxerga o quê. Esta página existe para que a equipe interna consiga auditar e manter a ferramenta sem depender de suporte técnico."
    >
      {/* entregáveis */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-8">
        {DELIVERABLES.map((dv, i) => (
          <Surface
          data-help="Requisito de visualização|O que cada tela precisa entregar e por quê. Serve de contrato entre quem usa o cockpit e quem o mantém." key={dv.title} delay={i * 55} className="p-5 lift">
            <div className="flex items-start justify-between gap-3 mb-3">
              <h3 className="text-[13.5px] font-semibold text-ink leading-snug">{dv.title}</h3>
              <span
                className="text-[9px] font-semibold uppercase tracking-[0.14em] px-2 py-1 rounded-md shrink-0"
                style={{
                  background: `${alpha(STATUS_TONE[dv.status], 12)}`,
                  color: STATUS_TONE[dv.status],
                  border: `1px solid ${alpha(STATUS_TONE[dv.status], 23)}`,
                }}
              >
                {dv.status}
              </span>
            </div>
            <p className="text-[11.5px] text-ink-3 leading-relaxed">{dv.detail}</p>
          </Surface>
        ))}
      </div>

      {/* matriz de requisitos por unidade */}
      <SectionTitle
        kicker="Seção 7 do briefing"
        title="Matriz de requisitos por unidade"
        sub="Validação de que cada requisito se aplica às quatro unidades — e onde há exceção pela natureza do negócio."
      />
      <Surface
          data-help="Dicionário de métricas|A tabela com a fórmula, a fonte e a regra de cada indicador do cockpit. É a página que sustenta a discussão quando alguém questiona um número — por isso vale para o grupo inteiro e não tem recorte por unidade." delay={40} className="p-6 mb-8">
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead>
              <tr>
                <th className="text-left text-[9.5px] font-semibold uppercase tracking-[0.16em] text-ink-3 pb-3">
                  Requisito de visualização
                </th>
                {UNITS.map((u) => (
                  <th key={u.id} className="pb-3 px-2">
                    <span className="flex flex-col items-center gap-1.5">
                      <Dot color={u.color} />
                      <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-ink-3">{u.short}</span>
                    </span>
                  </th>
                ))}
                <th className="text-right text-[9.5px] font-semibold uppercase tracking-[0.16em] text-ink-3 pb-3">
                  Onde está
                </th>
              </tr>
            </thead>
            <tbody>
              {REQUIREMENTS.map((r) => (
                <tr key={r.label} className="border-t border-line hover:bg-white/[0.028] transition-colors group">
                  <td className="py-3 pr-4">
                    <div className="text-[12px] text-ink">{r.label}</div>
                    {r.note && <div className="text-[10px] text-ink-4 mt-1 leading-relaxed max-w-xl">{r.note}</div>}
                  </td>
                  {UNITS.map((u) => (
                    <td key={u.id} className="text-center px-2">
                      {r.units[u.id] ? (
                        <span
                          className="inline-grid place-items-center w-[22px] h-[22px] rounded-md text-[11px] font-bold"
                          style={{ background: `${alpha(u.color, 12)}`, color: u.color, border: `1px solid ${alpha(u.color, 23)}` }}
                        >
                          ✓
                        </span>
                      ) : (
                        <span className="text-ink-4 text-[13px]">–</span>
                      )}
                    </td>
                  ))}
                  <td className="text-right text-[10.5px] text-ink-3 pl-4 whitespace-nowrap">{r.where}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Surface>

      {/* dicionário */}
      <SectionTitle
        kicker="Definições compartilhadas"
        title="O que conta como cliente, receita, churn e produto"
        sub="A comparação entre unidades só é válida se os quatro negócios usarem a mesma definição. Estes são os critérios adotados."
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        {DEFINITIONS.map((df, i) => (
          <Surface
          data-help="Fórmulas|A definição matemática de cada indicador do cockpit. É o que sustenta a discussão quando alguém questiona um número em reunião." key={df.term} delay={i * 45} className="p-5 lift">
            <div className="flex items-center gap-2.5 mb-2.5">
              <span className="text-lime/70"><IconBox /></span>
              <h3 className="text-[13px] font-semibold text-ink">{df.term}</h3>
            </div>
            <p className="text-[12px] text-ink-2 leading-relaxed mb-3">{df.meaning}</p>
            <div className="inset-well px-3.5 py-2.5">
              <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-ink-4 mb-1.5">Critério</div>
              <p className="text-[11px] text-ink-3 leading-relaxed">{df.criterion}</p>
            </div>
          </Surface>
        ))}
      </div>

      {/* fórmulas */}
      <SectionTitle
        kicker="Auditoria"
        title="Fórmula de cada métrica"
        sub="Nenhum número da interface é digitado à mão: todos derivam destas fórmulas sobre a mesma base de dados."
      />
      <Surface
          data-help="Cálculo dos indicadores|De qual campo do dado cada métrica sai e com que regra. Serve para reproduzir qualquer número da tela por fora do sistema." delay={40} className="p-6 mb-8">
        <PanelHeader
          eyebrow={`${formulas.length} métricas documentadas`}
          title="Como cada indicador é calculado"
          right={
            <div className="flex items-center gap-1.5 p-1 chip flex-wrap">
              {domains.map((dm) => (
                <button
                  key={dm}
                  onClick={() => setDomain(dm)}
                  data-active={domain === dm}
                  className="tab-pill px-3 py-1.5 text-[10.5px] font-medium text-ink-2 data-[active=true]:text-[#0C1A08] whitespace-nowrap"
                >
                  {dm === "todos" ? "Todas" : dm}
                </button>
              ))}
            </div>
          }
        />
        <div className="space-y-2.5">
          {formulas.map((f, i) => (
            <div key={f.metric} className="inset-well p-4 lift" style={{ animationDelay: `${i * 30}ms` }}>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
                <div className="flex items-center gap-2.5">
                  <Dot color="var(--color-lime)" />
                  <span className="text-[12.5px] font-semibold text-ink">{f.metric}</span>
                  <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-4">{f.domain}</span>
                </div>
                <span className="text-[10px] text-ink-4 uppercase tracking-[0.12em]">{f.where}</span>
              </div>
              <div
                className="px-3.5 py-2.5 rounded-[10px] mb-2.5 text-[11.5px] text-lime/90 font-mono"
                style={{ background: "rgba(209, 249, 92,.06)", border: "1px solid rgba(209, 249, 92,.14)" }}
              >
                {f.formula}
              </div>
              <p className="text-[11.5px] text-ink-3 leading-relaxed">{f.detail}</p>
            </div>
          ))}
        </div>
      </Surface>

      {/* fontes */}
      <SectionTitle
        kicker="Seção 5 do briefing"
        title="Fontes de dados e integrações"
        sub="A camada de dados é isolada: trocar a origem não exige alterar nenhum componente de interface."
      />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        {SOURCES.map((s, i) => (
          <Surface
          data-help="Fonte de dado|De onde vem cada bloco de informação, com que frequência atualiza e quem responde por ele. Número sem origem declarada não sustenta decisão." key={s.name} delay={i * 55} className="p-5 lift">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2.5">
                <span className="text-lime/70"><IconLayers /></span>
                <h3 className="text-[13px] font-semibold text-ink">{s.name}</h3>
              </div>
              <span
                className="text-[9px] font-semibold uppercase tracking-[0.12em] px-2 py-1 rounded-md shrink-0"
                style={{
                  background: `${alpha(STATUS_TONE[s.status], 12)}`,
                  color: STATUS_TONE[s.status],
                  border: `1px solid ${alpha(STATUS_TONE[s.status], 23)}`,
                }}
              >
                {s.status}
              </span>
            </div>
            <div className="text-[11px] text-ink-2 mb-3 leading-relaxed">{s.covers}</div>
            <p className="text-[10.5px] text-ink-3 leading-relaxed">{s.note}</p>
          </Surface>
        ))}
      </div>
      <Surface
          data-help="Governança de acesso|Quem enxerga o quê. O papel da sessão define o alcance dos dados; o filtro de unidade só reduz esse alcance, nunca amplia." delay={60} className="p-5 mb-8">
        <div className="flex items-start gap-3">
          <span className="text-lime/70 mt-0.5"><IconTarget /></span>
          <div className="text-[11.5px] text-ink-3 leading-relaxed">
            <strong className="text-ink-2">Histórico mínimo.</strong> O briefing sugere 24 meses para sustentar tendência,
            churn e Pareto. O cockpit opera hoje com 31 meses (janeiro de 2024 a julho de 2026), o que permite comparação
            ano a ano completa e uma sazonalidade de 12 meses estimada sobre duas temporadas fechadas.
          </div>
        </div>
      </Surface>

      {/* governança */}
      <SectionTitle
        kicker="Seção 6 do briefing"
        title="Plano de governança de acesso"
        sub="Quem enxerga o quê. A visão de grupo consolidada fica restrita à liderança; cada unidade enxerga o próprio resultado e sua posição relativa, sem abrir o detalhe das demais."
      />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-8">
        {ACCESS.map((a, i) => (
          <Surface
          data-help="Perfil de acesso|O que cada papel enxerga. O alcance é definido na sessão, não no filtro: trocar de unidade na tela nunca amplia o que a pessoa pode ver." key={a.role} delay={i * 55} className="p-5 lift">
            <div className="flex items-center gap-2.5 mb-2">
              <span className="text-lime/70"><IconShield /></span>
              <h3 className="text-[13px] font-semibold text-ink">{a.role}</h3>
            </div>
            <div className="text-[10px] uppercase tracking-[0.14em] text-ink-4 mb-4">{a.scope}</div>

            <div className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-moss mb-2">Enxerga</div>
            <ul className="space-y-1.5 mb-4">
              {a.sees.map((x) => (
                <li key={x} className="flex items-start gap-2.5 text-[11.5px] text-ink-2 leading-relaxed">
                  <span className="mt-[6px]"><Dot color="var(--color-up)" /></span>{x}
                </li>
              ))}
            </ul>

            {a.blocked.length > 0 && (
              <>
                <div className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-down mb-2">Não enxerga</div>
                <ul className="space-y-1.5">
                  {a.blocked.map((x) => (
                    <li key={x} className="flex items-start gap-2.5 text-[11.5px] text-ink-3 leading-relaxed">
                      <span className="mt-[6px]"><Dot color="var(--color-down)" /></span>{x}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Surface>
        ))}
      </div>

      {/* confiabilidade */}
      <Surface
          data-help="Requisitos não funcionais|Desempenho, segurança e auditoria — o que o cockpit precisa garantir além de mostrar número certo." delay={80} className="p-6">
        <PanelHeader eyebrow="Requisito não funcional" title="Fonte única de verdade" right={<Dots />} />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Stat
            label="Origem dos números"
            value="Camada única"
            hint="Todo indicador deriva de src/lib/analytics.ts. Nenhum valor é digitado em componente de interface."
          />
          <Stat
            label="Reconciliação"
            value="Contra o Protheus"
            hint="Os números do cockpit devem bater com o fechamento financeiro oficial de cada unidade. Divergência é tratada como defeito, não como diferença de metodologia."
          />
          <Stat
            label="Escalabilidade"
            value="Nova unidade"
            hint="Entra com uma linha em UNITS e seus produtos. Os sete hubs e a página de unidade passam a atendê-la sem redesenho."
          />
        </div>
        <div className="mt-5 pt-5 border-t border-line flex flex-wrap gap-3">
          <Badge tone="up" size="xs">31 meses de histórico</Badge>
          <Badge tone="lime" size="xs">24 métricas documentadas</Badge>
          <Badge tone="info" size="xs">5 perfis de acesso</Badge>
          <Badge tone="neutral" size="xs">4 fontes mapeadas</Badge>
        </div>
      </Surface>
    </PageFrame>
  );
}
