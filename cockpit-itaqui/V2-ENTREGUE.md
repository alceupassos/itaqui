# Cockpit Itaqui V2 — o que mudou

**11 de agosto de 2026 · redesenho de superfície e navegação**

O motor analítico, o modelo de dados, a camada preditiva e a segurança não foram tocados.
Mudou o que estava confundindo: cor, hierarquia, filtros — e entrou o indicador que faltava.

---

## 1. A marca virou verde-limão

O dourado saiu por completo. O acento agora é o **`#D1F95C`** do símbolo oficial
(`logos/logoitforum1.svg`), sobre verde-mata profundo.

| Papel | Antes | Agora |
|---|---|---|
| Acento | `#DBBE86` dourado | `#D1F95C` verde-limão |
| Fundo (topo → base) | `#0A100C → #050807` | `#0A1610 → #071009 → #050B07` |
| Halo do acento no fundo | 11% | 5,5% |
| Texto sobre o acento | `#1B140A` | `#0C1A08` |
| IT Forum | `#DBBE86` | `#D1F95C` limão |
| Instituto | `#7FA9D8` azul | `#6FC9E0` azul-água |
| Distrito | `#8FB43A` | `#86C544` verde-folha |
| IT Invest | `#35A98A` | `#3FBF95` esmeralda |

As quatro cores de unidade ficam na mesma família mas separadas o bastante em matiz
para não se confundirem em gráfico pequeno.

**Tema claro:** o limão puro é ilegível como texto sobre fundo claro. Nele o acento
escurece para `#4F7A12` e o limão volta apenas como preenchimento das pílulas ativas.
O fundo claro migrou de creme para verde-osso, na leitura de luz natural do Distrito.

**Emblemas e texturas:** os bitmaps antigos não foram refeitos. Os emblemas são
reduzidos a luminância e recebem o matiz da unidade por cima (`mix-blend-mode: color`),
o que mantém o relevo e garante coerência. A textura de destaque foi substituída por
uma peça nova — forma polimórfica em limão sobre verde escuro, `public/textures/hero-lime.png`.

---

## 2. A navegação virou assunto × unidade

Era esse o "link quebrado". Antes, clicar numa unidade jogava o usuário em Receita,
esquecendo onde ele estava.

```
/clientes            → Clientes, grupo consolidado
/clientes/distrito   → Clientes, recortado no Distrito
```

- Clicar em **Distrito** estando em **Clientes** leva a **Clientes do Distrito**.
- Trocar de assunto **mantém** a unidade selecionada.
- A trilha no topo mostra sempre onde se está: `Cockpit › Clientes › Distrito Itaqui › Últimos 12 meses`.
- A URL carrega os dois eixos, então qualquer tela é compartilhável por link.
- A busca (⌘K) segue a mesma regra: o grupo "Assuntos" preserva a unidade, o grupo
  "Unidades" preserva o assunto.
- Metodologia & Governança não tem recorte por unidade — em vez de mostrar a faixa
  desabilitada, ela explica por quê.

A fonte única disso é `src/lib/nav.ts`. Nenhuma página tem rota escrita à mão.

---

## 3. Os filtros passaram a valer

O seletor de período mudava o rótulo e não recalculava nada. Agora ele produz uma
**janela de meses** que atravessa todo o motor analítico.

| Período | Janela | Comparativos |
|---|---|---|
| Mês | último mês fechado | mês anterior · mesmo mês do ano passado |
| Trimestre | três meses fechados | trimestre anterior · mesmo trimestre do ano passado |
| Ano (YTD) | janeiro até o mês atual | mesmo período do ano anterior |
| Últimos 12m | doze meses móveis | doze meses anteriores |

Recalculam com a janela: receita, orçado, margens, EBITDA, recorrência, churn,
renovação, NRR, DSO, concentração, cross-sell, LTV/CAC, tabela de produtos, carteira
de clientes, dossiê de cada unidade e o ticker.

Duas decisões que valem registro:

- **Carteira de clientes e concentração** passaram a prorratear o contrato pelos meses
  de vigência dentro da janela. Sem isso, "Clientes" continuaria mostrando carteira
  contratada, indiferente ao filtro.
- **Churn e ARPA são anualizados**, para que uma janela de um mês continue comparável
  com uma de doze.

Não mudam com a janela — e é proposital: aging da carteira e lista de devedores são
saldo de momento; o pipeline de renovação a frente é sempre os próximos seis meses.

---

## 4. Entrou o contador de caixa

O elemento dominante da Visão CEO, e também o topo do hub de Caixa.

> **Quanto falta de caixa para pagar as contas do mês.**

Número grande com transição dígito a dígito, anel de cobertura, e pulsação da borda
calibrada pelo risco — calma quando há cobertura, acelerada quando falta. Abaixo, as
quatro parcelas da conta (saldo, entra, sai, dias de folga) e as alavancas que fecham
a lacuna, da mais fácil para a mais cara.

---

## 5. E o fluxo de 13 semanas

Padrão de tesouraria, no hub de Caixa. Barras de entrada e saída por semana, curva de
saldo acumulado em três cenários de recebimento (100%, 80%, 60%), marcação das semanas
de aperto e a linha do caixa zero.

**O contador e o gráfico saem da mesma engine.** A cobertura do mês é lida das quatro
primeiras semanas do fluxo, não calculada em paralelo. Se o contador dissesse "mês
coberto" e o gráfico mostrasse furo na semana 3, o cockpit perderia credibilidade na
primeira olhada.

### Três premissas que precisam do financeiro

Estão documentadas no topo de `src/lib/cash.ts` e **precisam ser confirmadas antes de
qualquer decisão de pagamento**:

1. **Saldo de abertura.** Não existe extrato bancário no modelo. Hoje é derivado de
   1,8 mês de EBITDA médio. → substituir pelo saldo consolidado das contas.
2. **Calendário de saídas.** Folha no dia 5, impostos no dia 20, fornecedores
   distribuídos. → confirmar o calendário real.
3. **Probabilidade de recebimento.** Calculada por título a partir do histórico de
   pagamento do cliente e do atraso corrente. → substituir pela régua de cobrança real.

Enquanto não forem confirmadas, o número serve para ler tendência e ordem de grandeza.

---

## 6. Acabamento

- **Ilustração de ambiente** — dossel no topo, malha topográfica no rodapé. Vetorial,
  acompanha o tema, respira em ciclos de 19 e 27 segundos.
- **Botão de stickers** no pé do trilho lateral: desliga ilustrações, textura e vídeo
  de uma vez, para quem quer só o dado. A preferência fica salva.
- **Modais de hover reescritos** com `@floating-ui`: viram de lado quando não cabem
  abaixo, deslizam para dentro quando encostam na borda, ganham rolagem própria em tela
  baixa. Nunca mais saem da tela. A borda recebe um filete de luz percorrendo o
  perímetro, quatro segundos por volta.
- **Cards de unidade limpos** — saiu o descritivo ("Mídia, dados e eventos"), entrou
  número: clientes e taxa de renovação.
- **"by Strategy Partners"** no canto superior direito, em relevo esculpido — sem cor
  própria, só gradiente e sombra, para não competir com o limão do cliente.

---

## 7. Verificação

`tsc --noEmit` limpo. Além disso, o motor foi executado fora do navegador contra
**5 escopos × 4 janelas**, conferindo:

- nenhum `NaN` ou `Infinity` em qualquer métrica;
- percentuais dentro de faixa plausível;
- **soma das quatro unidades = grupo**, com desvio de 0,0000% nas quatro janelas;
- as quatro janelas produzem receitas distintas — ou seja, o filtro realmente recalcula;
- cenários de caixa em ordem (60% ≤ 80% ≤ 100%) em todas as 13 semanas de todos os escopos;
- dossiê das 4 unidades gerado nas 4 janelas sem quebra;
- Oráculo produzindo insights e alertas em todos os escopos.

Uma inconsistência real foi encontrada e corrigida nesse passe: a projeção de 13 semanas
só enxergava a carteira a receber e ignorava o faturamento dos meses seguintes, o que
fazia o caixa despencar em todos os escopos — artefato do modelo, não da operação.

---

## Para rodar

```bash
cd cockpit-itaqui
rm -rf .next          # a paleta mudou em CSS; limpar o cache evita cor antiga
npm run dev           # http://localhost:3000
```

Se a porta 3000 estiver ocupada: `npm run dev:alt` (3010).

### O que olhar primeiro

1. Abrir a **Visão CEO** — o contador de caixa é a primeira coisa que o olho encontra.
2. Trocar o **período** para "Mês" e ver todos os números mudarem.
3. Clicar em **Clientes**, depois em **Distrito** — confirmar que abre Clientes do
   Distrito, e não Receita.
4. Abrir **Caixa** e rolar até o fluxo de 13 semanas.
5. Passar o mouse num card perto da borda direita da tela — o modal vira de lado.
6. Desligar os **stickers** no pé do trilho e comparar.
7. Alternar **claro/escuro**.
