---
title: "Cockpit Itaqui"
subtitle: "Manual de uso executivo"
date: "Agosto de 2026"
lang: pt-BR
---

# O que este cockpit é

Uma leitura única dos números do Grupo Itaqui e das suas quatro empresas — IT Forum, Instituto Itaqui, Distrito Itaqui e IT Invest.

Ele não substitui o ERP nem o sistema contábil. Substitui a planilha que alguém monta na véspera da reunião, e a discussão sobre de onde veio cada número.

**Os dados são sintéticos, de demonstração.** São gerados por modelo, coerentes entre si, mas não são os números reais do grupo. Servem para avaliar o produto, não para decidir.

\newpage

# Como o cockpit se organiza

Tudo se move em **dois eixos independentes**.

O **assunto** é o que você quer saber: Visão CEO, Receita, Clientes, Renovações, Caixa, Oráculo, Metodologia.

A **unidade** é sobre quem: o grupo consolidado ou uma das quatro empresas.

Os dois se combinam livremente e nunca se atrapalham. Estando em Clientes e clicando em Distrito, você vai para **Clientes do Distrito** — não volta para o início. Trocando de assunto, a unidade em foco permanece.

A trilha no alto mostra sempre onde você está: `Cockpit › Clientes › Distrito Itaqui › Últimos 12 meses`. E a URL carrega os dois eixos, então qualquer tela é compartilhável por link — quem abrir vê exatamente o mesmo recorte.

## O filtro de período

Quatro janelas, e todas recalculam o cockpit inteiro:

| Período | O que abrange | Compara com |
|---|---|---|
| Mês | último mês fechado | mês anterior e mesmo mês do ano passado |
| Trimestre | três meses fechados | trimestre anterior e mesmo trimestre do ano passado |
| Ano (YTD) | janeiro até o mês atual | mesmo período do ano anterior |
| Últimos 12m | doze meses móveis | doze meses anteriores |

Mudam com a janela: receita, orçado, margens, EBITDA, recorrência, churn, renovação, NRR, DSO, concentração, cross-sell, LTV/CAC, a tabela de produtos, a carteira de clientes e o dossiê de cada unidade.

**Não mudam, e é proposital:** o aging da carteira vencida e a lista de devedores são saldo de momento, não fluxo de período. O pipeline de renovação é sempre os próximos seis meses — renovação que vence depois não é decisão desta semana.

\newpage

# As sete telas

## Visão CEO

A tela de abertura. Tenta caber inteira numa olhada.

O **contador de caixa** domina o topo e responde à pergunta mais dura do mês: dá para pagar as contas. O anel sólido é o dinheiro que já está na conta contra o total a pagar — sobe conforme os recebimentos entram. O anel fraco atrás é onde a conta fecha somando o que está previsto. O número grande é quanto sobra ou falta.

O **briefing do dia** traz as decisões que concentram a maior parte do valor em jogo nas próximas quatro semanas, cada uma com prazo, valor e responsável.

A **composição do grupo** mostra quanto da receita vem de cada unidade. A barra soma sempre 100%: serve para ver dependência e desequilíbrio, não crescimento.

Abaixo, projeção do ano com banda de confiança, comparativo entre as quatro unidades e as prioridades do CEO ordenadas por impacto.

## Receita e Rentabilidade

De onde vem o faturamento e o que sobra dele.

Receita contra orçado mês a mês — a distância entre as duas linhas é o que precisa de explicação na reunião, e o desvio aparece antes do fechamento.

A cascata **do faturamento ao resultado** mostra onde o dinheiro se perde: custo direto, comissão, desconto concedido, cortesia e rateio. Cada degrau é uma alavanca diferente.

O gráfico de **receita contra margem** revela o problema silencioso: produtos que giram volume e entregam pouca contribuição, quase sempre por desconto.

## Clientes e Concentração

Quem sustenta o grupo e o quanto isso é arriscado.

A **concentração** mostra quantas contas somam 80% da receita. Quanto menos contas, mais o ano depende de conversas individuais correrem bem.

O **cross-sell** é a métrica que justifica o grupo existir como grupo: conta atendida por duas unidades sai muito menos que conta atendida por uma. Há também a lista de contas que já confiam em uma unidade e não compram das outras — as conversas mais baratas de ter.

A carteira prorrateia o contrato pelos meses de vigência dentro da janela. Por isso os valores mudam quando você troca o período.

## Renovações e Churn

O que está em jogo nos próximos meses.

**NRR** é receita líquida de retenção: quanto a base existente cresceu ou encolheu sem contar cliente novo. Acima de 100% a carteira se paga sozinha; abaixo, cada mês começa no negativo.

A **ponte da receita** mostra a origem do crescimento — quanto veio de expansão, quanto se perdeu em redução, quanto sumiu em churn.

O **motivo da perda** vem na palavra do cliente. Preço e corte de budget pedem respostas opostas: uma é margem, a outra é timing.

## Caixa e Inadimplência

Se o dinheiro chega na hora.

O **fluxo de 13 semanas** é padrão de tesouraria: entradas e saídas por semana, com saldo acumulado em três cenários de recebimento — 100%, 80% e 60%. As semanas de aperto ficam marcadas.

O contador de caixa e este gráfico saem da **mesma engine**. A cobertura do mês é lida das quatro primeiras semanas do fluxo, não calculada em paralelo — se um dissesse "coberto" e o outro mostrasse furo na semana 3, o cockpit perderia credibilidade na primeira olhada.

A **fila de cobrança** ordena por valor em jogo cruzado com chance de recuperação. Título muito antigo desce na fila mesmo sendo grande, porque recuperação cai com o tempo.

## Oráculo

Perguntas em português sobre os números do cockpit, por escrito ou por voz.

O **simulador de cenários** move preço, volume, desconto e churn e recalcula receita e margem. Usa elasticidade — subir preço reduz volume — para não produzir cenário que só existe no papel.

O **diagnóstico** lista o que está fora do padrão, ordenado por valor em jogo, com a evidência que sustenta cada item e quem responde por ele.

## Metodologia e Governança

A fórmula de cada indicador e de onde vem cada dado. É a tela que sustenta a discussão quando alguém questiona um número.

Vale para o grupo inteiro — por isso não tem recorte por unidade.

\newpage

# Conversar com o Adit

O Adit é o analista do cockpit. O nome vem de **Adelson**, fundador, com o **IT** do IT Forum — a revista que deu origem ao grupo.

## Por voz

O ícone de onda fica à direita do campo de busca. Um clique abre a conversa; o navegador pedirá autorização do microfone na primeira vez.

É conversa de verdade, não pergunta e resposta: você pode **interromper no meio da frase**, mudar de assunto, pedir para repetir.

Enquanto a conversa está de pé, um ícone flutua no canto inferior direito, orbitando devagar. Ele acende quando o Adit está falando. **Esc encerra**, ou um clique no próprio ícone.

O Adit também **muda a tela por voz**:

- *"Abre a receita do IT Forum"* — troca assunto e unidade
- *"Muda para o Distrito"* — troca só a unidade, mantém o assunto
- *"Volta para o grupo"* — volta ao consolidado
- *"Quanto está vencido?"* — consulta sem sair da tela

A conversa sobrevive à troca de tela: você pode navegar falando e continuar perguntando.

## Por escrito

No hub Oráculo há um campo de texto com sugestões de perguntas. Mesma resposta, mesmo motor.

Ali há também um botão de microfone, e ele faz coisa diferente do ícone de onda da barra: em vez de abrir conversa, **dita a pergunta** — o que você fala vira texto no campo, e a resposta é falada de volta. Uma pergunta por vez, sem canal aberto. Útil quando você quer ver a resposta escrita e ouvir ao mesmo tempo.

## De onde vêm os números

Esta é a regra que sustenta a confiança: **o Adit nunca responde um número de cabeça**. Toda pergunta sobre indicador vira uma consulta ao motor analítico do cockpit — o mesmo cálculo que alimenta a tela. Ele escolhe as palavras; o motor escolhe os números.

Se você perguntar a mesma coisa duas vezes, recebe o mesmo valor.

\newpage

# Consultar pelo seu ChatGPT

O cockpit publica uma consulta autenticada que o **ChatGPT** pode usar. Assim dá para perguntar sobre os números do grupo dentro da sua própria conversa, sem abrir o cockpit.

## Como ligar

1. No servidor, gere a chave: `npm run gpt:token`
2. No ChatGPT, vá em **Explorar GPTs › Criar › Configurar › Criar nova ação**
3. Em autenticação, escolha **Chave de API**, tipo **Bearer**, e cole a chave
4. Em **Importar de URL**, informe:
   `https://itaqui.strategypartners.com.br/api/gpt/openapi.json`
5. Cole as instruções que o comando imprimiu

## O que esperar

A resposta traz o texto da análise, os indicadores que a sustentam e um aviso sobre a natureza dos dados. O ChatGPT escreve com as próprias palavras, mas os números vêm do cockpit.

**A chave é individual e dá acesso de leitura a todos os indicadores.** Ela vai no campo de autenticação da ação — nunca nas instruções do GPT nem no texto da conversa, onde poderia ser repetida. Se vazar, gere outra e troque nos dois lados.

\newpage

# Controles da tela

## No alto, à direita

**Modo explicativo (?)** — com ele aceso, passar o mouse sobre qualquer botão, indicador ou gráfico abre uma explicação curta do que aquilo é e por que está na tela. Sai com Esc. Os 75 cards do cockpit estão cobertos.

**Ilustrações e texturas** — desliga a camada decorativa. Nenhum número muda; só some o que está em volta. Útil para projetor ou impressão.

**Tickers** — mostra ou oculta as duas faixas do topo. PULSO traz os indicadores do grupo; AÇÃO traz o que vence, o que está atrasado e quem responde.

**Tema claro e escuro** — troca a paleta inteira.

**Avisos (sino)** — o número indica quantos alertas estão abertos. Ligado, um card entra pela direita, fica alguns segundos e sai, revezando entre eles. Passar o mouse mostra a lista completa; clicar num item abre o detalhe.

**Configurações de avisos (engrenagem)** — define de quanto em quanto tempo um aviso aparece, quanto tempo fica e quais severidades podem interromper. O padrão só deixa passar críticos e atenção: oportunidade e resultado positivo são leitura, não interrupção.

## Na linha das unidades

**Busca (⌘K)** — vai direto a qualquer assunto, unidade ou cliente. Segue a mesma regra da navegação: escolher um assunto preserva a unidade, escolher uma unidade preserva o assunto.

**Onda de voz** — abre a conversa com o Adit.

\newpage

# O que ainda precisa de confirmação

O fluxo de caixa depende de três premissas que só o financeiro do Itaqui pode confirmar:

**Saldo de abertura.** Não há extrato bancário no modelo. Hoje é derivado do EBITDA médio. Deve ser substituído pelo saldo consolidado das contas.

**Calendário de saídas.** Folha no dia 5, impostos no dia 20, fornecedores distribuídos. Precisa ser confirmado contra o calendário real.

**Probabilidade de recebimento.** Calculada por título a partir do histórico do cliente e do atraso corrente. Deve ser substituída pela régua de cobrança em vigor.

Enquanto não forem confirmadas, os números de caixa servem para ler tendência e ordem de grandeza — não para decidir pagamento.

\newpage

# Perguntas frequentes

**Os números são reais?**
Não. A base é sintética, gerada por modelo e coerente entre si, para demonstrar o produto. Toda resposta do Adit carrega esse aviso.

**Por que o IT Invest às vezes não tem alertas?**
Porque não há nada fora do padrão nessa unidade na janela escolhida. O sino aparece sem contador — é o comportamento correto.

**Troquei o período e alguns números não mudaram.**
O aging da carteira e a lista de devedores são saldo de momento, não fluxo. O pipeline de renovação é sempre os próximos seis meses. Está descrito em Metodologia.

**O microfone não abre.**
São duas camadas de permissão. A do site, no ícone à esquerda da barra de endereço. E a do sistema: no macOS, Ajustes do Sistema › Privacidade e Segurança › Microfone, com o navegador ligado. A segunda é a esquecida.

**A conversa caiu sozinha.**
A sessão de voz tem duração máxima. Um clique no ícone retoma.

**Posso compartilhar uma tela específica?**
Sim. A URL carrega assunto e unidade — quem abrir vê o mesmo recorte.

\newpage

# Onde está cada item do briefing

Mapeamento direto entre o briefing de julho de 2026 e o cockpit. A coluna do meio diz onde encontrar; a última diz o estado.

**Coberto** significa entregue e navegável. **Parcial** significa que a leitura existe mas não em toda a abertura pedida. **Depende de dado** significa que o cockpit tem o lugar, mas o número real virá da integração.

## 4.1 Receita

| O que o briefing pede | Onde está | Estado |
|---|---|---|
| Receita consolidada, evolução, YoY e MoM | Visão CEO e Receita | Coberto |
| Mesma leitura por unidade | Qualquer tela + filtro de unidade | Coberto |
| Comparação lado a lado entre unidades | Visão CEO › Comparativo | Coberto |
| Receita por produto ou linha | Receita › Mix de receita | Coberto |
| Recorrente vs. pontual | Receita › Previsibilidade | Coberto |
| LTV de clientes | Visão CEO › LTV/CAC | Coberto |
| CPV | Receita › cascata ao resultado | Coberto |
| P&L por produto | Receita › Rentabilidade por produto | Coberto |
| Margem dos produtos | Receita › Receita x margem | Coberto |

## 4.2 Concentração de clientes

| O que o briefing pede | Onde está | Estado |
|---|---|---|
| Ranking de top clientes | Clientes › Ranking | Coberto |
| Curva de Pareto e concentração | Clientes › Risco de dependência | Coberto |
| Clientes compartilhados entre unidades | Clientes › Cross-sell | Coberto |
| Clientes de triênio | — | Depende de dado |
| Uso dos créditos por startup (IT Invest) | Dossiê do IT Invest | Parcial |

## 4.3 Churn

| O que o briefing pede | Onde está | Estado |
|---|---|---|
| Taxa de churn por unidade e consolidada | Renovações | Coberto |
| Churn por segmento e porte | Renovações › Perfil afetado | Coberto |
| Receita perdida por churn, em R$ | Renovações › Receita perdida | Coberto |
| Motivo de churn | Renovações › Categorização | Coberto |

## 4.4 Renovações

| O que o briefing pede | Onde está | Estado |
|---|---|---|
| Taxa de renovação | Renovações | Coberto |
| Receita renovada e receita elegível | Renovações › Funil | Coberto |
| Agenda de 30/60/90/120/180 dias | Renovações › Pipeline | Coberto |
| Status das renovações | Renovações › Pipeline | Coberto |
| Probabilidade de renovação | Renovações › Pipeline | Coberto |
| Receita em risco | Visão CEO e Renovações | Coberto |
| Integral, expansão e redução | Renovações › Ponte da receita | Coberto |
| Variação do valor renovado | Renovações › Ponte da receita | Coberto |
| Antecedência da renovação | Renovações › Saúde da retenção | Coberto |
| Tempo médio de renovação | Renovações › Saúde da retenção | Coberto |
| Previsão de receita de renovação | Renovações | Coberto |
| Renovação por segmento, porte e produto | Renovações | Parcial |
| Renovação por responsável comercial | Renovações › Pipeline | Parcial |
| Motivo de não renovação ou redução | Renovações › Categorização | Coberto |
| Acuracidade do forecast | — | Depende de dado |
| Histórico de renovações por cliente | — | Depende de dado |
| Próxima ação de renovação | Renovações › Pipeline | Coberto |

## 4.5 Cross-sell e upsell

| O que o briefing pede | Onde está | Estado |
|---|---|---|
| Mapa de cross-sell | Clientes › Ativos em uma, ausentes em outra | Coberto |
| Mapa de upsell | Clientes › Espaço para ticket | Coberto |
| Priorização de oportunidades | Oráculo › Diagnóstico | Coberto |

## 4.6 Orçado vs. realizado

| O que o briefing pede | Onde está | Estado |
|---|---|---|
| Budget mensal por unidade | Receita › Orçado vs. realizado | Coberto |
| Budget consolidado de grupo | Visão CEO | Coberto |
| Reprojeção do fechamento | Visão CEO › Projeção do ano | Coberto |
| Budget por área | — | Depende de dado |

## 4.7 Produto, recomendações e diagnóstico

| O que o briefing pede | Onde está | Estado |
|---|---|---|
| Receita por produto com evolução | Receita › Top produtos | Coberto |
| Produto x concentração de cliente | Receita › Receita x margem x concentração | Coberto |
| Camada de recomendação | Oráculo › Diagnóstico | Coberto |

## 4.8 Marketing, conteúdo e digital

| O que o briefing pede | Onde está | Estado |
|---|---|---|
| Funil de geração por canal | Receita › Eficiência por canal | Parcial |
| Atribuição a receita | — | Depende de dado |
| Receita influenciada vs. novos negócios | — | Depende de dado |
| Eficiência por canal | Receita › Eficiência por canal | Coberto |

O modelo de atribuição — primeiro toque, último toque ou multi-toque — é decisão da fase de descoberta e depende do que existe hoje no CRM. O cockpit tem o lugar reservado.

## 4.9 Rentabilidade

| O que o briefing pede | Onde está | Estado |
|---|---|---|
| Margem bruta e de contribuição | Receita e Visão CEO | Coberto |
| Rentabilidade por unidade | Visão CEO › Comparativo | Coberto |
| Rentabilidade por produto | Receita › Rentabilidade por produto | Coberto |
| Rentabilidade por cliente | Clientes › Carteira | Coberto |
| Custos diretos e indiretos | Receita › cascata ao resultado | Coberto |
| Critérios de rateio | Metodologia | Coberto |
| Impacto de descontos na margem | Receita › cascata | Coberto |
| Impacto de cortesias e bonificações | Receita › cascata | Coberto |
| Produtos de alta receita e baixa margem | Receita › Receita x margem | Coberto |
| Cenários de rentabilidade | Oráculo › Simulador | Coberto |
| Recomendações de rentabilidade | Oráculo › Diagnóstico | Coberto |
| Rentabilidade por contrato | — | Depende de dado |
| Rentabilidade por evento ou programa | — | Depende de dado |
| Ponto de equilíbrio | — | Depende de dado |
| Preço realizado vs. preço de referência | Receita › desconto concedido | Parcial |
| Desvio por preço, volume e mix | Oráculo › Simulador | Parcial |
| Retorno sobre investimento | — | Depende de dado |

## 4.10 Contas a receber e inadimplência

| O que o briefing pede | Onde está | Estado |
|---|---|---|
| Saldo total de contas a receber | Caixa | Coberto |
| Contas a receber por status | Caixa › Situação dos títulos | Coberto |
| Aging de recebíveis | Caixa › Aging | Coberto |
| Taxa de inadimplência | Caixa | Coberto |
| Inadimplência por cliente | Caixa › Maior exposição | Coberto |
| Inadimplência por unidade | Caixa › Comparativo | Coberto |
| Valor faturado vs. recebido | Caixa › Faturado vs. recebido | Coberto |
| Recebimentos previstos | Caixa › Fluxo de 13 semanas | Coberto |
| Prazo médio de recebimento e DSO | Caixa e faixa PULSO | Coberto |
| Parcelas futuras contratadas | Caixa › Parcelas a vencer | Coberto |
| Motivo da inadimplência | Caixa › Causa raiz | Coberto |
| Promessas de pagamento | Contador de caixa › alavancas | Coberto |
| Concentração de contas a receber | Caixa › Maior exposição | Coberto |
| Clientes com maior risco financeiro | Caixa › Fila de cobrança | Coberto |
| Priorização de cobrança | Caixa › Fila de cobrança | Coberto |
| Regras de bloqueio e aprovação | Caixa › Regras de crédito | Coberto |
| Impacto da inadimplência no caixa | Contador de caixa e fluxo 13 semanas | Coberto |
| Recomendações de cobrança | Oráculo › Diagnóstico | Coberto |
| Renegociações e acordos | — | Depende de dado |
| Títulos contestados | Caixa › Causa raiz | Parcial |
| Provisão para perdas e perdas efetivas | — | Depende de dado |
| Taxa de recuperação e eficiência de cobrança | — | Depende de dado |
| Limite de crédito e exposição | Caixa › Regras de crédito | Parcial |
| Exposição por grupo econômico | — | Depende de dado |
| Histórico de ações de cobrança | — | Depende de dado |

## 6. Requisitos não funcionais

| O que o briefing pede | Como o cockpit atende |
|---|---|
| Governança e permissão de acesso | Sessão com papel e escopo; o filtro de unidade só reduz o alcance, nunca amplia. Documentado em Metodologia. |
| Única fonte de verdade | Um único motor alimenta tela, voz e a consulta do ChatGPT. O contador de caixa lê do mesmo fluxo de 13 semanas, não de cálculo paralelo. |
| Usabilidade para não especialistas | Navegação por assunto e unidade, busca por ⌘K, conversa por voz e modo explicativo cobrindo os 75 cards. |
| Escalabilidade | Unidades vêm de configuração, não de código. Uma quinta empresa entra sem redesenho. |

\newpage

# O que falta para sair da demonstração

O cockpit está construído. O que separa esta versão da operação real é dado, não software.

## 1. Conectar as fontes

O briefing aponta **Protheus**, **Odoo** e **RD Station**. Os itens marcados como *depende de dado* nas tabelas acima esperam por essa ligação — não por desenvolvimento de tela.

## 2. Acordar as definições

Três definições precisam de decisão do grupo antes de qualquer integração, porque mudam o número:

**O que conta como churn** em cada unidade. Cancelamento, não renovação e redução relevante de ticket são coisas diferentes, e o Instituto pode não ter churn no mesmo sentido que um contrato de patrocínio.

**O que conta como cliente.** Um CNPJ ou um grupo econômico. A escolha muda a concentração e a exposição.

**Critério de rateio** dos custos compartilhados. Está documentado em Metodologia como proposta; precisa de validação.

## 3. Confirmar as três premissas de caixa

Saldo de abertura, calendário de saídas e régua de recebimento — descritas na seção anterior. São o que impede o contador de caixa de sair da demonstração.

## 4. Histórico mínimo

O briefing sugere 24 meses. O cockpit trabalha hoje com 31 meses sintéticos. Tendência, churn e Pareto precisam desse histórico para ter significado.
