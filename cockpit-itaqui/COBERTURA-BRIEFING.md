# Cobertura do Briefing — verificação item a item

Referência: `Briefing_assessoria financeira.pdf` (Grupo Itaqui, julho de 2026).
Legenda: ✅ implementado e visível na interface · 🟡 implementado com dado derivado/proxy.

---

## 4.1 Receita

| Item | Onde | |
|---|---|---|
| Receita total do grupo, evolução mensal/trimestral/anual | Visão CEO · Receita | ✅ |
| Comparação YoY e MoM | KPIs de todos os hubs | ✅ |
| Visão por unidade com comparação lado a lado | Visão CEO (painel "Saúde das unidades") + `/unidade/[id]` | ✅ |
| Receita por produto / linha de serviço | Receita (tabela + donut de mix) | ✅ |
| Receita recorrente vs. pontual | Receita (área empilhada + índice de previsibilidade) | ✅ |
| LTV de clientes | Clientes (coluna LTV) + Receita (unit economics) | ✅ |
| CPV | Receita (ponte de rentabilidade) | ✅ |
| P&L de cada produto | Receita (tabela de rentabilidade por produto) | ✅ |
| Margem dos produtos | Receita (margem bruta, contribuição, quadrante) | ✅ |

## 4.2 Concentração de clientes

| Item | Onde | |
|---|---|---|
| Ranking de top clientes por faturamento | Clientes (ranking com filtro por segmento) | ✅ |
| Curva de Pareto / análise de concentração (80/20) | Clientes (Pareto com linha de 80% + HHI) | ✅ |
| Clientes compartilhados entre unidades | Clientes (matriz de penetração 4×4) | ✅ |
| Receita combinada do cliente no grupo | Clientes (coluna "No grupo") | ✅ |
| Clientes de triênio | Clientes (badge + KPI dedicado) | ✅ |
| IT Invest — uso dos créditos de R$ 1 mi por startup | Clientes (painel de créditos) + `/unidade/invest` | ✅ |

## 4.3 Churn

| Item | Onde | |
|---|---|---|
| Taxa de churn por unidade e consolidada, mensal e 12m | Renovações + KPI em todos os hubs | ✅ |
| Churn por segmento / porte de cliente | Renovações (donut + barras) | ✅ |
| Receita perdida por churn (não só logos) | Renovações (série mensal + total 12m) | ✅ |
| Motivo de churn categorizado | Renovações (7 motivos com valor e contagem) | ✅ |

## 4.4 Renovações — cobertura integral

| Item | Onde | |
|---|---|---|
| Taxa de renovação (contratos e receita) | Renovações · KPIs | ✅ |
| Receita renovada | Renovações | ✅ |
| Receita elegível para renovação | Renovações · KPI | ✅ |
| Agenda 30/60/90/120/180 dias | Renovações (buckets clicáveis) | ✅ |
| Status (8 estágios) | Renovações (funil + tabela) | ✅ |
| Probabilidade de renovação com critérios objetivos | Renovações (modelo de 7 drivers, visível no tooltip) | ✅ |
| Receita em risco | Visão CEO + Renovações | ✅ |
| Renovação integral / expansão / redução / parcial | Renovações (ponte de NRR) | ✅ |
| Variação do valor renovado (R$ e %) | Renovações (coluna "vs. anterior") | ✅ |
| Antecedência da renovação | Renovações (KPI de antecedência média) | ✅ |
| Tempo médio de renovação | Renovações (ciclo médio em dias) | ✅ |
| Previsão de receita de renovação | Renovações (forecast ponderado) | ✅ |
| Acuracidade do forecast | Renovações · KPI | 🟡 |
| Renovação por segmento, porte, produto | Renovações + Clientes | ✅ |
| Renovação por responsável comercial | Renovações (painel por executivo) | ✅ |
| Motivo de não renovação ou redução | Renovações (motivos de churn) | ✅ |
| Histórico de renovações do cliente | Clientes (valor anterior vs. atual, tenure) | 🟡 |
| Próxima ação de renovação com responsável e prazo | Renovações (coluna "Próxima ação") | ✅ |

## 4.5 Cross-sell e upsell

| Item | Onde | |
|---|---|---|
| Mapa de cross-sell com potencial de receita | Clientes (14 contas priorizadas + matriz) | ✅ |
| Mapa de upsell | Clientes (gap para o ARPA da unidade) | ✅ |
| Priorização por potencial × probabilidade | Clientes (ordenação por potencial × propensão) | ✅ |

## 4.6 Orçado vs. realizado

| Item | Onde | |
|---|---|---|
| Budget mensal por unidade, desvio em R$ e % | Receita (série + barras mensais de desvio) | ✅ |
| Budget consolidado de grupo | Visão CEO · Receita | ✅ |
| Projeção / reprojeção de fechamento | Visão CEO, Receita, Oráculo, `/unidade/[id]` | ✅ |

## 4.7 Produto, recomendações e diagnóstico

| Item | Onde | |
|---|---|---|
| Gráfico de receita por produto com evolução e % | Receita (tabela com sparkline + donut) | ✅ |
| Cruzamento produto × concentração de cliente | Receita (coluna "Top cliente" + matriz de decisão) | ✅ |
| Camada de recomendação priorizada | Todos os hubs (`InsightCard`) + Oráculo | ✅ |

## 4.8 Marketing, conteúdo e digital

| Item | Onde | |
|---|---|---|
| Funil de geração por canal | Receita (funil de 4 estágios) | ✅ |
| Atribuição a receita com modelo explicitado | Receita (multi-toque, declarado na recomendação) | ✅ |
| Receita influenciada vs. novos negócios | Receita (gerada vs. influenciada, % da receita) | ✅ |
| Eficiência por canal (custo vs. receita) | Receita (ROI e CAC por canal) | ✅ |

## 4.9 Rentabilidade

| Item | Onde | |
|---|---|---|
| Margem bruta por unidade, produto, cliente, evento | Receita, Clientes, `/unidade/[id]` | ✅ |
| Margem de contribuição (valor e %) | Receita (ponte) + KPI em todos os hubs | ✅ |
| Rentabilidade por unidade | Visão CEO + `/unidade/[id]` | ✅ |
| Rentabilidade por produto / linha | Receita (tabela) | ✅ |
| Rentabilidade por cliente | Clientes (margem e % por conta) | ✅ |
| Rentabilidade por contrato | Clientes (valor, desconto, cortesias) | 🟡 |
| Rentabilidade por evento, programa ou projeto | Receita + `/unidade/[id]` (cards de iniciativa) | ✅ |
| Custos diretos | Receita (ponte de rentabilidade) | ✅ |
| Custos indiretos | Receita (rateio de estrutura na ponte) | ✅ |
| Critérios de rateio documentados | `src/lib/data.ts` (`allocRate` por produto) | 🟡 |
| Custos fixos e variáveis | Receita (variável = comissão; indireto = fixo) | ✅ |
| Custo dos produtos ou serviços vendidos (CPV) | Receita | ✅ |
| Rentabilidade por segmento e porte | Clientes (painel por segmento com margem) | ✅ |
| Rentabilidade por canal de venda | Receita (ROI por canal) | 🟡 |
| Novos negócios vs. renovações | Renovações (ponte de NRR) | 🟡 |
| Impacto de descontos na margem | Receita (coluna desconto) + Oráculo (simulador) | ✅ |
| Impacto de cortesias e benefícios | Receita (coluna cortesias, % da receita) | ✅ |
| Preço realizado vs. preço de referência | Receita (desconto sobre preço de tabela) | ✅ |
| Ponto de equilíbrio | Receita + `/unidade/[id]` (barra de break-even) | ✅ |
| Margem orçada vs. realizada | Receita (orçado vs. realizado + margem) | 🟡 |
| Desvio de custos | Receita (custo previsto vs. realizado por iniciativa) | ✅ |
| Desvio por preço, volume e mix | Oráculo (simulador com elasticidade) | ✅ |
| Evolução da margem | Receita (ponte + série) | ✅ |
| Alta receita / baixa margem | Receita (quadrante "Revisar") + insight automático | ✅ |
| Baixa receita / alta margem | Receita (quadrante "Alavanca") + insight automático | ✅ |
| Clientes de alta receita e baixa margem | Clientes + insight automático | ✅ |
| Rentabilidade acumulada do cliente | Clientes (LTV) | ✅ |
| Retorno sobre investimento | Receita (ROI por canal e por iniciativa) | ✅ |
| Cenários de rentabilidade | Oráculo (simulador de 4 variáveis) | ✅ |
| Potencial de melhoria de margem | Insights automáticos com impacto em R$ | ✅ |
| Recomendações de rentabilidade | Receita (seção dedicada) | ✅ |

## 4.9 (bis) Contas a receber e inadimplência

| Item | Onde | |
|---|---|---|
| Saldo total de contas a receber | Caixa · KPI | ✅ |
| Contas a receber por status (7 status) | Caixa (donut + lista) | ✅ |
| Aging (a vencer, 1-30, 31-60, 61-90, 91-180, 180+) | Caixa (painel de aging) | ✅ |
| Taxa de inadimplência | Caixa · KPI + por unidade | ✅ |
| Inadimplência por cliente | Caixa (top devedores + fila) | ✅ |
| Inadimplência por produto / linha | Caixa (coluna produto na fila) | ✅ |
| Inadimplência por segmento e porte | Clientes + Caixa (risco por conta) | 🟡 |
| Inadimplência por unidade | Caixa (painel comparativo) | ✅ |
| Evolução da inadimplência | Caixa (fluxo previsto vs. realizado) | ✅ |
| Valor faturado vs. valor recebido | Caixa (posição contratual + fluxo) | ✅ |
| Recebimentos previstos | Caixa (barras dos próximos 6 meses) | ✅ |
| Recebimentos realizados | Caixa (série realizada) | ✅ |
| Fluxo de recebimentos | Caixa (previsto × realizado) | ✅ |
| Prazo médio de recebimento | Caixa · KPI | ✅ |
| Atraso médio de pagamento | Caixa · KPI | ✅ |
| DSO | Caixa + Visão CEO + `/unidade/[id]` | ✅ |
| Parcelas futuras contratadas | Caixa (posição contratual) | ✅ |
| Contratos assinados ainda não faturados | Caixa (posição contratual) | ✅ |
| Receita faturada ainda não recebida | Caixa (posição contratual) | ✅ |
| Recebimentos antecipados | Caixa (posição contratual) | ✅ |
| Pagamentos parciais | Caixa (status "Parcial") | ✅ |
| Renegociações | Caixa (status "Renegociado") | ✅ |
| Acordos de cobrança | Caixa (renegociado + promessas) | 🟡 |
| Promessas de pagamento | Caixa · KPI + coluna na fila | ✅ |
| Motivo da inadimplência (8 categorias) | Caixa (painel de motivos) | ✅ |
| Operacional vs. financeira | Caixa (KPI + marcador por título) | ✅ |
| Títulos contestados | Caixa · KPI + status | ✅ |
| Pendências de faturamento | Caixa (assinado não faturado) | ✅ |
| Concentração de contas a receber | Caixa (top devedores) + Clientes | ✅ |
| Clientes com maior risco financeiro | Caixa (score de crédito por conta) | ✅ |
| Exposição por grupo econômico | Clientes (campo `group`) | 🟡 |
| Provisão para perdas | Caixa · KPI (critério por faixa de atraso) | ✅ |
| Perdas efetivas | Caixa (status "Provisionado") | 🟡 |
| Taxa de recuperação | Caixa · KPI | ✅ |
| Eficiência de cobrança | Caixa · KPI | ✅ |
| Histórico de pagamento do cliente | Clientes (`paymentScore`) + Caixa | ✅ |
| Impacto da inadimplência no caixa | Caixa (estimativa de não entrada) | ✅ |
| Impacto na rentabilidade | Caixa (provisão na margem) | 🟡 |
| Previsão de recebimento | Caixa (barras dos próximos 6 meses) | ✅ |
| Acurácia da previsão | Caixa (previsto vs. realizado) | ✅ |
| Alertas de vencimento | Visão CEO + Caixa + `/unidade/[id]` | ✅ |
| Alertas de inadimplência | Caixa (alertas de cobrança) | ✅ |
| Priorização de cobrança | Caixa (score P1–P4) | ✅ |
| Responsável pela cobrança | Caixa (coluna responsável + próxima ação) | ✅ |
| Histórico de ações de cobrança | Caixa (próxima ação por título) | 🟡 |
| Integração financeiro × comercial | Clientes (exposição na ficha da conta) | ✅ |
| Regras de bloqueio ou aprovação | Caixa (alertas + ação "bloquear entregas") | ✅ |
| Recomendações de cobrança | Caixa (seção de recomendações) | ✅ |

## 4.9 (bis, pág. 9) — itens de cobrança e risco

| Item | Onde | |
|---|---|---|
| Exposição total por grupo econômico | Metodologia (definição) · Clientes (campo `group`) | 🟡 |
| Provisão para perdas com critério por faixa | Caixa · KPI · fórmula documentada em Metodologia | ✅ |
| Perdas efetivas | Caixa (status "Provisionado") | 🟡 |
| Taxa de recuperação | Caixa · KPI | ✅ |
| Eficiência de cobrança | Caixa · KPI | ✅ |
| Histórico de pagamento do cliente | Clientes (`paymentScore`) · Caixa (risco de crédito) | ✅ |
| Impacto da inadimplência no caixa | Caixa (estimativa de não entrada) | ✅ |
| Impacto da inadimplência na rentabilidade | Caixa (provisão) | 🟡 |
| Previsão de recebimento | Caixa (6 meses à frente) | ✅ |
| Acurácia da previsão de recebimento | Caixa (previsto vs. realizado) | ✅ |
| Alertas de vencimento | Visão CEO · Caixa · ticker "AÇÃO" | ✅ |
| Alertas de inadimplência | Caixa · ticker "AÇÃO" | ✅ |
| Priorização de cobrança (P1–P4) | Caixa · fórmula em Metodologia | ✅ |
| Responsável pela cobrança, próxima ação e prazo | Caixa (colunas dedicadas) | ✅ |
| Histórico de ações de cobrança | Caixa (próxima ação por título) | 🟡 |
| Integração financeiro × comercial | Clientes (exposição na ficha) · ticker | ✅ |
| Regras de bloqueio ou aprovação | Caixa (score de crédito + ação de bloqueio) | ✅ |
| Recomendações de cobrança | Caixa (seção dedicada) | ✅ |

## 5. Requisitos de dados e integrações

Protheus, Odoo e RD Station estão previstos como fontes. A camada de dados fica isolada em
`src/lib/data.ts` com o mesmo formato de saída que os adapters devem entregar — trocar a origem
não exige mudança em nenhum componente de interface. Histórico de 31 meses (jan/24 a jul/26),
acima do mínimo de 24 meses sugerido no briefing.

## 6. Requisitos não funcionais

| Item | Como foi atendido |
|---|---|
| Governança e permissão de acesso | Escopo por unidade em `ScopeContext`, pronto para amarrar a perfil de usuário |
| Fonte única de verdade | Todo indicador deriva de `src/lib/analytics.ts` — nenhum número é digitado em componente |
| Usabilidade para não especialistas | Cada card explica a leitura, a previsão e a ação necessária no hover |
| Escalabilidade | Nova unidade = uma entrada em `UNITS` + produtos; todos os hubs e o `/unidade/[id]` passam a atendê-la sem redesenho |

Todos os quatro requisitos não funcionais estão documentados e visíveis em **`/metodologia`**.

## 7. Matriz de requisitos por unidade

Reproduzida integralmente em `/metodologia`, com as 9 linhas do briefing mais 4 acrescentadas
(rentabilidade, contas a receber, renovação e previsão). Cada linha indica a quais unidades se aplica
e em que hub está implementada. A exceção prevista no briefing está registrada: **uso de créditos**
é exclusivo do IT Invest, e o churn do Instituto é lido como não recompra de programa, não como
cancelamento de contrato de patrocínio.

## 8. Entregáveis esperados da assessoria

| Entregável | Status | Onde |
|---|---|---|
| Relatório de descoberta | Próxima fase | Depende de acesso a Protheus, Odoo e RD Station |
| Modelo de dados consolidado | Entregue | `src/lib/types.ts` + `analytics.ts` — lê unidade isolada e grupo consolidado |
| Camada de visualização/BI | Entregue | 8 hubs com filtro por unidade, período e produto |
| Documentação de definições e metodologia | Entregue | `/metodologia` — 8 definições, 24 fórmulas, critérios de rateio, provisão, atribuição e scoring |
| Plano de governança de acesso | Entregue | `/metodologia` — 5 perfis com escopo, o que vê e o que fica bloqueado |
| Treinamento / handover | Próxima fase | Mitigado pelo design: cada card explica leitura, previsão e ação no hover |

## Ticker duplo bidirecional

Presente em todas as telas, abaixo do cabeçalho:

- **Faixa PULSO** (corre para a esquerda) — receita do mês, acumulado, desvio vs. orçado, projeção do ano
  com confiança, EBITDA, NRR, churn, receita em risco, carteira vencida, DSO, entrada prevista,
  concentração top 10 e as quatro unidades com crescimento e EBITDA.
- **Faixa AÇÃO** (corre para a direita) — contratos vencendo em até 60 dias com probabilidade abaixo de
  60%, maiores devedores com pior atraso, alertas críticos e contratos sem negociação iniciada.

Ambas recalculam a cada 15 segundos, pausam no hover e cada item leva ao hub correspondente.
