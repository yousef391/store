import type { Metadata, Viewport } from "next";
import { I18nProvider } from "@/hooks/useI18n";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#0a0a0a",
};

export const metadata: Metadata = {
  title: "ROVA — Streetwear Premium",
  description:
    "Élevez votre quotidien avec du streetwear premium. Livraison 58 Wilayas. Paiement à la livraison.",
  keywords: ["ROVA", "streetwear", "Algérie", "vêtements", "mode", "premium"],
  openGraph: {
    title: "ROVA — Streetwear Premium",
    description: "Élevez votre quotidien avec du streetwear premium.",
    type: "website",
  },
};

import { Suspense } from "react";
import PixelScripts from "@/components/PixelScripts";
import AttributionTracker from "@/components/AttributionTracker";

export const revalidate = 60; // Revalidate layout data every 60 seconds

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Montserrat:wght@300;400;500;700;900&display=swap"
          rel="stylesheet"
        />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
                window.addEventListener('load', () => {
                  navigator.serviceWorker.register('/sw.js').then((reg) => {
                    reg.update();
                  }).catch(() => {});
                });
              }
            `,
          }}
        />
      </head>
      <body className="antialiased">
        <I18nProvider>
          {children}
        </I18nProvider>
        <Suspense fallback={null}>
          <PixelScripts />
          <AttributionTracker />
        </Suspense>
      </body>
    </html>
  );
}
