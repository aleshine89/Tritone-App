import { useEffect, useState } from "react";
import { authClient, authEnabled } from "./client";

/** Normalized user shape used across the app, auth on or off. */
export type AppUser = {
  id: string;
  displayName: string | null;
  primaryEmail: string | null;
  profileImageUrl: string | null;
  /** True when this is the sandbox/dev fallback (auth not configured). */
  isDevFallback: boolean;
};

/**
 * Stable fallback user, used ONLY when auth is disabled
 * (`VITE_AUTH_ENABLED=false`, the shipped default). With auth on, the sandbox
 * live preview does real sign-in via the baked preview client. Its id is
 * `"dev-user"` — the SAME id `verify.server.ts` returns server-side — so per-user
 * rows written in that mode belong to one consistent owner.
 */
export const DEV_USER: AppUser = {
  id: "dev-user",
  displayName: "Dev User",
  primaryEmail: "dev@example.com",
  profileImageUrl: null,
  isDevFallback: true,
};

/**
 * L'ultimo utente entrato su questo telefono (solo id, nome, mail, foto). Serve quando la rete è lenta
 * o assente: l'app si apre lo stesso invece di mandare alla pagina di iscrizione (gruppo 3, C1).
 * Si cancella quando il server dice davvero che non c'è sessione, e all'uscita.
 */
const UTENTE_NOTO = "tritone-utente-noto";

function leggiUtenteNoto(): AppUser | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const dato = JSON.parse(localStorage.getItem(UTENTE_NOTO) ?? "null") as Partial<AppUser> | null;
    if (!dato || typeof dato.id !== "string" || !dato.id) return null;
    return {
      id: dato.id,
      displayName: dato.displayName ?? null,
      primaryEmail: dato.primaryEmail ?? null,
      profileImageUrl: dato.profileImageUrl ?? null,
      isDevFallback: false,
    };
  } catch {
    return null;
  }
}

function ricordaUtenteNoto(user: AppUser) {
  try {
    const prima = localStorage.getItem(UTENTE_NOTO);
    const dopo = JSON.stringify({ id: user.id, displayName: user.displayName, primaryEmail: user.primaryEmail, profileImageUrl: user.profileImageUrl });
    if (prima !== dopo) localStorage.setItem(UTENTE_NOTO, dopo);
  } catch {
    // memoria del telefono non disponibile
  }
}

/** All'uscita, o quando il server dice che la sessione non c'è più. */
export function dimenticaUtenteNoto() {
  try {
    localStorage.removeItem(UTENTE_NOTO);
  } catch {
    // niente da fare
  }
}

/** `useCurrentUserState()` result: the user plus the session-loading flag. */
export type CurrentUserState = {
  /** The user — `null` BOTH while the session loads and when signed out. */
  user: AppUser | null;
  /** True while the session is still resolving — don't treat `user: null` as signed out yet. */
  isPending: boolean;
  /** Rete lenta o assente: `user` è l'ultimo utente entrato su questo telefono, non ancora confermato dal server. */
  senzaRete?: boolean;
};

/**
 * Current user + loading state. Same behavior in live preview and when deployed:
 *   - Auth enabled -> the real signed-in user; `user` is `null` while
 *                            the session resolves (`isPending: true`) and when
 *                            signed out (`isPending: false`). Session comes from
 *                            Better Auth `useSession()` → `/api/auth/get-session`
 *                            (cookie when deployed; bearer in live preview).
 *   - Auth disabled (`VITE_AUTH_ENABLED=false`) -> `DEV_USER`, never pending.
 *
 * Protect a route by waiting out `isPending` before acting on `user` —
 * redirecting on `user: null` alone bounces signed-in visitors to sign-in on
 * every hard reload:
 *
 *   import { RedirectToSignIn } from "@/lib/auth/gates";
 *   const { user, isPending } = useCurrentUserState();
 *   if (isPending) return null;              // still resolving — don't redirect yet
 *   if (!user) return <RedirectToSignIn />;  // definitely signed out
 *
 * `authEnabled` is a module-level constant fixed at load, so the guarded hook
 * call keeps a stable hook order across every render of a given component.
 */
export function useCurrentUserState(): CurrentUserState {
  if (!authEnabled) return { user: DEV_USER, isPending: false };
  // eslint-disable-next-line react-hooks/rules-of-hooks -- authEnabled is constant for the app's lifetime
  const { data, isPending, error } = authClient.useSession();
  const [released, setReleased] = useState(false);
  useEffect(() => {
    if (!isPending) {
      setReleased(false);
      return;
    }
    const timer = window.setTimeout(() => {
      void authClient.getSession();
      setReleased(true);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [isPending]);
  const user = data?.user;
  const trovato: AppUser | null = user
    ? {
        id: user.id,
        displayName: user.name ?? null,
        primaryEmail: user.email ?? null,
        profileImageUrl: user.image ?? null,
        isDevFallback: false,
      }
    : null;
  // Il server ha risposto: c'è l'utente (lo ricordo) oppure davvero nessuna sessione (lo dimentico).
  // eslint-disable-next-line react-hooks/rules-of-hooks -- authEnabled è fisso per tutta la vita dell app, come sopra
  useEffect(() => {
    if (trovato) ricordaUtenteNoto(trovato);
    else if (!isPending && !error) dimenticaUtenteNoto();
  }, [trovato?.id, trovato?.displayName, trovato?.primaryEmail, trovato?.profileImageUrl, isPending, error]);
  if (trovato) return { user: trovato, isPending: false };
  // Rete lenta (risposta che non arriva dopo 4 s) o assente (errore): si entra con l'ultimo utente di questo telefono.
  if ((isPending && released) || (!isPending && error)) {
    const noto = leggiUtenteNoto();
    if (noto) return { user: noto, isPending: false, senzaRete: true };
  }
  return { user: null, isPending: isPending && !released };
}

/**
 * Convenience view of `useCurrentUserState().user` for display (e.g.
 * `user?.displayName ?? "Guest"`). NOTE: `null` means *loading OR signed out* —
 * for redirects/guards use `useCurrentUserState()` and check `isPending`.
 */
export function useCurrentUser(): AppUser | null {
  return useCurrentUserState().user;
}
