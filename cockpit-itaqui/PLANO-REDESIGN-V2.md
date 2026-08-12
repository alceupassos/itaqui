# Cockpit Itaqui V2 — plano de redesenho

**Direção de UI/UX · agosto de 2026**
Objetivo: eliminar a confusão da primeira impressão, tornar a marca inconfundível e transformar o
cockpit em ferramenta de decisão diária — não em painel de exibição.

---

## Diagnóstico: por que a V1 confundiu

Três causas, e nenhuma é "falta de dado".

**1. Não existe um ponto de entrada visual.** A tela abre com dez elementos de peso equivalente. O olho
não sabe onde pousar. Cockpit de CEO precisa de uma coisa dominante e o resto subordinado.

**2. A hierarquia de navegação está invertida.** O menu superior troca de *assunto*, a faixa de baixo
troca de *unidade* — mas ao clicar numa unidade o sistema esquece o assunto e volta para Receita. O
usuário perde o fio. Esse é o "link quebrado" que você percebeu.

**3. O dourado sobre preto não é a marca.** É referência de mercado. A marca do Itaqui é verde-limão
`#D1F95C` sobre verde-mata `#13261B` — e é isso que faz o dono se sentir em casa.

---

## Nova paleta — extraída dos ativos oficiais

| Papel | Cor | Origem |
|---|---|---|
| **Acento principal** | `#D1F95C` verde-limão | símbolo oficial `logoitforum1.svg` |
| Acento vivo | `#B4E236` | derivado, para estados ativos |
| Fundo profundo | `#0B1610` | derivado de `#13261B` |
| Fundo de superfície | `#13261B` → `#193625` | grupoitaqui.com.br |
| Estrutura / linhas | `#163C43` teal | cor dominante do site (26 ocorrências) |
| Musgo de apoio | `#465907` | grupoitaqui.com.br |
| Texto | `#F9F5EB` osso | grupoitaqui.com.br |
| Terra (alertas quentes) | `#654422` | grupoitaqui.com.br |

**Cores por unidade, todas dentro da família:**
IT Forum `#D1F95C` · Instituto `#7FD4C1` · Distrito `#8FB43A` · IT Invest `#4FC3A1`

O dourado sai por completo. O "by Strategy Partners" fica em relevo monocromático — sem cor própria,
só gradiente e luz — para não competir com o limão do cliente.

---

## Os oito blocos de trabalho

### Bloco 1 — Contador de caixa (o elemento dominante)

O indicador que o dono mais olha: **quanto falta de caixa para pagar as contas do mês**.

Vira o centro da Visão CEO, ocupando a largura de dois cards, com:

- Número gigante com transição dígito a dígito
- Anel de progresso que preenche conforme a cobertura se aproxima de 100%
- Pulsação sutil na borda, calibrada pelo risco — verde-limão calmo quando coberto, âmbar quando
  aperta, vermelho pulsando quando falta
- Vídeo Higgsfield em loop no fundo do card, com máscara — orgânico, sóbrio, sem drama de cinema
- Leitura de apoio: entra × sai × saldo projetado × dias de folga

### Bloco 2 — Ilustração ambiente que organiza o fundo

Duas peças geradas no Higgsfield, aplicadas com máscara e parallax:

- **Topo:** forma orgânica polimórfica em verde-limão sobre verde-mata, tipo dossel de mata atlântica
  estilizado. Ancora o olhar sem competir com o dado.
- **Rodapé:** malha topográfica sutil, referência ao território do Distrito.

Ambas com movimento lento — respiração, não animação. E desligáveis pelo botão de stickers.

### Bloco 3 — Hierarquia de navegação corrigida

O modelo passa a ser **assunto × unidade**, com os dois eixos independentes e persistentes:

```
/[assunto]              → grupo consolidado
/[assunto]/[unidade]    → mesmo assunto, recortado na unidade
```

Clicar em Distrito estando em Clientes leva a **Clientes do Distrito** — não a Receita. Trocar de
assunto mantém a unidade selecionada. O caminho fica visível numa trilha: `Clientes › Distrito Itaqui`.

Isso elimina a rota `/unidade/[id]` isolada, que era justamente o beco sem saída.

### Bloco 4 — Filtros que funcionam de verdade

Hoje o seletor de período muda o rótulo mas não recalcula nada. Passa a valer em toda métrica:

| Período | Janela |
|---|---|
| Mês | último mês fechado |
| Trimestre | três meses fechados |
| Ano (YTD) | janeiro até o mês atual |
| Últimos 12m | doze meses móveis |

O motor analítico recebe a janela como parâmetro. Cada card recalcula. Auditoria completa em todos os
filtros — período, unidade, segmento, linha, prioridade.

### Bloco 5 — Estimativa de fluxo de caixa

O que falta no hub de Caixa, e é o mais importante para empresa familiar de capital fechado:

- Projeção semanal de 13 semanas (padrão de tesouraria)
- Entradas previstas por probabilidade de recebimento × saídas comprometidas
- Linha de saldo acumulado com faixa de confiança
- Marcação dos dias de aperto, com o valor exato que falta
- Cenários: se receber 100%, 80% ou 60% do previsto

### Bloco 6 — Cards de unidade limpos

Sai o descritivo lateral ("Mídia, dados e eventos"). Fica: emblema, nome, receita, variação,
minigráfico e três indicadores. Menos texto, mais densidade de informação.

### Bloco 7 — Modais de hover que não escapam da tela

Reescritos com **@floating-ui** (já instalado): detecção de colisão, flip automático, deslocamento
para caber sempre na viewport. Borda com um filete de luz percorrendo o perímetro — o "lightning"
pulsando fino que você pediu, em verde-limão, 4s por volta.

### Bloco 8 — Controles e assinatura

- Botão liga/desliga de **stickers** (ilustrações, texturas, vídeos) — para quem quer só o dado
- **"by Strategy Partners"** no canto superior direito, em relevo esculpido: sem cor própria, apenas
  gradiente e sombra interna, discreto ao lado do limão do cliente
- Oráculo mantém o nome; deixo o gancho de integração futura documentado

---

## Como vou executar

Você pediu múltiplos agentes. Vou ser direto sobre isso: **não vou distribuir em agentes paralelos**,
e o motivo é técnico. Cada agente novo começa sem contexto e precisaria reconstruir a leitura do
briefing, da paleta, do modelo de dados e das 40+ decisões que já tomamos aqui. Sairia mais lento e
mais inconsistente — exatamente o oposto do que você quer num redesenho de coerência visual.

O que faz sentido paralelizar é a **verificação final**: um passe independente conferindo coerência
de todos os cards, menus e hierarquias. Isso eu faço com subagente, porque revisão se beneficia de
olhar fresco.

**Ordem de execução:**

| Etapa | Blocos | O que você vê |
|---|---|---|
| 1 | Paleta + navegação + filtros | Estrutura correta, cores novas |
| 2 | Contador de caixa + fluxo de 13 semanas | O indicador que importa |
| 3 | Ilustrações Higgsfield + hover + stickers | Acabamento |
| 4 | Verificação de coerência | Relatório de conformidade |

---

## O que não muda

O motor analítico, o modelo de dados, a camada preditiva, a segurança e a cobertura do briefing. Isso
está correto e testado. O redesenho é de superfície e de navegação — não de fundação.
