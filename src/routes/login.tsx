import { useEffect, useRef, useState } from "react";
import { Errore } from "@/components/errore";
import { createFileRoute, Link, Navigate, useNavigate, useRouter } from "@tanstack/react-router";
import { authClient, authEnabled, GROK_PROVIDERS, signIn, signInGoogle } from "@/lib/auth/client";
import { AccessoGoogle, BottoneGoogle } from "@/components/accesso-google";
import { LinguaRapida } from "@/components/lingua-rapida";
import { googleDirettoAttivo } from "@/lib/auth/google-mode";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { clearFondaleCache } from "@/components/app-frame";
import { Copyright } from "@/components/copyright";
import { TestoInformativa } from "@/components/informativa";
import { CLASSE_LINK_LEGALE, LinkLegali } from "@/components/link-legali";
import { messaggioErrore, useT } from "@/lib/i18n";
import { correggiMail, postaDi } from "@/lib/mail-refusi";
import { attesaConferma } from "@/lib/ritmo-controlli";

export const Route = createFileRoute("/login")({ component: Login });

/** Il logo grande si vede solo la prima volta che si apre l'accesso su questo telefono (gruppo 3, B5). */
const LOGO_VISTO = "tritone-logo-visto";
function logoGiaVisto(): boolean {
  try {
    return window.localStorage.getItem(LOGO_VISTO) === "1";
  } catch {
    return false;
  }
}

function Login() {
  const { user, isPending } = useCurrentUserState();
  const [logo, setLogo] = useState(true);
  // Dopo il primo caricamento la scheda resta montata anche quando la sessione si ricontrolla
  // (succede subito dopo «Crea l'account»): sennò si perdono mail e password scritte.
  const [caricato, setCaricato] = useState(false);
  useEffect(() => {
    if (!isPending) setCaricato(true);
  }, [isPending]);
  useEffect(() => {
    if (logoGiaVisto()) {
      setLogo(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setLogo(false);
      try {
        window.localStorage.setItem(LOGO_VISTO, "1");
      } catch {
        // memoria del browser non disponibile
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, []);
  // Dentro con un account (anche con Google): l'iscrizione lasciata a metà non serve più.
  useEffect(() => {
    if (user && !isPending) salvaAttesa(null);
  }, [user, isPending]);
  // Le due schermate col solo logo hanno sempre lo sfondo scuro del logo (#050e12), anche col tema chiaro:
  // così il logo non mostra il suo rettangolo.
  if (logo) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#050e12] px-4">
        <img src="/brand/logo-1152.webp" alt="Tritone" className="w-[min(94vw,760px)] max-h-[82vh] object-contain" />
      </main>
    );
  }
  if (isPending && !caricato) {
    return (
      <main className="grid min-h-dvh place-items-center bg-[#050e12] px-4 py-10">
        <img src="/brand/mark-384.webp" alt="" className="mx-auto h-24 w-24 object-contain" />
      </main>
    );
  }
  if (user) return <Navigate to="/" />;
  return <LoginCard />;
}

/** Iscrizione in attesa del codice: resta sul telefono, così chi chiude l'app torna al codice. */
const IN_ATTESA = "tritone-iscrizione-in-attesa";
const ATTESA_MAX = 24 * 60 * 60 * 1000;
const ATTESA_INVIO = 30;

function leggiAttesa(): string | null {
  try {
    const dato = JSON.parse(window.localStorage.getItem(IN_ATTESA) ?? "null") as { email?: string; quando?: number } | null;
    if (dato?.email && dato.quando && Date.now() - dato.quando < ATTESA_MAX) return dato.email;
  } catch {
    // dato rovinato: si ignora
  }
  return null;
}
function salvaAttesa(email: string | null) {
  try {
    if (email) window.localStorage.setItem(IN_ATTESA, JSON.stringify({ email, quando: Date.now() }));
    else window.localStorage.removeItem(IN_ATTESA);
  } catch {
    // memoria del browser non disponibile
  }
}

type Modo = "up" | "in" | "reset";
type Schermata = "form" | "codice" | "nuova";

function LoginCard() {
  const t = useT();
  const [mode, setMode] = useState<Modo>("up");
  const [schermata, setSchermata] = useState<Schermata>("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [vedi, setVedi] = useState(false);
  const [codice, setCodice] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [fatta, setFatta] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attesa, setAttesa] = useState(0);
  const [googleNuovo, setGoogleNuovo] = useState<boolean | null>(null);
  // La mail scritta entra con Google, non con la password (gruppo 3, C2).
  const [conGoogle, setConGoogle] = useState(false);
  const [daLink, setDaLink] = useState(false);
  const navigate = useNavigate();
  const router = useRouter();
  const inviando = useRef(false);
  // da quando si aspetta la conferma della mail, e quando è partito l'ultimo tentativo di entrare da soli
  const inizioAttesa = useRef(0);
  const ultimoTentativo = useRef(0);

  useEffect(() => {
    void googleDirettoAttivo()
      .then((diretto) => setGoogleNuovo(diretto))
      .catch(() => setGoogleNuovo(false));
  }, []);

  // Link dalla mail (conferma o nuova password), vecchi link col token, oppure iscrizione lasciata a metà.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const conferma = params.get("conferma");
    const nuova = params.get("nuova");
    const codiceLink = (params.get("codice") ?? "").replace(/\D/g, "").slice(0, 6);
    const trovato = params.get("token");
    if (conferma && codiceLink.length === 6) {
      window.history.replaceState(null, "", "/login");
      setEmail(conferma);
      setCodice(codiceLink);
      setSchermata("codice");
      setDaLink(true);
      void verifica(conferma, codiceLink, true);
      return;
    }
    if (nuova) {
      window.history.replaceState(null, "", "/login");
      setEmail(nuova);
      setCodice(codiceLink);
      setMode("reset");
      setSchermata("nuova");
      return;
    }
    if (trovato) setToken(trovato);
    if (params.get("error")) setError("Il link non è più valido. Chiedine un altro.");
    const sospesa = leggiAttesa();
    if (sospesa && !trovato) {
      setEmail(sospesa);
      setSchermata("codice");
    }
  }, []);

  // Conto alla rovescia per «Invia di nuovo».
  useEffect(() => {
    if (attesa <= 0) return;
    const timer = window.setTimeout(() => setAttesa((n) => n - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [attesa]);

  // Se conferma col link da un'altra parte (browser, computer), l'app se ne accorge ed entra da sola.
  // I tentativi sono fitti all'inizio e poi più radi (ritmo-controlli); tornando sull'app, di solito dalla posta, si prova subito.
  useEffect(() => {
    if (schermata !== "codice" || !password || !email || daLink) {
      inizioAttesa.current = 0;
      return;
    }
    if (!inizioAttesa.current) inizioAttesa.current = Date.now();
    let fermo = false;
    let timer = 0;
    const prova = () => {
      if (fermo || document.hidden || busy) return;
      if (Date.now() - ultimoTentativo.current < 3000) return;
      ultimoTentativo.current = Date.now();
      void authClient.signIn.email({ email: email.trim(), password }).then(async (signed) => {
        if (fermo || signed.error) return;
        fermo = true;
        await dentro();
      });
    };
    const prossimo = () => {
      timer = window.setTimeout(() => {
        prova();
        if (!fermo) prossimo();
      }, attesaConferma(Date.now() - inizioAttesa.current));
    };
    prossimo();
    const torna = () => {
      if (!document.hidden) prova();
    };
    document.addEventListener("visibilitychange", torna);
    return () => {
      fermo = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", torna);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schermata, password, email, busy, daLink]);

  async function dentro() {
    salvaAttesa(null);
    clearFondaleCache();
    await router.invalidate();
    await navigate({ to: "/" });
  }

  async function mandaCodice(indirizzo: string) {
    if (inviando.current) return;
    inviando.current = true;
    try {
      await chiediMail(indirizzo);
      setAttesa(ATTESA_INVIO);
    } finally {
      inviando.current = false;
    }
  }

  function apriCodice(indirizzo: string) {
    salvaAttesa(indirizzo);
    setCodice("");
    setSchermata("codice");
    setAttesa(ATTESA_INVIO);
  }

  /** Accesso Google dentro l'app riuscito: come dopo ogni accesso. */
  async function dentroConGoogle() {
    // L'accesso con l'id token (POST /sign-in/social) non avvisa la sessione di better-auth, che resta «fuori»:
    // senza questo l'app tornava alla scelta dell'account finché non si ricaricava. Una ricarica dentro l'app
    // (stesso indirizzo, quindi resta l'app installata) rilegge la sessione già aperta.
    salvaAttesa(null);
    clearFondaleCache();
    window.location.replace("/");
  }

  function googleDiretto() {
    salvaAttesa(null);
    void signInGoogle({ callbackURL: "/" }).catch((reason: unknown) => {
      setError(messaggioErrore(reason, "Accesso con Google non riuscito. Riprova."));
    });
  }

  async function enter() {
    setBusy(true);
    setError(null);
    setInfo(null);
    setConGoogle(false);
    const indirizzo = email.trim();
    try {
      if (mode === "reset") {
        await chiediRecupero(indirizzo);
        setCodice("");
        setPassword("");
        setSchermata("nuova");
        setAttesa(ATTESA_INVIO);
        return;
      }
      if (mode === "up") {
        if (password.length < 10) throw new Error("La password deve avere almeno 10 caratteri.");
        const created = await authClient.signUp.email({
          email: indirizzo,
          password,
          name: indirizzo.split("@")[0] || "Subacqueo",
        });
        if (!created.error) {
          apriCodice(indirizzo);
          return;
        }
        const message = created.error.message || "";
        if (!accountGiaEsiste(message)) {
          // l'account c'è ma la mail col codice non è partita: si resta sul codice, con «Invia di nuovo»
          if (/brevo|chiave|mail|partita/i.test(message)) {
            apriCodice(indirizzo);
            setAttesa(0);
            setError(humanAuth(message));
            return;
          }
          throw new Error(message || "Registrazione non riuscita.");
        }
        // Mail già registrata: si prova a entrare con la stessa password.
      }
      const signed = await authClient.signIn.email({ email: indirizzo, password });
      if (signed.error) {
        const message = signed.error.message || "Accesso non riuscito.";
        if (/verif/i.test(message)) {
          apriCodice(indirizzo);
          await mandaCodice(indirizzo);
          return;
        }
        if (await entraConGoogle(indirizzo)) {
          setConGoogle(true);
          return;
        }
        if (mode === "up") throw new Error("Questa email è già registrata. Entra con la password.");
        throw new Error(message);
      }
      await dentro();
    } catch (reason) {
      setError(humanAuth(reason instanceof Error ? reason.message : "Accesso non riuscito."));
    } finally {
      setBusy(false);
    }
  }

  async function verifica(indirizzo: string, otp: string, link = false) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/auth/email-otp/verify-email${link ? "?da=link" : ""}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: indirizzo.trim(), otp }),
      });
      const body = (await response.json().catch(() => null)) as { message?: string; code?: string } | null;
      if (!response.ok) throw new Error(body?.message || body?.code || "Codice non valido.");
      salvaAttesa(null);
      clearFondaleCache();
      // ricarica completa: la sessione appena creata vale subito in tutta l'app
      window.location.assign("/");
    } catch (reason) {
      setCodice("");
      setError(erroreCodice(reason instanceof Error ? reason.message : ""));
      setBusy(false);
    }
  }

  async function salvaNuova() {
    setBusy(true);
    setError(null);
    try {
      if (codice.length !== 6) throw new Error("Scrivi il codice di 6 cifre che trovi nella mail.");
      if (password.length < 10) throw new Error("La password deve avere almeno 10 caratteri.");
      const response = await fetch("/api/auth/email-otp/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), otp: codice, password }),
      });
      const body = (await response.json().catch(() => null)) as { message?: string; code?: string } | null;
      if (!response.ok) throw new Error(erroreCodice(body?.message || body?.code || ""));
      const signed = await authClient.signIn.email({ email: email.trim(), password });
      if (signed.error) {
        setSchermata("form");
        setMode("in");
        setFatta(true);
        return;
      }
      await dentro();
    } catch (reason) {
      setError(humanAuth(reason instanceof Error ? reason.message : "Non salvata."));
    } finally {
      setBusy(false);
    }
  }

  async function salvaPassword() {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      if (password.length < 10) throw new Error("La password deve avere almeno 10 caratteri.");
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: password, token }),
      });
      const body = (await response.json().catch(() => null)) as { message?: string } | null;
      if (!response.ok) throw new Error(body?.message || "Il link non è più valido. Chiedine un altro.");
      setToken(null);
      setPassword("");
      setFatta(true);
      setMode("in");
      window.history.replaceState(null, "", "/login");
    } catch (reason) {
      setError(humanAuth(reason instanceof Error ? reason.message : "Il link non è più valido."));
    } finally {
      setBusy(false);
    }
  }

  function correggi() {
    salvaAttesa(null);
    setSchermata("form");
    setMode(mode === "reset" ? "reset" : "up");
    setCodice("");
    setError(null);
    setInfo(null);
    setDaLink(false);
  }

  const campoPassword = (etichetta: string, nuovaPassword: boolean) => (
    <div className="block text-sm">
      <label htmlFor="campo-password" className="mb-1 block text-mist">{t(etichetta)}</label>
      <span className="relative block">
        <input
          id="campo-password"
          type={vedi ? "text" : "password"}
          required
          autoComplete={nuovaPassword ? "new-password" : "current-password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="min-h-11 w-full rounded-xl border border-line bg-abyss py-2 pr-12 pl-3 outline-none focus-visible:border-lagoon"
        />
        <button
          type="button"
          onClick={() => setVedi((v) => !v)}
          aria-label={vedi ? t("Nascondi la password") : t("Mostra la password")}
          aria-pressed={vedi}
          className="absolute inset-y-0 right-0 grid w-12 place-items-center text-mist"
        >
          <Occhio aperto={vedi} />
        </button>
      </span>
      {nuovaPassword ? (
        <span className={`mt-1 block text-xs ${password.length >= 10 || !password ? "text-mist" : "text-warning"}`}>
          {password.length >= 10 ? t("Va bene.") : t("Almeno 10 caratteri ({n} di 10)", { n: password.length })}
        </span>
      ) : null}
    </div>
  );

  if (token) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-4 py-10 text-foam">
        <h1 className="text-3xl leading-none">{t("Nuova password")}</h1>
        <p className="mt-4 text-base leading-relaxed">{t("Scegline una di almeno 10 caratteri. Quella vecchia non funziona più.")}</p>
        <form
          className="mt-6 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void salvaPassword();
          }}
        >
          {campoPassword("Password", true)}
          {error ? <Errore className="text-sm">{t(error)}</Errore> : null}
          <button type="submit" disabled={busy} className="min-h-12 w-full rounded-full bg-lagoon font-medium disabled:opacity-60">
            {busy ? t("Attendi…") : t("Salva la password")}
          </button>
        </form>
      </main>
    );
  }

  if (schermata === "codice" || schermata === "nuova") {
    const nuova = schermata === "nuova";
    const posta = postaDi(email.trim());
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center bg-abyss px-4 py-10 pt-[calc(2.5rem+env(safe-area-inset-top))] text-foam">
        <img src="/brand/mark-384.webp" alt="" className="logo-accesso mx-auto h-16 w-16 rounded-2xl object-contain" />
        <h1 className="mt-4 text-center text-3xl leading-none">{nuova ? t("Nuova password") : t("Controlla la posta")}</h1>
        <p className="mt-4 text-center text-base leading-relaxed text-mist">
          {nuova ? t("Se l'account esiste, abbiamo mandato un codice di 6 cifre a") : t("Abbiamo mandato un codice di 6 cifre a")}
        </p>
        <p className="mt-1 break-all text-center text-xl leading-tight font-medium">{email.trim()}</p>
        <button type="button" onClick={correggi} className="mx-auto mt-1 min-h-11 px-3 text-sm text-lagoon underline underline-offset-4">
          {t("Non è la tua mail? Correggila")}
        </button>

        <form
          className="mt-4 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (nuova) void salvaNuova();
            else if (codice.length === 6) void verifica(email, codice);
          }}
        >
          <label className="block">
            <span className="mb-2 block text-center text-sm text-mist">{t("Scrivi qui il codice")}</span>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={6}
              value={codice}
              disabled={busy && !nuova}
              autoFocus
              onChange={(event) => {
                const solo = event.target.value.replace(/\D/g, "").slice(0, 6);
                setCodice(solo);
                setError(null);
                if (!nuova && solo.length === 6) void verifica(email, solo);
              }}
              aria-label={t("Codice di 6 cifre")}
              className="mx-auto block min-h-16 w-full max-w-72 rounded-2xl border border-line bg-abyss text-center text-4xl tracking-[0.4em] tabular-nums outline-none focus-visible:border-lagoon"
            />
          </label>
          {nuova ? campoPassword("Nuova password", true) : null}
          {error ? <Errore className="justify-center text-center text-sm">{t(error)}</Errore> : null}
          {info ? <p className="text-center text-sm text-lagoon">{t(info)}</p> : null}
          {nuova ? (
            <button type="submit" disabled={busy} className="min-h-12 w-full rounded-full bg-lagoon font-medium text-ink disabled:opacity-60">
              {busy ? t("Attendi…") : t("Salva ed entra")}
            </button>
          ) : busy ? (
            <p className="text-center text-sm text-mist">{daLink ? t("Confermo l'account…") : t("Controllo il codice…")}</p>
          ) : null}
        </form>

        {posta ? (
          <a href={posta.url} target="_blank" rel="noreferrer" className="mt-5 grid min-h-12 place-items-center rounded-full border border-line text-sm font-medium">
            {t("Apri {nome}", { nome: posta.nome })}
          </a>
        ) : null}

        <div className="mt-5 rounded-2xl border border-line bg-deep p-4 text-sm leading-relaxed">
          <p className="font-medium">{t("Non la trovi?")}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-mist">
            <li>{t("Guarda in Spam o Posta indesiderata.")}</li>
            {posta?.promozioni ? <li>{t("Su Gmail guarda anche nella scheda Promozioni.")}</li> : null}
            <li>{t("Arriva da noreply@tritoneapp.it, con oggetto «{oggetto}».", { oggetto: nuova ? t("Codice per la nuova password di Tritone") : t("Il tuo codice Tritone") })}</li>
            <li>{t("Il codice vale 24 ore. Se ne chiedi un altro, vale solo l'ultimo.")}</li>
          </ul>
        </div>

        <button
          type="button"
          disabled={busy || attesa > 0}
          className="mt-4 min-h-12 w-full rounded-full border border-line text-sm font-medium disabled:opacity-50"
          onClick={() => {
            setBusy(true);
            setError(null);
            setInfo(null);
            const richiesta = nuova ? chiediRecupero(email.trim()).then(() => setAttesa(ATTESA_INVIO)) : mandaCodice(email.trim());
            void richiesta
              .then(() => {
                setCodice("");
                setInfo("Codice nuovo inviato. Vale solo l'ultimo.");
              })
              .catch((reason: unknown) => setError(humanAuth(reason instanceof Error ? reason.message : "La mail non è partita.")))
              .finally(() => setBusy(false));
          }}
        >
          {attesa > 0 ? t("Invia di nuovo tra {n} s", { n: attesa }) : t("Invia di nuovo")}
        </button>

        {!nuova ? (
          <button
            type="button"
            className="mt-2 min-h-11 text-sm text-mist"
            onClick={() => {
              if (!password) {
                salvaAttesa(null);
                setSchermata("form");
                setMode("in");
                setInfo(null);
                setError(null);
                setFatta(false);
                return;
              }
              setBusy(true);
              setError(null);
              void authClient.signIn.email({ email: email.trim(), password })
                .then(async (signed) => {
                  if (signed.error) {
                    if (/verif/i.test(signed.error.message || "")) {
                      setError("L'account non risulta ancora confermato. Scrivi il codice o apri il link della mail.");
                      return;
                    }
                    throw new Error(signed.error.message || "");
                  }
                  await dentro();
                })
                .catch((reason: unknown) => setError(humanAuth(reason instanceof Error ? reason.message : "Accesso non riuscito.")))
                .finally(() => setBusy(false));
            }}
          >
            {t("Ho già confermato con il link della mail")}
          </button>
        ) : (
          <button type="button" className="mt-2 min-h-11 text-sm text-mist" onClick={() => { setSchermata("form"); setMode("in"); setError(null); setInfo(null); }}>
            {t("Torna all'accesso")}
          </button>
        )}
        <PiedeAccesso className="mt-10" />
      </main>
    );
  }

  const suggerita = correggiMail(email);

  return (
    <main className="min-h-dvh bg-abyss px-4 py-10 pt-[calc(2.5rem+env(safe-area-inset-top))] text-foam">
      <LinguaRapida className="mx-auto -mt-6 flex max-w-5xl justify-end" />
      <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-2 md:items-center">
        <section>
          <img src="/brand/logo-1152.webp" alt="Tritone" className="logo-accesso mx-auto h-44 w-auto max-w-full rounded-3xl object-contain md:h-56" />
          <h1 className="sr-only">Tritone</h1>
          <p className="mx-auto mt-2 max-w-md text-center text-base text-mist md:mx-0 md:text-left">
            {t("Il tuo logbook e i moduli per il diving, in un'app sola.")}
          </p>
        </section>
        <section className="rounded-card border border-line bg-deep p-5">
          {authEnabled ? (
            <div className="space-y-2">
              {googleNuovo ? (
                <AccessoGoogle testo={t("Entra con Google")} onRedirect={googleDiretto} onDentro={dentroConGoogle} onErrore={setError} conRiquadro />
              ) : googleNuovo === false ? (
                GROK_PROVIDERS.filter((provider) => provider.idp === "google").map((provider) =>
                  provider.idp === "google" ? (
                    <BottoneGoogle key={provider.providerId} onClick={() => { salvaAttesa(null); void signIn(provider.providerId, { callbackURL: "/" }); }} testo={t("Entra con Google")} />
                  ) : (
                    <button
                      key={provider.providerId}
                      type="button"
                      onClick={() => signIn(provider.providerId, { callbackURL: "/" })}
                      className="min-h-11 w-full rounded-full border border-line text-sm"
                    >
                      {t("Continua con {nome}", { nome: provider.label })}
                    </button>
                  ),
                )
              ) : (
                <div className="min-h-13" />
              )}
              <p className="text-center text-xs text-mist">{t("Con Google entri subito, senza mail da confermare.")}</p>
              {/* i documenti si possono leggere prima di entrare, anche con Google (GDPR art. 13) */}
              <p className="pt-1 text-center text-xs text-mist">{t("Prima di entrare puoi leggere:")}</p>
              <LinkLegali className="justify-center" />
              <p className="pt-3 text-center text-xs uppercase tracking-widest text-mist">{t("oppure con la tua mail")}</p>
            </div>
          ) : null}
          <div className="mt-3 grid grid-cols-2 gap-2 rounded-full bg-abyss p-1 text-sm">
            <button
              type="button"
              className={`min-h-11 rounded-full ${mode === "up" ? "bg-surface text-foam" : "text-mist"}`}
              onClick={() => { setMode("up"); setError(null); }}
            >
              {t("Nuovo account")}
            </button>
            <button
              type="button"
              className={`min-h-11 rounded-full ${mode !== "up" ? "bg-surface text-foam" : "text-mist"}`}
              onClick={() => { setMode("in"); setError(null); }}
            >
              {t("Ho già l'accesso")}
            </button>
          </div>
          <form
            className="mt-5 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              void enter();
            }}
          >
            <label className="block text-sm">
              <span className="mb-1 block text-mist">{t("Email")}</span>
              <input
                type="email"
                required
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="min-h-11 w-full rounded-xl border border-line bg-abyss px-3 outline-none focus-visible:border-lagoon"
              />
            </label>
            {suggerita ? (
              <button
                type="button"
                onClick={() => setEmail(suggerita)}
                className="block w-full rounded-xl border border-warning/60 bg-abyss px-3 py-2 text-left text-sm"
              >
                {t("Forse intendevi")} <span className="font-medium break-all">{suggerita}</span>? <span className="text-lagoon">{t("Tocca per correggere")}</span>
              </button>
            ) : null}
            {mode === "reset" ? <p className="text-sm text-mist">{t("Ti mandiamo un codice per scegliere una nuova password.")}</p> : null}
            {mode === "reset" ? null : campoPassword(mode === "up" ? "Scegli una password" : "Password", mode === "up")}
            {fatta ? <p className="text-sm text-lagoon">{t("Password aggiornata. Ora puoi entrare.")}</p> : null}
            {conGoogle ? (
              <div className="rounded-xl border border-warning/60 bg-abyss p-3">
                <p className="text-sm">{t("Questa mail entra con Google. Tocca il tasto qui sotto: la password non serve.")}</p>
                <div className="mt-3">
                  {googleNuovo ? (
                    <AccessoGoogle testo={t("Entra con Google")} onRedirect={googleDiretto} onDentro={dentroConGoogle} onErrore={setError} />
                  ) : (
                    <BottoneGoogle
                      onClick={() => {
                        const google = GROK_PROVIDERS.find((provider) => provider.idp === "google");
                        salvaAttesa(null);
                        if (google) void signIn(google.providerId, { callbackURL: "/" });
                      }}
                      testo={t("Entra con Google")}
                    />
                  )}
                </div>
              </div>
            ) : null}
            {error ? <Errore className="text-sm">{t(error)}</Errore> : null}
            <button
              type="submit"
              disabled={busy || !authEnabled}
              className="min-h-12 w-full rounded-full bg-lagoon font-semibold text-ink shadow-[0_0_22px_rgba(94,234,212,0.25)] disabled:opacity-60"
            >
              {busy ? t("Attendi…") : mode === "up" ? t("Crea l'account") : mode === "reset" ? t("Mandami il codice") : t("Entra")}
            </button>
            {mode === "up" ? <p className="text-center text-xs text-mist">{t("Ti mandiamo un codice di 6 cifre per confermare la mail.")}</p> : null}
            {mode === "up" ? (
              <div>
                <p className="text-center text-xs text-mist">{t("Prima di iscriverti puoi leggere:")}</p>
                <LinkLegali className="justify-center" />
              </div>
            ) : null}
            {mode === "up" ? (
              <details className="rounded-xl border border-line px-3">
                <summary className="flex min-h-11 cursor-pointer items-center text-sm text-lagoon">{t("Come trattiamo i tuoi dati (informativa)")}</summary>
                <div className="pb-3">
                  <TestoInformativa />
                </div>
              </details>
            ) : null}
            {mode === "in" ? (
              <button type="button" className="min-h-11 w-full text-sm text-mist" onClick={() => { setMode("reset"); setError(null); setFatta(false); }}>
                {t("Password dimenticata")}
              </button>
            ) : null}
            {mode === "reset" ? (
              <button type="button" className="min-h-11 w-full text-sm text-mist" onClick={() => { setMode("in"); setError(null); }}>
                {t("Torna all'accesso")}
              </button>
            ) : null}
          </form>
          {!authEnabled ? <p className="mt-4 text-sm text-mist">{t("L'accesso non è ancora attivo.")}</p> : null}
        </section>
      </div>
      <PiedeAccesso className="mx-auto mt-10 max-w-5xl" />
    </main>
  );
}

/** Piede della pagina di accesso: i documenti da leggere, chi gestisce l'app e il copyright. */
function PiedeAccesso({ className = "" }: { className?: string }) {
  const t = useT();
  return (
    <footer className={className}>
      <LinkLegali className="justify-center">
        <Link to="/note-legali" className={CLASSE_LINK_LEGALE}>
          {t("Chi siamo e note legali")}
        </Link>
      </LinkLegali>
      <Copyright className="mt-2" />
    </footer>
  );
}

function Occhio({ aperto }: { aperto: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {aperto ? null : <path d="M3 3l18 18" />}
    </svg>
  );
}

/** Dopo «Email o password non corretti»: la mail entra solo con Google? (gruppo 3, C2) */
async function entraConGoogle(email: string): Promise<boolean> {
  try {
    const response = await fetch("/api/auth/metodo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const body = (await response.json().catch(() => null)) as { google?: boolean } | null;
    return body?.google === true;
  } catch {
    return false;
  }
}

function accountGiaEsiste(message: string): boolean {
  const text = message.toLowerCase();
  return text.includes("already") || text.includes("esist");
}

async function chiediRecupero(email: string) {
  const response = await fetch("/api/auth/recupera-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  const body = (await response.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
  if (response.ok && body?.ok !== false) return;
  throw new Error(body?.message || "La mail non è partita.");
}
async function chiediMail(email: string) {
  const response = await fetch("/api/auth/conferma-mail", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  const body = (await response.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
  if (response.ok && body?.ok !== false) return;
  throw new Error(body?.message || "La mail non è partita.");
}

function erroreCodice(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("too many") || text.includes("attempt")) return "Troppi tentativi con questo codice. Tocca «Invia di nuovo» per averne uno nuovo.";
  if (text.includes("expired") || text.includes("scadut")) return "Il codice è scaduto. Tocca «Invia di nuovo» per averne uno nuovo.";
  if (text.includes("rate")) return "Troppe richieste. Aspetta un minuto e riprova.";
  if (text.includes("password")) return humanAuth(message);
  return "Codice non giusto. Controlla l'ultima mail arrivata e riprova.";
}

function humanAuth(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("already") || text.includes("esist")) return "Questa email è già registrata. Entra con la password.";
  if (text.includes("password") && (text.includes("short") || text.includes("8") || text.includes("10") || text.includes("caratter"))) {
    return "La password deve avere almeno 10 caratteri.";
  }
  // la mail non parte per un problema di impostazioni: chi si iscrive non deve leggere le istruzioni per il gestore (25/12/2026)
  if (text.includes("segreti") || text.includes("brevo") || text.includes("xkeysib") || text.includes("mittente") || (text.includes("chiave") && text.includes("api"))) {
    return "Non riusciamo a mandarti la mail ora: entra con Google o riprova tra poco.";
  }
  if (text.includes("chiave") || text.includes("partita")) return message;
  if (text.includes("verif")) return "La mail non è ancora confermata. Scrivi il codice che ti abbiamo mandato.";
  if (text.includes("codice") || text.includes("tentativi") || text.includes("richieste")) return message;
  if (text.includes("token") || text.includes("link non")) return "Il link non è più valido. Chiedine un altro.";
  if (text.includes("too many") || text.includes("rate")) return "Troppe richieste. Aspetta un minuto e riprova.";
  if (text.includes("invalid") || text.includes("credential")) return "Email o password non corretti.";
  if (text.includes("origin")) return "Accesso non riuscito da questo collegamento. Riprova.";
  return message || "Accesso non riuscito.";
}
