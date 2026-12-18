import { useEffect, useRef, useState } from "react";
import { signInGoogleIdToken } from "@/lib/auth/client";
import { googleClientPubblico } from "@/lib/auth/google-mode";
import { useT } from "@/lib/i18n";

/**
 * Accesso Google che resta nell'app (18/12/2026).
 *
 * Nell'app installata (display-mode standalone) l'accesso col reindirizzamento porta alla pagina di Google,
 * che Android apre nel browser: al ritorno l'app resta dentro la finestra del browser. Qui invece si usa
 * Google Identity Services: scelta dell'account in un riquadro sopra l'app (FedCM su Android, finestrella
 * altrove), e il server riceve solo l'id token.
 *
 * Nel browser normale resta il reindirizzamento di sempre, che lì funziona. Se Google Identity Services non
 * si carica in pochi secondi (rete, blocco, origine non autorizzata nella console) si torna al tasto di
 * sempre; sotto il tasto nuovo c'è comunque «Non si apre? Entra dal browser».
 */

type CredenzialeGoogle = { credential?: string };
type GoogleId = {
  initialize: (opzioni: Record<string, unknown>) => void;
  renderButton: (dove: HTMLElement, opzioni: Record<string, unknown>) => void;
  prompt: (avviso?: (n: unknown) => void) => void;
  cancel?: () => void;
};
type FinestraConGoogle = Window & { google?: { accounts?: { id?: GoogleId } } };

const SCRIPT = "https://accounts.google.com/gsi/client";
const ATTESA_MS = 5000;

let caricamento: Promise<GoogleId> | null = null;
let inizializzato = "";
// chi riceve la credenziale: l'ultimo tasto montato (GIS ha un solo callback per pagina)
let ricevi: ((credenziale: string) => void) | null = null;
let nonceAttuale = "";

/** Vero nell'app installata (Android, computer) e nell'app aggiunta alla schermata Home su iPhone. */
export function appInstallata(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.("(display-mode: standalone)").matches || window.matchMedia?.("(display-mode: fullscreen)").matches || nav.standalone === true;
}

function caricaGoogle(): Promise<GoogleId> {
  if (caricamento) return caricamento;
  caricamento = new Promise<GoogleId>((ok, ko) => {
    const pronto = () => {
      const id = (window as FinestraConGoogle).google?.accounts?.id;
      if (id) ok(id);
      else ko(new Error("Google non pronto."));
    };
    if ((window as FinestraConGoogle).google?.accounts?.id) return pronto();
    const tag = document.createElement("script");
    tag.src = SCRIPT;
    tag.async = true;
    tag.defer = true;
    tag.onload = pronto;
    tag.onerror = () => ko(new Error("Google non si carica."));
    document.head.append(tag);
    window.setTimeout(() => ko(new Error("Google non risponde.")), ATTESA_MS);
  }).catch((reason: unknown) => {
    caricamento = null;
    throw reason;
  });
  return caricamento;
}

function nuovoNonce(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function AccessoGoogle({
  testo,
  onRedirect,
  onDentro,
  onErrore,
  conRiquadro = false,
}: {
  /** testo del tasto di riserva (quello di sempre) */
  testo: string;
  /** l'accesso col reindirizzamento di sempre */
  onRedirect: () => void;
  /** dopo l'accesso riuscito */
  onDentro: () => Promise<void> | void;
  onErrore: (messaggio: string) => void;
  /** mostra anche il riquadro «Continua come …» di Google appena pronto */
  conRiquadro?: boolean;
}) {
  const t = useT();
  const [modo, setModo] = useState<"carico" | "dentro-app" | "riserva">(() => (typeof window !== "undefined" && appInstallata() ? "carico" : "riserva"));
  const [entro, setEntro] = useState(false);
  const dove = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (modo !== "carico") return;
    let vivo = true;
    void (async () => {
      try {
        const clientId = await googleClientPubblico();
        if (!clientId) throw new Error("Google diretto non attivo.");
        const id = await caricaGoogle();
        if (!vivo) return;
        if (inizializzato !== clientId) {
          nonceAttuale = nuovoNonce();
          id.initialize({
            client_id: clientId,
            nonce: nonceAttuale,
            callback: (risposta: CredenzialeGoogle) => {
              if (risposta.credential && ricevi) ricevi(risposta.credential);
            },
            ux_mode: "popup",
            use_fedcm_for_prompt: true,
            use_fedcm_for_button: true,
            itp_support: true,
            auto_select: false,
            cancel_on_tap_outside: true,
          });
          inizializzato = clientId;
        }
        setModo("dentro-app");
      } catch {
        if (vivo) setModo("riserva");
      }
    })();
    return () => {
      vivo = false;
    };
  }, [modo]);

  // il tasto ufficiale di Google, e (se chiesto) il riquadro «Continua come …»
  useEffect(() => {
    if (modo !== "dentro-app" || !dove.current) return;
    const id = (window as FinestraConGoogle).google?.accounts?.id;
    if (!id) {
      setModo("riserva");
      return;
    }
    const mio = (credenziale: string) => {
      setEntro(true);
      void signInGoogleIdToken(credenziale, nonceAttuale)
        .then(() => onDentro())
        .catch((reason: unknown) => {
          setEntro(false);
          console.warn("Accesso Google:", reason);
          onErrore("Accesso con Google non riuscito. Riprova, o tocca «Non si apre? Entra con Google dal browser».");
        });
    };
    ricevi = mio;
    const larghezza = Math.min(400, Math.max(200, Math.round(dove.current.getBoundingClientRect().width || 320)));
    dove.current.replaceChildren();
    try {
      id.renderButton(dove.current, { type: "standard", theme: "outline", size: "large", shape: "pill", text: "signin_with", logo_alignment: "center", locale: document.documentElement.lang || "it", width: larghezza });
      if (conRiquadro) id.prompt();
    } catch {
      setModo("riserva");
    }
    return () => {
      if (ricevi === mio) ricevi = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo]);

  if (modo === "riserva") return <BottoneGoogle onClick={onRedirect} testo={testo} />;
  return (
    <div className="space-y-1" data-accesso-google={modo}>
      <div ref={dove} className="flex min-h-13 w-full items-center justify-center" aria-busy={modo === "carico" || entro} />
      {entro ? <p className="text-center text-xs text-mist">{t("Entro…")}</p> : null}
      {modo === "dentro-app" ? (
        <button type="button" className="block w-full text-center text-xs text-mist underline-offset-4 hover:underline" onClick={onRedirect}>
          {t("Non si apre? Entra con Google dal browser")}
        </button>
      ) : null}
    </div>
  );
}

export function BottoneGoogle({ onClick, testo }: { onClick: () => void; testo: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-13 w-full items-center justify-center gap-3 rounded-full bg-white text-base font-semibold text-[#1f1f1f] shadow"
    >
      <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
      {testo}
    </button>
  );
}
