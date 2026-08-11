# Perguntas de descoberta — origem de cada informação

> Base: o modelo de dados já implementado no cockpit (`src/lib/types.ts`). Cada campo que a interface
> consome hoje precisa de uma origem definida. Onde eu assumi algo, a premissa está declarada — é ela
> que precisa ser confirmada ou corrigida.
>
> Legenda de criticidade: **P0** trava a implantação · **P1** distorce número · **P2** ajuste fino.

---

# Leitura rápida: o que confirmar × o que investigar

## ✔️ Provável — a premissa deve estar certa, é só validar (reunião de 30 min)

Aqui eu tenho convicção razoável pela natureza do negócio, pelo que o briefing descreve ou pelo padrão
de mercado. Uma resposta "sim" fecha o assunto.

| # | Item | Por que considero provável |
|---|---|---|
| 1.1 | Protheus é a fonte oficial nas quatro unidades | O briefing cita Protheus e Odoo como stack do grupo, sem exceção por unidade |
| 1.3 | Odoo em produção com CRM + Vendas | O briefing o trata como sistema corrente, não como projeto |
| 2.1 | Plano de contas único | Grupo com controladoria centralizada; o briefing só levanta dúvida sobre *nível* de padronização |
| 3.1 | Receita por competência | Padrão contábil para o porte do grupo |
| 3.3 | Valores líquidos de impostos | Convenção em qualquer leitura gerencial de receita |
| 3.4 | Desconto reduz receita, cortesia é custo | É o tratamento correto e o que o briefing implica ao pedir os dois separados |
| 4.1 | Cota anual de evento é receita pontual | O briefing já classifica eventos como cotas e ativações, não como contrato recorrente |
| 5.3 | Comissão como percentual por produto | Padrão em venda de patrocínio e matrícula |
| 6.1 | Cliente ativo = faturou em 12 meses | Definição que sustenta as análises de Pareto e churn do briefing |
| 8.1 | Estágios de renovação batem com o Odoo | Os oito estágios que usei são os do funil padrão do Odoo |
| 8.4 | Responsável comercial existe no contrato | O briefing pede explicitamente "renovação por responsável comercial" — logo o campo existe |
| 9.1 | Orçamento mensal por unidade | O briefing pede "budget mensal por unidade e área" |
| 9.4 | Existe orçamento de custo | O briefing pede margem orçada vs. realizada |
| 11.1 | Status de título existem no Protheus | São os status nativos de contas a receber do ERP |
| 15.3 | Google Workspace como identidade | Padrão para grupo deste porte |
| 16.1 | 24+ meses de histórico disponível | O briefing sugere o mínimo de 24 meses "a confirmar" — e o grupo opera há mais tempo |

**Total: 16 itens.** Se todos vierem confirmados, o cockpit conecta sem retrabalho de modelagem.

---

## ❓ Dúvida real — não tenho como inferir, muda o desenho conforme a resposta

Aqui a resposta altera código, fórmula ou o próprio significado do indicador.

### Bloqueiam a implantação

| # | Dúvida | O que muda conforme a resposta |
|---|---|---|
| 1.5 | O que só existe em planilha hoje | Se cotas, ocupação de turma e reservas estiverem fora do ERP, metade dos indicadores de unidade depende de ingestão manual — muda o plano de integração inteiro |
| 2.2 | Cadastro único de produto | Sem ele, "receita por produto" no nível de grupo não existe: viram quatro listas que não se somam |
| 2.3 | Cliente duplicado entre unidades | É a base do cross-sell e da concentração. Se não houver chave comum, o número de clientes do grupo está inflado |
| 3.6 e 13.1 | Reconhecimento de receita das reservas do Distrito | Reconhecer na venda ou por evolução de obra muda a curva de receita do Distrito inteira — é a maior distorção potencial do cockpit |
| 5.1 | Custo apropriado por evento/turma/projeto | Se o Protheus só tem centro de custo, **margem por iniciativa não existe** e todo o painel de rentabilidade por evento precisa de apontamento novo |
| 5.2 | Critério oficial de rateio | Assumi proporcional à receita. Se for headcount ou área, o EBITDA de cada unidade muda de patamar |
| 7.1 | Definição de churn por unidade | O próprio briefing levanta isso. Instituto e Invest não têm churn de contrato — precisa de definição própria antes de qualquer número |
| 7.3 | Motivo de churn é registrado? | Se não é, o painel de motivos não tem origem. Vira campo novo e o histórico começa do zero |
| 10.2 | UTM / origem na oportunidade | Sem isso não existe atribuição — a seção 4.8 inteira do briefing fica sem lastro |
| 10.3 | Qual modelo de atribuição adotar | Primeiro toque, último toque e multi-toque dão respostas diferentes para "qual canal traz receita". É decisão de negócio, não técnica |
| 11.2 | Motivo do atraso é registrado? | É o campo que separa cobrança operacional de financeira — o insight de maior impacto do hub de Caixa |
| 11.3 | Critério oficial de provisão | Inventei 45%/85% por faixa. O número real muda a provisão e o resultado |
| 12.1 a 12.3 | Créditos do IT Invest: onde vivem, geram receita intercompany, são eliminados na consolidação? | Se geram receita e **não** forem eliminados, a receita do grupo está sendo contada duas vezes |
| 13.4 e 14.2 | Uso de espaço e vagas entre unidades: receita intercompany ou custo compartilhado? | Mesmo risco de dupla contagem do item anterior |
| 14.1 | Onde vivem matrículas e ocupação de turma | É o indicador central do Instituto. Se for planilha, precisa de ingestão dedicada |
| 15.1 e 15.2 | Quem vê o quê | Decisão do CEO, não técnica. Define a arquitetura de permissão antes do primeiro acesso |
| 15.4 | Dono interno do cockpit | Sem um nome, divergência entre cockpit e financeiro não tem quem resolva |
| 16.2 | Houve troca de sistema ou plano de contas no período? | Se houve, a série quebra e as comparações YoY antes do corte ficam inválidas |

### Distorcem número, mas não travam

| # | Dúvida | Impacto |
|---|---|---|
| 2.4 | Tabela de grupo econômico existe? | Sem ela, exposição de risco fica fragmentada entre CNPJs |
| 3.2 | Reconhecimento de receita de evento | Muda a sazonalidade da curva do IT Forum |
| 3.5 | Mídia dentro do pacote de eventos: rateia ou não? | Sem rateio, a linha Mídia aparece menor do que é e a decisão de portfólio sai errada |
| 4.2 | Contrato de triênio: 1/3 ao ano ou tudo na assinatura? | Muda receita recorrente e previsibilidade |
| 5.4 | Cortesias têm custo apurado? | Se não, a margem de contratos com muito benefício está superestimada |
| 5.5 | Existe preço de tabela formal? | Sem ele não dá para medir erosão de preço |
| 6.2 | Existe NPS estruturado? | Hoje é o driver de 16% da probabilidade de renovação — se não existir, tenho que redistribuir os pesos |
| 6.3 | Uso dos benefícios é medido? | Driver de 18% do mesmo modelo. É o melhor preditor de churn que existe e provavelmente não está instrumentado |
| 8.3 | Data de início da negociação é registrada? | Sem ela não há indicador de antecedência — e renovação tardia é o principal sinal de perda |
| 8.5 | Os pesos do modelo fazem sentido para o negócio? | Calibração; o time comercial deve opinar |
| 10.1 e 10.5 | Granularidade e composição do custo de marketing | Muda CAC e ROI por canal |
| 11.5 | Promessas e histórico de cobrança são registrados? | Sem isso a fila de cobrança não tem memória entre execuções |
| 11.7 | Existe regra formal de bloqueio por inadimplência? | Define se o cockpit sugere ou aplica o bloqueio |
| 12.4 | Créditos expiram? | Muda a leitura de "créditos ociosos" |
| 13.2 e 13.3 | Ocupação de espaços e status do time share | Indicadores centrais do Distrito |
| 14.3 e 14.4 | Ponto de equilíbrio por turma e custo do in-company | Definem a margem do Instituto |
| 15.5 | Periodicidade de leitura do CEO | Desenhei para uso diário; se for mensal, o Briefing do dia e o ticker perdem sentido |
| 16.3 | Alguma unidade entrou em operação no meio do período? | Invalida o YoY dessa unidade |

**Total: 18 bloqueantes + 18 que distorcem.**

---

## As quatro perguntas que eu faria primeiro

Se houver tempo para apenas uma reunião curta, seriam estas — porque cada uma pode invalidar um bloco
inteiro do cockpit:

1. **O custo é apropriado por evento, turma e projeto, ou só por centro de custo?** (5.1)
   Define se rentabilidade por iniciativa é possível ou se precisa de processo novo.
2. **Como a receita das reservas do Distrito é reconhecida?** (3.6 / 13.1)
   Maior risco isolado de distorção na curva de receita do grupo.
3. **Os créditos do IT Invest e o uso de espaço entre unidades geram receita intercompany? É eliminada na consolidação?** (12.2 / 12.3 / 13.4 / 14.2)
   Risco de dupla contagem na receita do grupo.
4. **Motivo de churn, motivo de atraso e data de início da negociação são registrados hoje?** (7.3 / 11.2 / 8.3)
   Se não forem, três painéis ficam sem origem e o histórico só começa a existir depois que os campos forem criados.

---

## 1. Acesso e fontes

| # | Pergunta | Premissa que adotei | Quem responde | |
|---|---|---|---|---|
| 1.1 | O Protheus é a fonte oficial de faturamento e contas a receber das **quatro** unidades, ou alguma opera fora dele? | Todas no Protheus | Controladoria | P0 |
| 1.2 | Existe API, view de banco ou só exportação manual? Qual a janela de atualização aceitável — diária, horária, tempo real? | Carga diária | TI / Controladoria | P0 |
| 1.3 | O Odoo já está em produção nas quatro unidades ou ainda em rollout? Qual módulo cobre contratos hoje? | Em produção, módulo CRM + Vendas | TI | P0 |
| 1.4 | O RD Station continua ativo até quando? Há data para a migração da automação para o Odoo? | Migração sem data definida | Marketing | P1 |
| 1.5 | Existe algum dado crítico que hoje só vive em planilha (ex.: cotas de evento, ocupação de turma, reservas)? | Sim, mas não sei quais | Diretorias de unidade | P0 |
| 1.6 | Quem é o dono de cada fonte — a quem pedir acesso e a quem escalar quando o dado vier errado? | — | Diretoria | P0 |

## 2. Padronização entre unidades

| # | Pergunta | Premissa | Quem responde | |
|---|---|---|---|---|
| 2.1 | O plano de contas é o mesmo nas quatro unidades ou cada uma tem o seu? | Mesmo plano | Controladoria | P0 |
| 2.2 | Existe cadastro único de produto, ou cada unidade nomeia do seu jeito? | Cada uma do seu jeito — precisarei de um de-para | Diretorias | P0 |
| 2.3 | O mesmo cliente comprando de duas unidades tem **um** cadastro ou dois? | Dois cadastros — deduplicação por CNPJ raiz | Comercial | P0 |
| 2.4 | Quem mantém a tabela de grupo econômico (quais CNPJs pertencem ao mesmo grupo)? | Não existe hoje; teria que ser criada | Comercial / Financeiro | P1 |
| 2.5 | Existe classificação de segmento e porte de cliente, ou preciso derivar de faturamento? | Derivar de faturamento | Comercial | P2 |

## 3. Receita

| # | Pergunta | Premissa | Quem responde | |
|---|---|---|---|---|
| 3.1 | Receita reconhecida por **competência** ou por caixa? | Competência | Controladoria | P0 |
| 3.2 | Receita de evento é reconhecida na data do evento ou distribuída pelo período do contrato de cota? | Na data do evento | Controladoria | P1 |
| 3.3 | Os valores exibidos devem ser líquidos de impostos sobre venda? | Sim, líquidos | Controladoria | P1 |
| 3.4 | Desconto entra como redução de receita e cortesia como custo — está correto? | Sim | Controladoria | P1 |
| 3.5 | Como classificar receita de mídia que hoje vem **dentro** do pacote de eventos: rateia entre as linhas ou fica tudo em Eventos? | Rateia — senão a linha Mídia fica subdimensionada | IT Forum | P1 |
| 3.6 | Reserva do Distrito é receita no momento da venda ou conforme o cronograma de recebimento? | No momento da venda | Distrito / Controladoria | P0 |

## 4. Recorrente vs. pontual

| # | Pergunta | Premissa | Quem responde | |
|---|---|---|---|---|
| 4.1 | Cota de evento que se repete todo ano conta como recorrente ou pontual? | **Pontual** — só vira recorrente com contrato plurianual assinado | Comercial | P1 |
| 4.2 | Contrato de triênio: reconhece 1/3 por ano como recorrente ou o total no ano da assinatura? | 1/3 por ano | Controladoria | P1 |
| 4.3 | Vaga de programa contratada por cliente parceiro é recorrente? | Sim, enquanto houver contrato de parceria vigente | Instituto | P2 |

## 5. Custos, margem e rateio

| # | Pergunta | Premissa | Quem responde | |
|---|---|---|---|---|
| 5.1 | Existe apropriação de custo direto **por evento, turma ou projeto** no Protheus, ou só por centro de custo da unidade? | Só por centro de custo — margem por iniciativa exigiria apontamento novo | Controladoria | P0 |
| 5.2 | Qual o critério oficial de rateio da estrutura corporativa hoje: receita, headcount, área ocupada? | Proporcional à receita | Controladoria | P0 |
| 5.3 | Comissão comercial é percentual fixo ou varia por produto e por executivo? | Percentual fixo por produto | RH / Comercial | P1 |
| 5.4 | Cortesias (vagas, hospedagens, ativações, créditos) têm custo apurado ou são tratadas como custo zero? | Têm custo — hoje provavelmente não é apurado | Controladoria | P1 |
| 5.5 | Existe preço de tabela formal por produto, para medir erosão de preço? | Existe para eventos e programas; incerto para os demais | Comercial | P1 |

## 6. Clientes e concentração

| # | Pergunta | Premissa | Quem responde | |
|---|---|---|---|---|
| 6.1 | "Cliente ativo" = contrato vigente, ou basta ter faturado nos últimos 12 meses? | Faturamento nos últimos 12 meses | Comercial | P1 |
| 6.2 | Existe NPS ou pesquisa de satisfação estruturada? Com que frequência? | Não existe — hoje o score de satisfação é estimado | CS / Marketing | P1 |
| 6.3 | Existe medição de **uso dos benefícios** contratados (cotas ativadas, vagas consumidas, espaço utilizado)? | Não existe de forma consolidada | Diretorias | P1 |
| 6.4 | "Cliente de triênio" é um flag no contrato ou uma convenção informal? | Flag no contrato | Comercial | P2 |

## 7. Churn

| # | Pergunta | Premissa | Quem responde | |
|---|---|---|---|---|
| 7.1 | Qual a definição de churn em **cada** unidade? O briefing já sinaliza que o Instituto não tem churn no mesmo sentido. | Forum e Distrito: não renovação · Instituto: não recompra em 18 meses · Invest: saída do programa | Diretorias | P0 |
| 7.2 | Redução de ticket conta como churn parcial? A partir de qual percentual? | Acima de 30% | Comercial | P1 |
| 7.3 | O motivo de churn é registrado hoje em algum campo, ou fica no relato do executivo? | Não é registrado — precisa virar campo obrigatório no Odoo | Comercial | P0 |
| 7.4 | Cliente que sai de uma unidade mas continua em outra conta como churn do grupo? | Não — churn da unidade, retido no grupo | Diretoria | P1 |

## 8. Renovações

| # | Pergunta | Premissa | Quem responde | |
|---|---|---|---|---|
| 8.1 | Os estágios de renovação que usei (não iniciado, em contato, em negociação, proposta enviada, confirmado verbalmente, assinado, perdido, postergado) batem com o funil do Odoo? | Batem com pequenas diferenças de nome | Comercial | P0 |
| 8.2 | Para eventos, o que conta como "elegível para renovação" — o patrocinador da edição anterior? | Sim, patrocinador da última edição | IT Forum | P1 |
| 8.3 | A data de **início da negociação** é registrada? Sem ela não há indicador de antecedência. | Não é registrada hoje | Comercial | P1 |
| 8.4 | Existe responsável comercial atribuído a cada contrato no sistema? | Sim, no Odoo | Comercial | P1 |
| 8.5 | Os pesos que usei na probabilidade de renovação fazem sentido para o negócio, ou o time ajustaria? | Estágio 30% · uso 18% · NPS 16% · relacionamento 14% · pagamento 12% · antecedência 6% · desconto 4% | Diretoria comercial | P1 |

## 9. Orçamento

| # | Pergunta | Premissa | Quem responde | |
|---|---|---|---|---|
| 9.1 | O orçamento é aprovado **por mês e por unidade**, ou só anual? | Mensal por unidade | Controladoria | P0 |
| 9.2 | Existe orçamento por produto ou apenas por unidade? | Apenas por unidade | Controladoria | P1 |
| 9.3 | O orçamento é revisado no meio do ano? Se sim, comparo contra o original ou o revisado? | Comparo contra o vigente, guardando o original | Controladoria | P1 |
| 9.4 | Existe orçamento de custo além do de receita? Sem ele não há margem orçada vs. realizada. | Existe | Controladoria | P1 |

## 10. Marketing

| # | Pergunta | Premissa | Quem responde | |
|---|---|---|---|---|
| 10.1 | O investimento por canal é rastreado com que granularidade — por campanha, por canal, por mês? | Por canal e mês | Marketing | P1 |
| 10.2 | Existe UTM ou origem gravada na oportunidade do CRM? Sem isso não há atribuição confiável. | Existe parcialmente | Marketing | P0 |
| 10.3 | Qual modelo de atribuição o grupo quer adotar: primeiro toque, último toque ou multi-toque? | Multi-toque | Marketing / Diretoria | P0 |
| 10.4 | Como separar receita **influenciada** de receita **gerada**? Existe critério hoje? | Gerada = conta nova via marketing · influenciada = conta existente que engajou antes de renovar | Marketing | P1 |
| 10.5 | O custo de marketing inclui equipe interna ou só mídia e produção? | Só mídia e produção | Marketing / Controladoria | P1 |

## 11. Contas a receber e cobrança

| # | Pergunta | Premissa | Quem responde | |
|---|---|---|---|---|
| 11.1 | Os status de título que usei (a vencer, vencido, parcial, renegociado, contestado, provisionado, recebido) existem no Protheus? | Existem, com nomes possivelmente diferentes | Financeiro | P0 |
| 11.2 | O **motivo do atraso** é registrado? É o campo que separa atraso operacional de financeiro. | Não é registrado — precisa virar campo obrigatório | Financeiro | P0 |
| 11.3 | Qual o critério oficial de provisão para perdas? Usei 45% acima de 90 dias e 85% acima de 180. | A confirmar | Controladoria | P0 |
| 11.4 | Perdas efetivas (baixa definitiva) são registradas com motivo e data? | Sim | Controladoria | P1 |
| 11.5 | Existe registro de **promessa de pagamento** e de **histórico de ações de cobrança** (ligações, e-mails, acordos)? | Não existe de forma estruturada | Financeiro | P1 |
| 11.6 | Há responsável nomeado por título ou por cliente na cobrança? | Por cliente | Financeiro | P1 |
| 11.7 | Existe hoje alguma regra formal de bloqueio de nova venda por inadimplência? Qual o gatilho? | Não existe regra formal | Diretoria | P1 |
| 11.8 | Contrato assinado ainda não faturado é rastreável? Sem isso não dá para medir a pendência documental. | Rastreável via contrato sem NF vinculada | Financeiro | P1 |

## 12. IT Invest — créditos

| # | Pergunta | Premissa | Quem responde | |
|---|---|---|---|---|
| 12.1 | Os R$ 1 milhão de crédito por startup são registrados em algum sistema ou controlados em planilha? | Planilha | IT Invest | P0 |
| 12.2 | O consumo do crédito gera receita reconhecida na unidade que entrega (Forum, Distrito, Instituto)? | Sim, receita intercompany | Controladoria | P0 |
| 12.3 | Se gera, essa receita é eliminada na consolidação do grupo? | Sim, eliminada | Controladoria | P0 |
| 12.4 | O crédito tem prazo de validade? O saldo não consumido expira? | Sem prazo definido hoje | IT Invest | P1 |
| 12.5 | Existe índice de tração das startups, ou o acompanhamento é qualitativo? | Qualitativo | IT Invest | P2 |

## 13. Distrito Itaqui

| # | Pergunta | Premissa | Quem responde | |
|---|---|---|---|---|
| 13.1 | Venda de reserva é receita imobiliária com regra contábil própria (POC, evolução de obra)? | Reconhecimento na venda — pode estar errado | Controladoria | P0 |
| 13.2 | Existe controle de ocupação de escritórios e espaços em algum sistema? | Planilha ou agenda | Distrito | P1 |
| 13.3 | Time share dos fundadores já está comercializado ou é projeto futuro? | Já comercializado em piloto | Distrito | P1 |
| 13.4 | Uso do espaço por eventos da comunidade IT Forum gera receita intercompany ou é custo compartilhado? | Receita intercompany | Controladoria | P0 |

## 14. Instituto Itaqui

| # | Pergunta | Premissa | Quem responde | |
|---|---|---|---|---|
| 14.1 | Existe controle de matrículas, capacidade e ocupação por turma? Em qual sistema? | Planilha | Instituto | P0 |
| 14.2 | Vaga oferecida a cliente parceiro é receita do Instituto ou custo do contrato da outra unidade? | Receita do Instituto, custo da unidade que ofertou | Controladoria | P0 |
| 14.3 | Existe ponto de equilíbrio definido por turma (mínimo de alunos para abrir)? | Existe informalmente | Instituto | P1 |
| 14.4 | Programa fechado (in-company) tem estrutura de custo diferente do aberto? | Sim | Instituto | P1 |

## 15. Governança e operação

| # | Pergunta | Premissa | Quem responde | |
|---|---|---|---|---|
| 15.1 | A diretoria de uma unidade pode ver o resultado das outras? O briefing sugere segregação. | Vê a própria unidade e sua posição relativa, sem detalhe das demais | CEO | P0 |
| 15.2 | O time comercial pode ver margem por cliente? | Não — vê receita e exposição financeira, não margem | CEO | P0 |
| 15.3 | Existe provedor de identidade (SSO, Google Workspace, Azure AD) para amarrar os perfis? | Google Workspace | TI | P1 |
| 15.4 | Quem será o dono do cockpit internamente — quem responde quando um número diverge do financeiro? | — | Diretoria | P0 |
| 15.5 | Qual a periodicidade de leitura esperada: o CEO abre diariamente, semanalmente ou só em reunião mensal? | Diariamente — foi assim que desenhei o Briefing do dia e o ticker | CEO | P1 |
| 15.6 | Há necessidade de exportar para PDF ou apresentar em reunião de conselho? | Não pedido até agora | CEO | P2 |

## 16. Histórico

| # | Pergunta | Premissa | Quem responde | |
|---|---|---|---|---|
| 16.1 | Quantos meses de histórico confiável existem em cada fonte? O briefing sugere no mínimo 24. | 31 meses (jan/24 a jul/26) | Controladoria | P0 |
| 16.2 | Houve mudança de plano de contas, de sistema ou de estrutura societária no período? Isso quebra a série. | Não houve | Controladoria | P0 |
| 16.3 | Alguma unidade entrou em operação no meio do período? Se sim, a comparação YoY dela fica inválida. | Todas operando desde jan/24 | Diretoria | P1 |

---

## Resumo das prioridades

**P0 — travam a implantação (25 itens).** Concentram-se em quatro frentes: acesso às fontes,
padronização de cadastro entre unidades, definição de churn por unidade e tratamento contábil das
receitas do Distrito e dos créditos do IT Invest.

**Campos que hoje provavelmente não existem e precisam ser criados** — sem eles quatro indicadores do
cockpit ficam sem lastro real:

1. **Motivo de churn** → sem ele, o painel de motivos não tem origem
2. **Motivo do atraso** → sem ele, não dá para separar cobrança operacional de financeira
3. **Data de início da negociação** → sem ela, não há indicador de antecedência de renovação
4. **Tabela de grupo econômico** → sem ela, a exposição de risco fica fragmentada

Os três primeiros são campos obrigatórios simples no Odoo e no Protheus. O quarto é uma tabela de
de-para mantida pelo comercial. Recomendo tratá-los na primeira sprint da descoberta, porque o custo
de criar é baixo e o histórico só começa a acumular a partir do momento em que passarem a existir.
