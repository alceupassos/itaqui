import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/shell/AppShell";
import { themeScript } from "@/components/shell/ThemeToggle";

export const metadata: Metadata = {
  title: "Cockpit do CEO · Grupo Itaqui",
  description:
    "Visão consolidada e preditiva de receita, rentabilidade, clientes, renovações e caixa das quatro unidades do Grupo Itaqui.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#060907",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" data-theme="dark" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
