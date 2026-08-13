import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const csp = [
  "default-src 'self'",
  // 'unsafe-eval' apenas em desenvolvimento (react refresh); nunca em produção.
  isProd ? "script-src 'self' 'unsafe-inline'" : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  // o áudio do Adit chega por stream WebRTC, não por arquivo servido daqui
  "media-src 'self' blob: mediastream:",
  "font-src 'self' data:",
  /**
   * A conversa por voz abre um canal direto entre o navegador e o serviço de
   * voz — é assim que o áudio trafega sem passar pelo servidor, e é o que dá a
   * latência de conversa. Sem estas duas origens, a política bloqueia a troca
   * de SDP e o navegador relata apenas "falha de rede", sem dizer que foi ele
   * mesmo quem barrou.
   *
   * A abertura é nominal e mínima: só a API de voz, e nada mais. Todo o resto
   * do cockpit continua preso a 'self'.
   */
  "connect-src 'self' https://api.openai.com wss://api.openai.com",
  "object-src 'none'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
  isProd ? "upgrade-insecure-requests" : "",
].filter(Boolean).join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    /**
     * `microphone=(self)` libera o microfone para a própria origem — e só.
     *
     * Estava como `microphone=()`, que é a negação total: nenhuma origem pode
     * usar, nem a própria página. O navegador então recusa `getUserMedia` antes
     * de qualquer prompt, e o erro devolvido é NotAllowedError — indistinguível
     * de uma negação do usuário. Foi o que me fez procurar em Ajustes do Sistema
     * uma causa que estava aqui.
     *
     * Câmera, localização e o resto continuam negados: o cockpit não usa nenhum.
     */
    value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  ...(isProd
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Nada que dependa de sessão pode ficar em cache intermediário.
      {
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store, no-cache, must-revalidate, private" },
          { key: "Pragma", value: "no-cache" },
        ],
      },
    ];
  },
};

export default nextConfig;
