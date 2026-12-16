import type { Metadata } from "next";
import "./globals.css";
import { AppProviders } from "../components/app-providers";

export const metadata: Metadata = {
  title: "Game 1",
  description: "Карточная игра по мотивам Dota 2 в духе «Гвинта».",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
