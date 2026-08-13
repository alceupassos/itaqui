/**
 * Onde a falha de infraestrutura vai parar.
 *
 * O `guard.ts` existe para que cota, faturamento e nome de fornecedor nunca
 * cheguem na tela — e está certo. O efeito colateral é que, quando a conta de
 * voz zerou, o erro não apareceu em lugar nenhum: as rotas descartavam o corpo
 * da resposta do fornecedor sem nunca abri-lo, e o sintoma visível virou "o
 * Adit ficou mudo". A investigação começou do zero.
 *
 * Este módulo é o outro lado dessa moeda. A tela continua limpa; o servidor
 * passa a ter registro. Duas saídas:
 *
 *   1. uma linha por falha no stdout — o PM2 carimba e guarda
 *   2. um estado em memória, servido por /api/voice/health a quem está logado
 *
 * O que NUNCA é registrado é a mensagem em prosa do fornecedor: é lá que mora o
 * link de faturamento. Só o código curto (`insufficient_quota`), que é estável,
 * não tem endereço dentro e serve exatamente para isso.
 *
 * Server-only. Diferente do `guard.ts`, que o cliente também importa.
 */

export type Estado = "ok" | "sem-cota" | "sem-chave" | "falha" | "nao-testado";

/** O subconjunto de `Estado` que o cliente pode ver, no campo `motivo`. */
export type Motivo = Exclude<Estado, "ok" | "nao-testado">;

export type Servico = "tts" | "realtime" | "narrativa";

/** Como cada serviço se identifica no log. */
const ROTULO: Record<Servico, string> = {
  tts: "[voz] speak",
  realtime: "[voz] session",
  narrativa: "[oraculo] narrativa",
};

type Registro = Record<Servico, { estado: Estado; desde: string | null }>;

/**
 * O estado mora em `globalThis`, e isso não é preciosismo.
 *
 * Cada rota do Next vira um bundle próprio, e um módulo importado por várias
 * delas pode ser instanciado uma vez por bundle — cada rota escrevendo no seu
 * próprio objeto. O sintoma foi observado: depois de `/api/voice/speak` e
 * `/api/voice/session` responderem 200, `/api/voice/health` ainda relatava
 * "nao-testado" para as duas, enquanto `/api/oracle` — que por acaso caiu no
 * mesmo bundle da saúde — aparecia correta. Uma rota de diagnóstico que mente
 * sobre metade dos serviços é pior do que não existir.
 *
 * `globalThis` é do processo, não do bundle, então há um registro só.
 */
const CHAVE = Symbol.for("itq.telemetria.saude");
const raiz = globalThis as typeof globalThis & { [CHAVE]?: Registro };

const saude: Registro = (raiz[CHAVE] ??= {
  tts: { estado: "nao-testado", desde: null },
  realtime: { estado: "nao-testado", desde: null },
  narrativa: { estado: "nao-testado", desde: null },
});

/**
 * Extrai o código curto do corpo de erro do fornecedor.
 *
 * OpenAI e DeepSeek respondem no mesmo formato (`{ error: { code, type } }`),
 * então um extrator serve aos dois. O que vier é filtrado a `[a-z0-9_.-]` e
 * cortado em 40: um código é um token, e se um dia vier prosa no lugar dele o
 * filtro a descarta em vez de deixá-la entrar no log por uma porta lateral.
 */
export function codigoDe(corpo: string): string {
  let bruto = "";
  try {
    const j = JSON.parse(corpo) as { error?: { code?: unknown; type?: unknown } };
    const e = j?.error;
    if (typeof e?.code === "string") bruto = e.code;
    else if (typeof e?.type === "string") bruto = e.type;
  } catch {
    /* resposta não-JSON (HTML de proxy, texto de gateway) — sem código a extrair */
  }
  const limpo = bruto.toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 40);
  return limpo || "sem-codigo";
}

/**
 * Traduz status HTTP + código em estado.
 *
 * 402 é o "Insufficient Balance" do DeepSeek; 429 com código de cota é o
 * "credit_balance_exhausted" da OpenAI. 429 SEM código de cota é outra coisa —
 * limite de requisições por minuto, que passa sozinho e não é falta de saldo.
 */
export function estadoDe(status: number, codigo: string): Motivo {
  if (status === 401 || status === 403) return "sem-chave";
  if (status === 402) return "sem-cota";
  if (status === 429 && /quota|insufficient|credit|billing/.test(codigo)) return "sem-cota";
  if (codigo === "invalid_api_key") return "sem-chave";
  return "falha";
}

function anotar(servico: Servico, estado: Estado) {
  const anterior = saude[servico].estado;
  if (anterior === estado) return;
  saude[servico] = { estado, desde: new Date().toISOString() };
}

/** Chamada quando o fornecedor respondeu como esperado. */
export function registrarOk(servico: Servico, ms: number) {
  anotar(servico, "ok");
  // Sucesso não vira linha de log: um stdout cheio de "deu certo" é um stdout
  // onde ninguém procura nada. O estado em /api/voice/health já cobre isso.
  void ms;
}

/**
 * Chamada quando o fornecedor recusou. Devolve o motivo, para que a rota possa
 * repassá-lo ao cliente sem reclassificar por conta própria.
 */
export function registrarFalha(
  servico: Servico,
  entrada: { status: number; corpo?: string; ms: number },
): Motivo {
  const codigo = codigoDe(entrada.corpo ?? "");
  const motivo = estadoDe(entrada.status, codigo);
  anotar(servico, motivo);
  console.warn(
    `${ROTULO[servico]} status=${entrada.status} codigo=${codigo} motivo=${motivo} ms=${Math.round(entrada.ms)}`,
  );
  return motivo;
}

/** Falha sem resposta HTTP: rede caiu, DNS, timeout do nosso lado. */
export function registrarQuebra(servico: Servico, causa: string, ms: number): Motivo {
  anotar(servico, "falha");
  // `causa` é nosso, nunca do fornecedor — os chamadores passam rótulos fixos
  // ("abort", "rede", "sem-corpo"), não `e.message`.
  console.warn(`${ROTULO[servico]} status=- codigo=${causa} motivo=falha ms=${Math.round(ms)}`);
  return "falha";
}

/** Falta de configuração: a chave não está no ambiente. Não houve chamada. */
export function registrarSemChave(servico: Servico): Motivo {
  anotar(servico, "sem-chave");
  console.warn(`${ROTULO[servico]} status=- codigo=chave-ausente motivo=sem-chave ms=0`);
  return "sem-chave";
}

/**
 * O retrato atual. Valores são enum fechado gerado aqui, nunca texto de
 * fornecedor — por isso a rota que serve isto não passa por `guardPayload`.
 *
 * Morre no restart do processo, e tudo bem: a pergunta que importa é "o que
 * está acontecendo agora", e o histórico está no log do PM2.
 */
export function saudeAtual() {
  return {
    tts: saude.tts.estado,
    realtime: saude.realtime.estado,
    narrativa: saude.narrativa.estado,
    desde: {
      tts: saude.tts.desde,
      realtime: saude.realtime.desde,
      narrativa: saude.narrativa.desde,
    },
  };
}
