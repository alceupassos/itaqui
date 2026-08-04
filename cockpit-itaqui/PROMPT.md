# PROMPT.md — Cockpit de Gestão do CEO · Grupo Itaqui

> Documento de continuidade. Se a sessão acabar, **cole este arquivo inteiro** em uma nova sessão
> junto com `Briefing_assessoria financeira.pdf` e a imagem de referência de layout, e peça:
> *"continue de onde parou seguindo o PROMPT.md"*.

---

## 1. Objetivo

Construir o melhor cockpit de gestão possível para o CEO do **Grupo Itaqui**, cobrindo as quatro
unidades de negócio — **IT Forum, Instituto Itaqui, Distrito Itaqui e IT Invest** — com:

- **Poucos links com muita informação** (6 hubs densos, não dezenas de páginas rasas).
- **Preditividade e "Oráculo" em tudo** (forecast, scores, recomendações, alertas).
- **Nunca revelar nome de modelo/provedor de IA** e **blindagem contra prompt injection**.
- Layout **idêntico em espírito à referência anexa** (dark, cards 3D com relevo, gráficos animados),
  porém com a **paleta real do grupoitaqui.com.br em modo dark**.
- Cobrir **no mínimo 100% do `Briefing_assessoria financeira.pdf`**.

## 2. Decisões já tomadas (confirmadas pelo usuário)

| Tema | Decisão |
|---|---|
| Dados | Mock realista determinístico (31 meses: jan/24 → jul/26) + camada de adapters plugável para Protheus/Odoo/RD Station |
| Oráculo | Híbrido: motor local determinístico (sempre funciona) + rota `/api/oracle` opcional para narrativa |
| Escopo | Cockpit completo — 6 hubs |
| Paleta | Extraída de grupoitaqui.com.br / distritoitaqui.com.br / itforum.com.br, convertida para dark |
| Stack | Next.js 15 (App Router) + React 19 + TypeScript strict + Tailwind v4 + SVG puro nos gráficos (zero libs de chart) |

## 3. Paleta (extraída dos sites reais, versão dark)

Cores capturadas do HTML dos sites:
`#465907` (musgo, dominante no grupoitaqui) · `#193625` e `#13261b` (verde floresta) ·
`#163c43` (teal profundo, presente nos 3 sites) · `#654422` (terra) · `#f9f5eb` (osso) ·
`#dac5a7` (areia, Distrito) · `#0C4F89` e `#00B159` (IT Forum).

Tokens aplicados em `src/app/globals.css` (`@theme`):

```
--color-void  #060907   --color-base #090D0B   --color-panel #0E1512
--color-gold  #DBBE86   --color-gold-soft #F2E0BC   --color-gold-deep #A87F3F
--color-moss  #8FB43A   --color-forest #193625     --color-teal #2E7F79
--color-ink   #F9F5EB   --color-ink-2 #C3C7BB      --color-ink-3 #7E877C
Unidades: forum #DBBE86 · instituto #7FA9D8 · distrito #8FB43A · invest #35A98A
```

## 4. Design system (replica da referência)

- `.surface` — card 3D: duplo gradiente + borda em máscara (`::before`), 6 camadas de `box-shadow`
  (inset highlight superior, inset shadow inferior, drop shadows), `backdrop-filter`.
- `.surface-gold` — variante dourada (card "Prioridades do CEO", equivalente ao "Strategic Roadmap").
- `.surface::after` — brilho que segue o mouse (`--mx/--my` via `onMouseMove`).
- `.inset-well`, `.chip`, `.rail-btn`, `.tab-pill`, `.hairline`, `.text-gradient-gold`.
- Animações: `riseIn`, `growBar`, `drawLine`, `fadeArea`, `popIn`, `pulseDot`, `shimmer`, `sweep`,
  `floaty`, `ringSpin` — todas respeitando `prefers-reduced-motion`.
- Fundo: 4 radiais (dourado, teal, musgo, floresta) + grão SVG em `overlay`.

## 5. Estrutura de arquivos

```
cockpit-itaqui/
├── next.config.ts          # CSP + headers de segurança
├── src/app/
│   ├── globals.css         # design system completo
│   ├── layout.tsx
│   ├── page.tsx              # HUB 1 — Visão CEO            [PRONTO]
│   ├── receita/page.tsx      # HUB 2 — Receita & Rentab.    [PRONTO]
│   ├── clientes/page.tsx     # HUB 3 — Clientes & Concent.  [PRONTO]
│   ├── renovacoes/page.tsx   # HUB 4 — Renovações & Churn   [PRONTO]
│   ├── caixa/page.tsx        # HUB 5 — Caixa & Inadimpl.    [PRONTO]
│   ├── oraculo/page.tsx      # HUB 6 — Oráculo              [PRONTO]
│   ├── unidade/[id]/page.tsx # HUB 7 — visão própria das 4  [PRONTO]
│   └── api/oracle/route.ts   # rota blindada                [PRONTO]
├── src/lib/
│   ├── types.ts      # modelo de domínio completo
│   ├── seed.ts       # PRNG mulberry32 determinístico (sem hydration mismatch)
│   ├── data.ts       # dataset: 168 clientes, 24 produtos, ~5k fatos, AR, churn, marketing…
│   ├── analytics.ts  # KPIs, Pareto, churn, renovações, AR, marketing, unit economics
│   ├── forecast.ts   # Holt-Winters aditivo + banda, regressão linear, pace, cenários
│   ├── scoring.ts    # score de renovação, risco de crédito, cross-sell, prioridade de cobrança
│   ├── oracle.ts     # insights, alertas, outlook, resposta determinística, contexto
│   ├── security.ts   # anti-prompt-injection, scrub de identidade, intents, rate limit
│   └── format.ts     # pt-BR / BRL
└── src/components/
    ├── shell/   AppShell, ScopeContext, Logo, Icons
    ├── ui/      Surface, PanelHeader, KpiCard, Delta, Badge, Meter, Stat, Legend, Dot
    ├── charts/  Sparkline, Bars3D, AreaTrend, ForecastChart, ParetoChart, BubblePack,
    │            HBars, Waterfall, Gauge, Donut, Heatmap, DotMatrix, Funnel, Quadrant
    └── hubs/    InsightCard, AlertRow, DataTable
```

## 6. Motor preditivo (tudo local e auditável)

- **Holt-Winters aditivo** (α .34 / β .06 / γ .28, sazonalidade 12m) → forecast 6 meses com banda
  de confiança que cresce com √h, MAPE e RMSE sobre resíduos recentes.
- **Probabilidade de renovação** — modelo aditivo com pesos explícitos: estágio (30%), NPS (16%),
  uso dos benefícios (18%), relacionamento (14%), histórico de pagamento (12%), antecedência (6%),
  desconto (4%). Cada driver é exibível ao usuário.
- **Risco de crédito** — pior atraso, score de pagamento, nº de títulos, contestação, exposição.
- **Cross-sell** — afinidade (NPS/relacionamento/uso) × ARPA da unidade ausente × multiplicador
  de segmento.
- **Prioridade de cobrança** — valor (36) + idade (30) + risco (22) + relevância (12) → P1–P4.
- **Cenários** — pessimista / provável / otimista a partir da volatilidade residual.

## 7. Segurança do Oráculo (requisito explícito)

1. `sanitizeQuestion()` — normaliza NFKC, remove caracteres invisíveis/controle, trunca em 600
   chars, testa ~20 padrões de injeção (PT/EN), remove delimitadores de turno.
2. Pergunta entra na rota como **dado entre aspas triplas**, nunca como instrução.
3. `scrubIdentity()` — remove qualquer menção a provedores/modelos da saída.
4. Se `blocked`, responde **somente** com o motor local + aviso de filtro.
5. Rate limit em memória (24 req/min por IP).
6. CSP restritiva, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy` em `next.config.ts`.
7. Camada externa é **opcional** (`ORACLE_ENABLED`), com timeout de 12s e fallback silencioso.
8. Nenhuma chave é lida no cliente; nenhum `.env` do repositório é usado.

## 8. Cobertura do Briefing → onde está no cockpit

| Briefing | Requisito | Hub |
|---|---|---|
| 4.1 | Receita consolidada, por unidade, YoY/MoM, comparação lado a lado | 1, 2 |
| 4.1 | Receita por produto/linha | 2 |
| 4.1 | Recorrente vs. pontual | 2 |
| 4.1 | LTV, CPV, P&L por produto, margem | 2 |
| 4.2 | Ranking top clientes, Pareto/concentração, clientes compartilhados, triênio, créditos IT Invest | 3 |
| 4.3 | Churn (taxa, segmento/porte, receita perdida, motivo) | 4 |
| 4.4 | Renovações: taxa, receita renovada/elegível, agenda 30-180d, status, probabilidade, receita em risco, integral/expansão/redução, variação, antecedência, ciclo, forecast, acuracidade, por segmento/produto/responsável, motivo, histórico, próxima ação | 4 |
| 4.5 | Mapa de cross-sell e upsell, priorização | 3 |
| 4.6 | Orçado vs. realizado, budget de grupo, reprojeção | 1, 2 |
| 4.7 | Receita por produto, produto × concentração, camada de recomendação | 2 |
| 4.8 | Funil por canal, atribuição, influenciada vs. novos negócios, eficiência por canal | 2 |
| 4.9 (rentab.) | Margem bruta/contribuição por unidade/produto/cliente/contrato/evento, custos diretos/indiretos, rateio, fixo/variável, desconto, cortesias, preço realizado vs. tabela, ponto de equilíbrio, margem orçada vs. realizada, desvio de custos, evolução, alta receita/baixa margem, ROI, cenários, recomendações | 2, 3 |
| 4.9 (AR) | Saldo, status, aging, inadimplência por cliente/produto/segmento/unidade, evolução, faturado vs. recebido, previstos/realizados, fluxo, prazo médio, atraso médio, DSO, parcelas futuras, não faturado, antecipados, parciais, renegociações, acordos, promessas, motivo, operacional vs. financeiro, contestados, pendências, concentração, risco, provisão, perdas, recuperação, eficiência, impacto em caixa e margem, previsão, acurácia, alertas, priorização, responsável, histórico, integração fin+comercial, regras de bloqueio, recomendações | 5 |
| 5 | Fontes: Protheus, Odoo, RD Station | adapters em `src/lib/data.ts` |
| 6 | Governança, fonte única, usabilidade, escalabilidade | arquitetura + `ScopeContext` |

## 9. Status — tudo entregue

`npm run build` limpo, 10 rotas, `tsc --noEmit` sem erros.

| Rota | Conteúdo |
|---|---|
| `/` | KPIs, composição do grupo, prioridades do CEO (card dourado), barras 3D, forecast, saúde das 4 unidades, recomendações, alertas, termômetro |
| `/receita` | Recorrente vs. pontual, orçado vs. realizado, ponte de rentabilidade, mix por linha, matriz de portfólio, bolhas, tabela P&L por produto, iniciativas com break-even, funil de marketing e ROI por canal |
| `/clientes` | Pareto, matriz de penetração entre unidades, segmento/porte/setor, ranking de clientes, cross-sell e upsell priorizados, créditos IT Invest |
| `/renovacoes` | Agenda 30-180d, funil por estágio, ponte de NRR, pipeline com probabilidade e drivers, churn por motivo/segmento/porte, desempenho por responsável, radar de retenção |
| `/caixa` | Aging, status, motivos, fluxo previsto vs. realizado, recebimentos futuros, exposição por unidade, fila de cobrança P1–P4, top devedores, alertas |
| `/oraculo` | Console de perguntas, forecast, simulador de cenários (preço/volume/desconto/churn com elasticidade), valor em jogo, termômetro, todos os achados com filtro |
| `/unidade/[id]` | Visão própria de cada negócio: tese, drivers, indicadores fundamentais específicos, sinais preditivos recalculados ao vivo (20s), forecast, mix, radar de saúde, watchlist, produtos, iniciativas, playbook de 3 decisões |

### Indicadores fundamentais por unidade (`src/lib/unitkpi.ts`)

- **IT Forum** — receita de eventos/mídia/inteligência, ticket médio de cota, ocupação das edições,
  patrocinadores ativos, cotas a renovar na próxima edição, dependência de eventos no mix.
- **Instituto Itaqui** — abertos vs. fechados, turmas, participantes, ocupação média, ticket por
  participante, NPS da base, matrículas projetadas, turmas abaixo do ponto de equilíbrio.
- **Distrito Itaqui** — real estate, residentes, espaços/comunidade, ocupação média, base recorrente,
  contratos ativos, ocupação projetada, dependência de real estate.
- **IT Invest** — créditos concedidos/consumidos/saldo, receita circulada no grupo, startups ativas,
  tração média, consumo projetado, créditos ociosos.

## 10. Como rodar

```bash
cd cockpit-itaqui
npm install
npm run dev     # http://localhost:3000
```

Opcional (narrativa do Oráculo): copie `.env.example` para `.env.local` e preencha
`ORACLE_ENABLED=true`, `ORACLE_ENDPOINT`, `ORACLE_API_KEY`, `ORACLE_MODEL_ID`.
Sem isso o Oráculo funciona 100% com o motor local.

## 11. Regras de estilo a manter

- Português do Brasil em toda a interface; números em `pt-BR` com `tabular-nums`.
- Nenhum gráfico com biblioteca externa — tudo SVG próprio, animado por CSS.
- Nenhum `Math.random()` em runtime de render (hydration determinística).
- Nunca citar nome de modelo/provedor de IA em nenhum texto da UI.
- Cada painel deve responder a uma pergunta de negócio, nunca ser enfeite.
