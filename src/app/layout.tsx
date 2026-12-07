import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { gameConfig, palette } from "~/modules/config";
import { themeStyle } from "~/ui/theme";

import "./globals.css";

export const metadata: Metadata = {
  title: gameConfig.title,
  description: "Браузерная игра про магазин с честным учётом денег и товаров",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: palette.ink,
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="ru" style={themeStyle()}>
      <body>{children}</body>
    </html>
  );
}
