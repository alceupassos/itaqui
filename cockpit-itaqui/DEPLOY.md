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

- **Correção importante ao que eu havia escrito antes.** Você está certo: a tela
  do Oráculo usa um provedor externo para a narrativa. Mas a rota do ChatGPT —
  `/api/gpt/consultar` — chama **apenas** `answerLocally`, sem passar por
  provedor nenhum. São caminhos diferentes de propósito: o ChatGPT recebe número
  determinístico e escreve a prosa por conta própria, então uma segunda camada de
  redação no meio só somaria variação sem somar informação. Os **números** são os
  mesmos nos dois caminhos, porque saem do mesmo motor; o que muda é quem
  escreve o texto em volta deles.
- **Não há Claude em cadeia nenhuma.** A aplicação foi construída com auxílio de
  Claude, mas não o chama em tempo de execução. Não há chave da Anthropic para
  proteger porque não há chamada à Anthropic.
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

## 4. Voz do Adit

O Oráculo se chama **Adit** — iniciais de Adelson com o IT do IT Forum. Quando
perguntado sobre si, responde **Strategy.Ar5.28v, criado pela Strategy Partners**,
e nunca cita fornecedor: o filtro de identidade troca qualquer nome de provedor
ou modelo por esse, na resposta escrita **e** no que a voz fala.

São **duas** portas de entrada por voz, em lugares diferentes e com naturezas
diferentes. Elas usam a mesma chave e a mesma voz, mas não são a mesma coisa.

### Conversa em tempo real — ícone de onda ao lado da busca, em todas as telas

```
microfone ⇄ WebRTC direto com o serviço de voz
                  ↓ ferramentas
          motor do cockpit (números) · troca de tela (navegação)
```

O áudio trafega direto entre o navegador e o serviço. O servidor entra **uma vez**,
no começo, para trocar a chave da conta por um segredo de vida curta, e sai — a
chave permanente nunca chega ao navegador. Dá para interromper, trocar de assunto,
mandar abrir uma tela ("abre a receita do IT Forum") e a conversa **sobrevive à
troca de tela**. `Esc` encerra.

Os números vêm sempre da ferramenta `consultar_cockpit`, que chama o motor local:
as instruções da sessão proíbem responder dado sem consultá-la.

### Pergunta falada — botão no console do Oráculo

```
microfone → transcrição no próprio navegador → motor do cockpit → síntese → alto-falante
```

Aqui o microfone **dita a pergunta**: o texto cai no campo de busca e a resposta
é falada. Turno a turno, sem canal aberto.

A transcrição usa a API nativa do navegador, não um serviço externo. Isso importa
por três motivos: é instantânea, não custa por minuto, e **a voz do CEO não sai da
máquina dele** — só o texto da pergunta trafega. Funciona em Chrome, Edge e Safari;
em navegador sem suporte o botão simplesmente não aparece.

Nos dois caminhos a síntese usa `gpt-4o-mini-tts` com a voz `cedar` — masculina,
do catálogo novo — **sem** ajuste de velocidade. Forçar velocidade estica o áudio
depois de pronto e é o que mais devolve som robótico: o ritmo vem da instrução de
persona, não de pós-processamento. A chave é uma só, para as duas coisas:

```
OPENAI_API_KEY=sk-proj-...
```

**Ela precisa estar no `.env.local` do servidor.** O `deploy.sh` agora recusa
subir sem ela, junto com `AUTH_SECRET` e `AUTH_USERS` — antes o deploy seguia
calado e o problema só aparecia no primeiro clique.

Se a síntese falhar, a resposta escrita continua na tela — voz é conforto, não
função.

### Quando a voz falha

Na tela toda falha é igual e silenciosa, de propósito: cota, faturamento e nome de
fornecedor nunca aparecem para o usuário. A causa se lê em dois lugares:

```bash
# estado atual, no navegador já logado
https://itaqui.strategypartners.com.br/api/voice/health
# → {"tts":"ok","realtime":"ok","narrativa":"ok"}

# histórico
pm2 logs itaqui --lines 100 | grep '\[voz\]'
# → [voz] speak status=429 codigo=insufficient_quota motivo=sem-cota ms=812
```

`sem-cota` é conta sem crédito · `sem-chave` é `OPENAI_API_KEY` ausente ou
inválida · `falha` é rede ou instabilidade do fornecedor.

Para confirmar saldo direto na fonte — o teste de TTS vale para a conta inteira,
porque abrir sessão de tempo real é gratuito e responde 200 mesmo sem crédito:

```bash
set -a; . ./.env.local; set +a
curl -sS -o /dev/null -w 'TTS=%{http_code}\n' https://api.openai.com/v1/audio/speech \
  -H "Authorization: Bearer $OPENAI_API_KEY" -H 'Content-Type: application/json' \
  -d '{"model":"gpt-4o-mini-tts","voice":"cedar","input":"teste","response_format":"mp3"}'
# 200 = com saldo · 429 = zerada
```

## 5. Verificação depois do deploy

```bash
pm2 list | grep itaqui
curl -sI https://itaqui.strategypartners.com.br | head -1
```

O `deploy.sh` já imprime `session:401` no bloco de status. **401 é o resultado
certo**: a rota de voz existe e o portão de sessão a protege. `404` significa
build velho, sem a rota — refaça o deploy.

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
