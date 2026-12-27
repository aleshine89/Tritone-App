import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { LinguaProvider } from "@/lib/i18n";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { RegisterPwa } from "@/components/pwa";
import { TemaTelefono } from "@/components/tema-telefono";
import { SCRITTO_RIPARA } from "@/lib/ripara-pezzi";
import "@fontsource/fraunces/latin-500.css";
import "@fontsource/fraunces/latin-600.css";
import "@fontsource/outfit/latin-400.css";
import "@fontsource/outfit/latin-500.css";
import "@fontsource/outfit/latin-600.css";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Tritone" },
      { name: "description", content: "Quaderno di bordo per le scuole subacquee: ogni scuola ha la sua area, i subacquei inviano i moduli solo a lei." },
      { name: "theme-color", content: "#050d12" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black" },
      { name: "apple-mobile-web-app-title", content: "Tritone" },
    ],
    links: [
      { rel: "icon", type: "image/png", href: "/brand/icona-192.png?v=14" },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/brand/icona-180.png?v=14" },
    ],
  }),
  component: () => (
    <html lang="it" className="antialiased" suppressHydrationWarning>
      <head>
        {/* Prima di tutto: se un pezzo dell'app non arriva, queste righe lo rimettono a posto e ricaricano (ripara-pezzi.ts). */}
        <script dangerouslySetInnerHTML={{ __html: SCRITTO_RIPARA }} />
        <script
          dangerouslySetInnerHTML={{
            // Chiara o scura e testo grande, prima che la pagina si disegni (le stesse chiavi di lib/tema.ts).
            // Chi apre l'app per la prima volta segue il telefono; chi la usava già resta in scura finché non sceglie.
            __html: `try{var d=document.documentElement,L=localStorage,v=L.getItem("tritone-chiara");if(v===null){v=L.length?"0":"auto";L.setItem("tritone-chiara",v)}if(v==="1"||(v==="auto"&&window.matchMedia&&matchMedia("(prefers-color-scheme: light)").matches)){d.classList.add("chiara");var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","#f4f7f5")}if(L.getItem("tritone-testo-grande")==="1")d.classList.add("grande")}catch(e){}`,
          }}
        />
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <RegisterPwa />
        <TemaTelefono />
        <AuthProvider>
          <LinguaProvider>
            <Outlet />
          </LinguaProvider>
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});
