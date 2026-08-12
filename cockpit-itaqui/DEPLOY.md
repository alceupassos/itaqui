# Deploy — Cockpit Itaqui

Alvo: `itaqui.strategypartners.com.br` · VPS `62.171.181.241` · PM2 na porta 3010 atrás do nginx.

---

## 1. Antes de subir, na sua máquina

```bash
cd cockpit-itaqui
npx tsc --noEmit     # tem que sair limpo
npm run build        # tem que completar
```

O `npm run build` é o passo que **não** consegui rodar aqui — o ambiente onde
trabalhei quebra com *Bus error* de infraestrutura. A verificação de tipos passa
limpa e o motor foi exercitado fora do navegador, mas o empacotamento de produção
só foi validado na sua máquina. Se algo falhar, falha aqui, antes do servidor.

## 2. Deploy

```bash
SSHPWD='sua-senha' ./deploy/deploy.sh
```

O script envia o código por rsync, roda `npm ci`, builda, recarrega o nginx,
reinicia o PM2 e renova o certificado.

**Antes de rodar, acrescente uma linha no `deploy.sh`** — o `.next` antigo fica
no servidor entre deploys e a paleta mudou muito. Dentro do bloco remoto, antes
do `npm run build`:

```bash
rm -rf .next
```

## 3. Ponte com o ChatGPT

Gere a chave do dono:

```bash
npm run gpt:token
```

Ele imprime a chave e o passo a passo. Resumo:

1. No servidor, em `/var/www/itaqui.strategypartners.com.br/cockpit-itaqui/.env.local`:
   ```
   GPT_ACTION_TOKEN='<a chave gerada>'
   ```
   Reinicie: `pm2 restart itaqui`

2. No ChatGPT — **Explorar GPTs › Criar › Configurar › Criar nova ação**:
   - Autenticação: **Chave de API**, tipo **Bearer**, valor = a chave
   - Importar de URL: `https://itaqui.strategypartners.com.br/api/gpt/openapi.json`

3. Cole as instruções que o script imprime.

### Teste rápido

```bash
curl -s https://itaqui.strategypartners.com.br/api/gpt/openapi.json | head -5

curl -s -X POST https://itaqui.strategypartners.com.br/api/gpt/consultar \
  -H "Authorization: Bearer <chave>" -H "Content-Type: application/json" \
  -d '{"pergunta":"Onde está o maior risco de receita?","unidade":"forum"}'
```

Sem a chave tem que devolver **401**. Com ela, um JSON com `resposta`, `indicadores`
e `aviso`.

### O que decidi diferente da recomendação que você recebeu

- **Não há Claude na cadeia.** O Oráculo é um motor determinístico que roda dentro
  da aplicação. A mesma pergunta devolve o mesmo número hoje e daqui a um mês —
  o que não aconteceria com um modelo de linguagem no meio. Não há chave da
  Anthropic para proteger porque não há chamada à Anthropic.
- **O schema é servido pela aplicação**, não colado à mão no painel da OpenAI.
  Schema copiado envelhece calado: quando um campo muda, o ChatGPT continua
  mandando o formato antigo e o erro aparece semanas depois.
- **GPT Action, não MCP.** É uma operação só — perguntar. MCP passa a valer se
  um dia forem várias ferramentas separadas.
- **O `/api/gpt/` passa por fora do portão de sessão**, com token próprio. Sem isso
  o middleware devolveria o redirect de login para a OpenAI, que não tem navegador
  para segui-lo.

**A chave dá acesso de leitura a todos os indicadores.** Ela vai no campo de
autenticação da Action, nunca nas instruções do GPT nem no prompt — ali o modelo
consegue repeti-la. Se vazar: gere outra e troque nos dois lados.

## 4. Verificação depois do deploy

```bash
pm2 list | grep itaqui
curl -sI https://itaqui.strategypartners.com.br | head -1
```

Na tela, confira:

1. **Tema claro e escuro** — o número grande do caixa e o anel têm que estar
   legíveis nos dois.
2. **Filtro de período** — trocar para "Mês" muda todos os números.
3. **Clientes › Distrito** — abre Clientes do Distrito, não Receita.
4. **Botão "?"** — passe o mouse sobre cards no fim da página; o painel acompanha
   a rolagem.
5. **Sino** — hover mostra a lista, clique num item abre o modal.
6. **Selo ChatGPT** — presente à esquerda dos controles.

---

## Estado verificado nesta entrega

| Item | Resultado |
|---|---|
| `tsc --noEmit` | limpo |
| Dataset determinístico | OK — sem erro de hidratação |
| Sem NaN em 4 janelas × 5 escopos | OK |
| Soma das unidades = grupo | OK nas 4 janelas |
| Cache do motor | OK — mesma referência |
| Anel do caixa coerente | OK nos 5 escopos |
| Alertas por escopo | grupo 8 · forum 5 · instituto 2 · distrito 1 · invest 0 |
| Ponte ChatGPT — 401 sem token | OK |
| Ponte ChatGPT — 400 sem pergunta | OK |
| Ponte ChatGPT — 200 com aviso da base sintética | OK |
| Schema OpenAPI 3.1 válido | OK |
| `npm run build` | **não verificado** — rodar na sua máquina |

O IT Invest ter zero alertas é comportamento correto, não defeito: o sino aparece
sem contador nessa unidade.
