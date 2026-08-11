# Segurança da autenticação — Cockpit do CEO

## Nota sobre o padrão pedido

Você pediu que passasse no "teste da safetix". **Não conheço esse padrão** e não achei referência
confiável para ele — então não vou afirmar conformidade com algo que não sei o que é. Se for uma
ferramenta ou checklist específico do grupo, me passe o documento que eu mapeio item a item.

O que fiz foi construir contra o **OWASP ASVS 4.0 nível 2** (o nível recomendado para aplicações que
tratam dado financeiro sensível) e contra o **OWASP Top 10 2021**. Abaixo está o mapeamento completo,
incluindo o que **ainda falta** — porque uma lista de segurança que só mostra acertos não serve para nada.

---

## Arquitetura

```
/login  ──POST /api/auth/login──▶  e-mail + senha
                                   │ PBKDF2-SHA256, 310.000 iterações
                                   │ comparação em tempo constante
                                   ▼
                          desafio assinado (HMAC-SHA256)
                          cookie HttpOnly · 5 min · uso único
                                   │
        ──POST /api/auth/verify──▶ código TOTP de 6 dígitos
                                   │ RFC 6238, janela ±30s, anti-replay
                                   ▼
                          sessão assinada (HMAC-SHA256)
                          cookie HttpOnly · Secure · SameSite=Strict · 8h
                                   │
                          middleware valida em TODA requisição
```

Nenhuma senha, segredo ou chave chega ao navegador. O cliente só recebe cookies opacos.

---

## Controles implementados

### Autenticação (ASVS V2)

| Controle | Implementação |
|---|---|
| Hash de senha | PBKDF2-HMAC-SHA256, 310.000 iterações, salt de 128 bits por usuário (recomendação OWASP) |
| Comparação | Tempo constante, sem short-circuit, incluindo o comprimento no acumulador |
| Enumeração de usuário | Resposta e código HTTP idênticos para usuário inexistente e senha errada; **usuário inexistente consome o mesmo tempo de CPU** (derivação descartável) |
| Segundo fator | TOTP RFC 6238, SHA-1, 6 dígitos, passo de 30s, tolerância de ±1 passo |
| Anti-replay do TOTP | Código aceito uma única vez dentro da janela de 90s |
| Janela do TOTP | Percorre todos os passos sem sair cedo — não vaza qual passo casou |
| Desafio entre fatores | Token HMAC de 5 min, **uso único**, invalidado ao ser consumido |
| Senha em memória | Limpa do estado do formulário assim que o primeiro fator passa |

### Sessão (ASVS V3)

| Controle | Implementação |
|---|---|
| Token | HMAC-SHA256 sobre payload JSON, verificado no Edge e no Node |
| Cookie | `HttpOnly` · `Secure` (produção) · `SameSite=Strict` · `Path=/` |
| Vida útil | 8 horas absolutas |
| Vinculação ao cliente | Token carrega HMAC de `IP + user-agent`; cópia usada de outro cliente é recusada |
| Revogação | Lista server-side por `jti` — logout invalida o token mesmo se já tiver sido copiado |
| Identificador | 128 bits de aleatoriedade criptográfica por sessão |

### Força bruta e abuso (ASVS V2.2)

| Controle | Implementação |
|---|---|
| Limite por conta | 5 tentativas em 15 min |
| Limite por IP | 20 tentativas em 15 min |
| Bloqueio | Exponencial: 1 min dobrando a cada falha extra, teto de 30 min |
| Aplicação | Vale para os **dois** fatores — o TOTP não é força-brutável |
| Resposta | HTTP 429 com `Retry-After`, e a interface mostra a contagem regressiva |

### CSRF e origem (ASVS V4 / V13)

- `SameSite=Strict` em todos os cookies de autenticação
- Verificação de `Origin` contra `Host` em toda rota de mutação
- Token CSRF de duplo envio emitido no login
- `form-action 'self'` e `base-uri 'none'` na CSP

### Cabeçalhos (ASVS V14.4)

`Content-Security-Policy` restritiva (sem `unsafe-eval` em produção) · `Strict-Transport-Security`
com preload · `X-Frame-Options: DENY` + `frame-ancestors 'none'` · `X-Content-Type-Options: nosniff` ·
`Referrer-Policy` · `Permissions-Policy` bloqueando câmera, microfone, geolocalização, pagamento e USB ·
`Cross-Origin-Opener-Policy` e `Cross-Origin-Resource-Policy` em `same-origin` ·
`Cache-Control: no-store` em toda rota de API.

### Autorização (ASVS V4)

O middleware bloqueia **todas** as rotas por padrão — a lista é de exceções públicas, não de rotas
protegidas. Papel e escopo viajam no token assinado e chegam às rotas via cabeçalho interno.
Os cinco perfis estão definidos em `/metodologia`.

### Registro e auditoria (ASVS V7)

Toda tentativa gera evento: sucesso e falha de senha, sucesso e falha de TOTP, bloqueio, desafio
inválido, logout. O e-mail é mascarado (`al****@dominio`) e o IP é truncado no último octeto — a
trilha serve para investigar padrão de ataque sem virar um repositório de dado pessoal.

### Segredos

`AUTH_SECRET` exige no mínimo 32 caracteres e **não tem valor padrão**: sem ele o servidor recusa
autenticar em vez de operar com chave previsível. Em produção, sem configuração de autenticação o
middleware devolve 503 em vez de liberar o cockpit. Nenhum segredo é importado por módulo `"use client"`.

### Dependências

Zero biblioteca de autenticação. Tudo sobre Web Crypto nativo. Menos dependência é menos superfície:
não há risco de comprometimento de cadeia de suprimentos em `jsonwebtoken`, `bcrypt`, `speakeasy` etc.

---

## O que ainda falta antes de produção

Sendo direto: o que está pronto é sólido para o modelo de ameaça de um painel interno, mas **não está
pronto para exposição pública na internet**. Faltam:

| # | Lacuna | Por que importa | Esforço |
|---|---|---|---|
| 1 | **Estado em memória do processo** | Bloqueios, revogação e anti-replay vivem na RAM de uma instância. Com duas instâncias, um atacante alterna entre elas e multiplica o limite de tentativas. **Precisa de Redis ou Postgres antes de escalar horizontalmente.** | Médio |
| 2 | **Usuários em variável de ambiente** | Não há troca de senha, expiração, nem revogação individual sem redeploy. O certo é integrar ao provedor de identidade do grupo (item 15.3 do discovery). | Médio |
| 3 | **Sem códigos de recuperação** | Se o CEO perder o celular, perde o acesso. Precisa de códigos de uso único guardados com o mesmo hash da senha. | Baixo |
| 4 | **Sem rotação de sessão por inatividade** | Hoje só existe expiração absoluta de 8h. Falta encerrar após 30 min sem uso. | Baixo |
| 5 | **Sem WAF nem proteção de borda** | Rate limit na aplicação não segura contra ataque distribuído. Precisa de Cloudflare, AWS WAF ou equivalente. | Baixo |
| 6 | **TOTP sem provisionamento na interface** | O segredo é gerado por script. Falta tela para o usuário cadastrar o autenticador e confirmar o primeiro código. | Médio |
| 7 | **Sem teste automatizado de segurança** | Falta suíte cobrindo enumeração, força bruta, replay de TOTP, reuso de desafio e fixação de sessão. | Médio |
| 8 | **Sem pentest** | Nenhuma revisão de terceiro. Para dado financeiro consolidado do grupo, recomendo antes de liberar a primeira conta. | — |
| 9 | **Sem política de senha na entrada** | Não há verificação contra lista de senhas vazadas (ex.: k-anonymity do Have I Been Pwned). | Baixo |
| 10 | **Vídeo de fundo não tem `Content-Length` verificado** | Baixo risco, mas convém servir por CDN com integridade. | Baixo |

**Itens 1, 2 e 3 são bloqueantes** para uso real. Os demais são endurecimento.

---

## Como configurar

### 1. Gerar o segredo do servidor

```bash
openssl rand -base64 48
```

### 2. Provisionar o primeiro usuário

```bash
npm run auth:new-user alceu@grupoitaqui.com.br "Alceu Passos" ceo grupo
```

Mostra a senha uma única vez, o segredo TOTP e a linha pronta para o `.env.local`.
Entregue a senha por canal seguro e exija troca no primeiro acesso.

### 3. `.env.local`

```env
AUTH_SECRET=<saída do openssl>
AUTH_USERS=alceu@grupoitaqui.com.br|Alceu Passos|ceo|grupo|pbkdf2$...|JBSWY3DP...
```

Uma linha por usuário. O arquivo já está no `.gitignore`.

### 4. Cadastrar o autenticador

Use o URI `otpauth://` impresso pelo script em Google Authenticator, 1Password, Authy ou similar.

### 5. Rodar

```bash
npm run dev:alt
```

Sem `AUTH_SECRET` e `AUTH_USERS` o cockpit continua abrindo em desenvolvimento — com eles, exige login.
Em produção, sem os dois, o middleware devolve 503 e não expõe nada.
