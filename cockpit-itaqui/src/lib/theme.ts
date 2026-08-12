/**
 * Cor com transparência sobre um valor que pode ser variável de tema.
 *
 * O cockpit inteiro escrevia transparência colando dois dígitos no fim do
 * hexadecimal, no formato `cor` seguido de `3A`. É compacto e funciona, mas amarra a cor a um
 * literal: no momento em que a cor passa a vir de `var(--color-lime)`, colar
 * `3A` no fim produz `var(--color-lime)3A`, que o navegador descarta em
 * silêncio. E era exatamente essa amarra que impedia o tema claro de existir,
 * porque o limão do tema escuro sobre fundo branco é ausência de informação.
 *
 * `color-mix` resolve nos dois mundos: aceita hexadecimal, `var()`, `oklch`,
 * o que vier. A porcentagem é opacidade — `alpha(cor, 23)` é o antigo `3A`.
 */
export const alpha = (color: string, pct: number) =>
  `color-mix(in srgb, ${color} ${pct}%, transparent)`;

/**
 * Identificador seguro para `<defs>` de SVG a partir de uma cor.
 *
 * Gradientes de SVG precisam de um id, e o atalho era usar a própria cor sem o
 * `#`. Com cores vindas de `var(--x)` isso geraria ids com parênteses e traços,
 * que colidem com a sintaxe de seletor. Aqui vira só letra e número.
 */
export const colorKey = (color: string) => color.replace(/[^a-zA-Z0-9]/g, "");
