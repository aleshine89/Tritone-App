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

// Le immagini d'avvio per iPhone, quando Tritone è sulla schermata Home: una per misura di schermo (larghezza, altezza, densità),
// uguali alla schermata d'apertura dell'app. Senza, iOS mostra un attimo di schermo vuoto. I file stanno in public/brand/avvio/.
const AVVIO_IPHONE: [number, number, number][] = [[440, 956, 3], [402, 874, 3], [430, 932, 3], [420, 912, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3], [375, 812, 3], [414, 896, 3], [414, 896, 2], [414, 736, 3], [375, 667, 2]];

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Tritone" },
      { name: "description", content: "Il logbook del subacqueo e i moduli per il diving, in un'app sola." },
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
      ...AVVIO_IPHONE.map(([largo, alto, densita]) => ({
        rel: "apple-touch-startup-image",
        media: `(device-width: ${largo}px) and (device-height: ${alto}px) and (-webkit-device-pixel-ratio: ${densita}) and (orientation: portrait)`,
        href: `/brand/avvio/avvio-${largo * densita}x${alto * densita}.png`,
      })),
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
