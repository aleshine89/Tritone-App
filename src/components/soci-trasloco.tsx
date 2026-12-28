import { Errore } from "@/components/errore";
import { useEffect, useState } from "react";
import { leggiFoglio } from "@/lib/foglio";
import { linkSoci, numeroWhatsapp, personeDaFoglio, type Invitato } from "@/lib/soci-trasloco";
import { caricaSociInvitati, segnaSocioInvitato, sociInvitati, togliSocioInvitato, type SocioInvitato } from "@/lib/fondale.functions";
import { formatDay, oggiRoma } from "@/lib/format";
import { messaggioErrore, useT } from "@/lib/i18n";
import { chiedi } from "@/components/chiedi";

/**
 * Trasloco dalla carta (26/12/2026): il centro carica l'elenco dei soci da Excel e manda a ognuno l'invito
 * su WhatsApp o per mail. Ognuno si registra da solo; qui si vede chi è entrato e chi manca.
 */
export function TraslocoSoci() {
  const t = useT();
  const [dato, setDato] = useState<{ diving: string; clubId: number; persone: SocioInvitato[] } | null>(null);
  const [foglio, setFoglio] = useState<{ nome: string; persone: Invitato[]; scarti: { riga: number; motivo: string }[]; senzaTitoli: boolean } | null>(null);
  const [nota, setNota] = useState<string | null>(null);
  const [fatto, setFatto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [filtro, setFiltro] = useState<"mancano" | "tutti">("mancano");

  function carica() {
    return sociInvitati()
      .then(setDato)
      .catch((reason: unknown) => setNota(messaggioErrore(reason, "Non riesco a leggere l'elenco.")));
  }
  useEffect(() => {
    void carica();
  }, []);

  const link = dato ? linkSoci(dato.clubId) : "";
  const messaggio = (nome: string) =>
    nome.trim()
      ? t("Ciao {nome}, ti scrivo da {diving}: la scheda socio, i moduli e il certificato medico adesso li facciamo con Tritone, senza carta. Iscriviti da qui, bastano due minuti: {link}", { nome: nome.trim(), diving: dato?.diving ?? "", link })
      : t("Ciao, ti scrivo da {diving}: la scheda socio, i moduli e il certificato medico adesso li facciamo con Tritone, senza carta. Iscriviti da qui, bastano due minuti: {link}", { diving: dato?.diving ?? "", link });

  async function invita(p: SocioInvitato, via: "whatsapp" | "mail") {
    const testo = messaggio(p.nome || p.cognome);
    const url =
      via === "whatsapp"
        ? `https://wa.me/${numeroWhatsapp(p.telefono)}?text=${encodeURIComponent(testo)}`
        : `mailto:${p.email}?subject=${encodeURIComponent(t("Iscriviti a {diving} su Tritone", { diving: dato?.diving ?? "" }))}&body=${encodeURIComponent(testo)}`;
    window.open(url, "_blank", "noopener");
    try {
      await segnaSocioInvitato({ data: { id: p.id } });
      setDato((d) => (d ? { ...d, persone: d.persone.map((x) => (x.id === p.id ? { ...x, invitatoIl: oggiRoma() } : x)) } : d));
    } catch {
      /* l'invito è partito comunque */
    }
  }

  async function salva() {
    if (!foglio?.persone.length) return;
    setBusy(true);
    setNota(null);
    try {
      const esito = await caricaSociInvitati({ data: { persone: foglio.persone } });
      setFoglio(null);
      setFatto(
        esito.giaPresenti
          ? t("{n} soci caricati, {m} erano già nell'elenco.", { n: esito.caricati, m: esito.giaPresenti })
          : t("{n} soci caricati.", { n: esito.caricati }),
      );
      await carica();
    } catch (reason) {
      setNota(messaggioErrore(reason, "Soci non caricati."));
    } finally {
      setBusy(false);
    }
  }

  async function togli(id: number | "tutti") {
    if (!(await chiedi({ testo: id === "tutti" ? t("Togliere tutto l'elenco? I soci già iscritti restano.") : t("Togliere questa persona dall'elenco?"), si: t("Togli"), grave: true }))) return;
    try {
      await togliSocioInvitato({ data: id === "tutti" ? { tutti: true } : { id } });
      await carica();
    } catch (reason) {
      setNota(messaggioErrore(reason, "Non riesco a togliere."));
    }
  }

  const persone = dato?.persone ?? [];
  const entrati = persone.filter((p) => p.entrato).length;
  const visibili = filtro === "mancano" ? persone.filter((p) => !p.entrato) : persone;

  return (
    <section className="mt-4 rounded-card border border-lagoon/60 bg-deep p-4">
      <h2 className="text-xl">{t("Porta dentro i tuoi soci")}</h2>
      <p className="mt-1 text-sm text-mist">
        {t("Carica l'elenco dei soci da Excel e manda a ognuno l'invito su WhatsApp o per mail. Ognuno si iscrive da solo e ti manda la sua scheda socio: qui vedi chi è entrato e chi manca.")}
      </p>

      {persone.length ? (
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-abyss">
            <div className="h-full rounded-full bg-lagoon" style={{ width: `${Math.round((entrati / persone.length) * 100)}%` }} />
          </div>
          <p className="mt-2 text-sm">{t("Iscritti: {n} su {tot}", { n: entrati, tot: persone.length })}</p>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2.5">
        <label className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-lagoon px-4 text-sm font-medium text-ink">
          {t("Carica da Excel")}
          <input
            type="file"
            accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              setNota(null);
              void leggiFoglio(file)
                .then((righe) => {
                  const letto = personeDaFoglio(righe);
                  const c = letto.colonne;
                  setFoglio({ nome: file.name, persone: letto.persone, scarti: letto.scarti, senzaTitoli: (c.nome == null && c.cognome == null && c.completo == null) || (c.email == null && c.telefono == null) });
                })
                .catch((reason: unknown) => setNota(messaggioErrore(reason, "Non riesco a leggere il file.")));
            }}
          />
        </label>
        <button
          type="button"
          disabled={!dato}
          onClick={() => {
            void navigator.clipboard.writeText(messaggio(""));
            setNota(null);
            setFatto(t("Messaggio copiato: incollalo nel gruppo WhatsApp dei soci."));
          }}
          className="inline-flex min-h-11 items-center justify-center rounded-full border border-line px-4 text-sm disabled:opacity-50"
        >
          {t("Messaggio per il gruppo")}
        </button>
      </div>
      <p className="mt-2 text-xs text-mist">{t("Nel foglio: nome e cognome (anche in una colonna sola), cellulare o mail. Vanno bene .xlsx e .csv.")}</p>

      {foglio ? (
        <div className="mt-4 space-y-2 rounded-xl border border-line p-3 text-sm">
          <p>
            {t("{nome}: {ok} soci pronti", { nome: foglio.nome, ok: foglio.persone.length })}
            {foglio.scarti.length ? ` · ${foglio.scarti.length === 1 ? t("1 riga da sistemare") : t("{n} righe da sistemare", { n: foglio.scarti.length })}` : ""}
          </p>
          {foglio.senzaTitoli ? <Errore>{t("Nella prima riga servono i titoli: nome (o cognome) e cellulare o mail. Scrivili e ricarica il file.")}</Errore> : null}
          {foglio.scarti.length ? (
            <ul className="space-y-1 text-mist">
              {foglio.scarti.slice(0, 6).map((s) => (
                <li key={s.riga}>{t("Riga {riga}: {motivo}", { riga: s.riga, motivo: t(s.motivo) })}</li>
              ))}
              {foglio.scarti.length > 6 ? <li>{t("…e altre {n}", { n: foglio.scarti.length - 6 })}</li> : null}
            </ul>
          ) : null}
          {foglio.persone.slice(0, 3).map((p, i) => (
            <p key={i} className="rounded-xl border border-line px-3 py-2">
              {[p.cognome, p.nome].filter(Boolean).join(" ")} · {[p.telefono, p.email].filter(Boolean).join(" · ")}
            </p>
          ))}
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" className="min-h-11 rounded-full border border-line px-4" onClick={() => setFoglio(null)}>
              {t("Annulla")}
            </button>
            <button type="button" disabled={busy || !foglio.persone.length} onClick={() => void salva()} className="min-h-11 rounded-full bg-lagoon px-4 font-medium text-ink disabled:opacity-50">
              {busy ? t("Carico…") : foglio.persone.length === 1 ? t("Carica 1 socio") : t("Carica {n} soci", { n: foglio.persone.length })}
            </button>
          </div>
        </div>
      ) : null}

      {nota ? <p className="mt-3 text-sm text-warning">{nota}</p> : null}
      {fatto ? <p className="mt-3 text-sm text-lagoon">{fatto}</p> : null}

      {persone.length ? (
        <>
          <div className="mt-5 flex gap-2">
            {(["mancano", "tutti"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFiltro(f)}
                className={`min-h-11 rounded-full px-4 text-sm ${filtro === f ? "bg-lagoon/15 text-lagoon" : "border border-line"}`}
              >
                {f === "mancano" ? t("Da iscrivere ({n})", { n: persone.length - entrati }) : t("Tutti ({n})", { n: persone.length })}
              </button>
            ))}
          </div>
          <ul className="mt-3 grid gap-2">
            {visibili.map((p) => (
              <li key={p.id} className="rounded-2xl border border-line px-3 py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{[p.cognome, p.nome].filter(Boolean).join(" ")}</p>
                    <p className="text-xs text-mist">
                      {p.entrato
                        ? t("Iscritto: la scheda socio è arrivata")
                        : p.invitatoIl
                          ? t("Invitato il {data}", { data: formatDay(p.invitatoIl) })
                          : t("Da invitare")}
                    </p>
                  </div>
                  {p.entrato ? <span className="shrink-0 rounded-full bg-lagoon/15 px-2 py-1 text-xs font-medium text-lagoon">✓</span> : null}
                </div>
                {!p.entrato ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {numeroWhatsapp(p.telefono) ? (
                      <button type="button" onClick={() => void invita(p, "whatsapp")} className="min-h-11 rounded-full bg-lagoon px-4 text-sm font-medium text-ink">
                        {p.invitatoIl ? t("Riscrivi su WhatsApp") : t("Invita su WhatsApp")}
                      </button>
                    ) : null}
                    {p.email ? (
                      <button type="button" onClick={() => void invita(p, "mail")} className="min-h-11 rounded-full border border-lagoon px-4 text-sm text-lagoon">
                        {t("Invita per mail")}
                      </button>
                    ) : null}
                    <button type="button" onClick={() => void togli(p.id)} className="min-h-11 px-2 text-sm text-mist underline">
                      {t("Togli")}
                    </button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
          {filtro === "mancano" && !visibili.length ? <p className="mt-3 text-sm text-lagoon">{t("Si sono iscritti tutti.")}</p> : null}
          <button type="button" onClick={() => void togli("tutti")} className="mt-4 min-h-11 text-sm text-mist underline">
            {t("Togli tutto l'elenco")}
          </button>
        </>
      ) : null}
    </section>
  );
}
