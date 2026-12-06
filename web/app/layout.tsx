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

        <Script id="vlibras-init" strategy="afterInteractive">{`
          (function () {
            var rootPath = "https://vlibras.gov.br/app";
            var scriptId = "auramind-vlibras-plugin";

            // VLibras 7+ draws its button inside a shadow DOM (#vlibras-access-wrapper),
            // which the page CSS cannot reach. Inject the positioning into the shadow root.
            // CSS variables (--a11y-*) from index.css are inherited into the shadow DOM.
            var shadowCss =
              "#vlibras-access{right:var(--a11y-vlibras-right,84px)!important;left:auto!important;" +
              "top:auto!important;bottom:var(--a11y-vertical-center,50%)!important;transform:translateY(50%)!important;" +
              "width:var(--a11y-icon-size,46px)!important;height:var(--a11y-icon-size,46px)!important;z-index:2147483000!important}" +
              "#vlibras-access:hover,#vlibras-access:has(#vlibras-button:focus-visible){width:var(--a11y-vlibras-expanded-width,230px)!important}" +
              "#vlibras-button,#vlibras-popup{height:var(--a11y-icon-size,46px)!important;border-radius:var(--a11y-vlibras-icon-radius,10px)!important}" +
              "#vlibras-button{width:var(--a11y-icon-size,46px)!important;box-shadow:0 4px 12px rgba(0,0,0,.3)!important}" +
              "#vlibras-button img{width:100%!important;height:100%!important}";

            var styleVlibrasButton = function () {
              var host = document.getElementById("vlibras-access-wrapper");
              var root = host && host.shadowRoot;
              if (!root) return false;
              if (!root.getElementById("auramind-vlibras-position")) {
                var style = document.createElement("style");
                style.id = "auramind-vlibras-position";
                style.textContent = shadowCss;
                root.appendChild(style);
              }
              return true;
            };

            var watchVlibrasButton = function () {
              if (styleVlibrasButton()) return;
              var observer = new MutationObserver(function () {
                if (styleVlibrasButton()) observer.disconnect();
              });
              observer.observe(document.body, { childList: true });
              setTimeout(function () { observer.disconnect(); }, 30000);
            };

            var initializeWidget = function () {
              if (!window.VLibras || window.__auramindVlibrasInitialized) {
                watchVlibrasButton();
                return;
              }

              new window.VLibras.Widget(rootPath);
              window.__auramindVlibrasInitialized = true;
              watchVlibrasButton();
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
