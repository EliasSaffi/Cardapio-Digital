import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Casa & Café | Cardápio digital",
  description:
    "Uma pausa gostosa. Conheça nosso cardápio de cafés, doces, lanches e sabores veganos.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
