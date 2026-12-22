import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProviders } from "../components/app-providers";
import { LiveBackgroundProvider } from "../components/background-theme";

export const metadata: Metadata = {
  title: "Game 1",
  description: "Карточная игра по мотивам Dota 2 в духе «Гвинта».",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <LiveBackgroundProvider>
          <AppProviders>{children}</AppProviders>
        </LiveBackgroundProvider>
      </body>
    </html>
  );
}
