import type { Metadata } from "next";
import Script from "next/script";
import { Suspense, type ReactNode } from "react";
import { Providers } from "@/next/providers";
import { SiteShell } from "@/next/site-shell";
import "@/styles/index.css";

export const metadata: Metadata = {
  title: "AuraMind",
  description:
    "AuraMind Eco Mind com assistente inteligente, automacao residencial e recursos de acessibilidade.",
  icons: {
    icon: "/favicon.png",
    shortcut: "/favicon.png",
    apple: "/favicon.png",
  },
};

export const viewport = {
  themeColor: "#0f172a",
};

const vlibrasRootProps = { vw: "" } as Record<string, string>;
const vlibrasButtonProps = { "vw-access-button": "" } as Record<string, string>;
const vlibrasWrapperProps = { "vw-plugin-wrapper": "" } as Record<string, string>;

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Michroma&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Providers>
          <Suspense fallback={null}>
            <SiteShell>{children}</SiteShell>
          </Suspense>
        </Providers>

        <div {...vlibrasRootProps} className="enabled">
          <div {...vlibrasButtonProps} className="active" />
          <div {...vlibrasWrapperProps}>
            <div className="vw-plugin-top-wrapper" />
          </div>
        </div>

        <Script id="vlibras-init" strategy="afterInteractive">{`
          (function () {
            var rootPath = "https://vlibras.gov.br/app";
            var scriptId = "auramind-vlibras-plugin";

            var initializeWidget = function () {
              if (!window.VLibras || window.__auramindVlibrasInitialized) {
                return;
              }

              new window.VLibras.Widget(rootPath);
              window.__auramindVlibrasInitialized = true;
            };

            if (window.VLibras) {
              initializeWidget();
              return;
            }

            if (document.getElementById(scriptId)) {
              return;
            }

            var script = document.createElement("script");
            script.id = scriptId;
            script.src = rootPath + "/vlibras-plugin.js";
            script.async = true;
            script.onload = initializeWidget;
            document.body.appendChild(script);
          })();
        `}</Script>

        <Script
          src="https://cdn.userway.org/widget.js"
          data-account="kQkCAyFa5j"
          data-position="2"
          data-size="small"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
