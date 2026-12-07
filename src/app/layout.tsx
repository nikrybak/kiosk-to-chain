import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { gameConfig } from "~/modules/config";

import "./globals.css";

export const metadata: Metadata = { title: gameConfig.title };

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
