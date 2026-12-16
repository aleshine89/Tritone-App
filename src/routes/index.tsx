import { useEffect, useRef, useState } from "react";
import { CalendarClock, ClipboardList, FileText, Fish, Gauge, ImagePlus, ListChecks, MapPinned, Phone, Plus, Search, Waves } from "lucide-react";
import { Link, Navigate, createFileRoute } from "@tanstack/react-router";
import { AppFrame, useFondale } from "@/components/app-frame";
import { BancoScuola } from "@/components/banco-scuola";
import { Gestione } from "@/components/gestione";
import { DocumentiHome } from "@/components/documenti-home";
import { IMieiDiving } from "@/components/area-soci";
import { InstallApp } from "@/components/pwa";
import { InvitoAnno } from "@/components/anno-sottacqua";
import { getFotoProfilo, listLogbook, listSubmissions, setFotoProfilo, type SubmissionListItem } from "@/lib/fondale.functions";
import { isStaff } from "@/lib/forms";
import { giornoIniziato, giornoLocale, type GiornoIniziato } from "@/lib/moduli-oggi";
import { prepareFotoProfilo } from "@/lib/prepare-file";
import { useT, messaggioErrore } from "@/lib/i18n";
import { wizardGiaVisto } from "@/components/wizard-sub";
import { SegnoPro } from "@/components/segno-pro";
import { ConvalideInAttesa } from "@/components/convalida-log";
import { viaggiDaCompilare, type ViaggioDaCompilare } from "@/lib/viaggi.functions";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <AppFrame>
      <HomeBody />
    </AppFrame>
  );
}

function HomeBody() {
  const t = useT();
  const frame = useFondale();
  const profile = frame.profile;
  const [rows, setRows] = useState<SubmissionListItem[] | null>(null);
  const [anno, setAnno] = useState<{ immersioni: number; minuti: number; media: number; massima: number } | null>(null);
  const [apriWizard, setApriWizard] = useState(false);

  const cliente = Boolean(frame.comeCliente && (frame.owner || frame.platform || isStaff(profile?.role)));
  const soloSub = Boolean(profile && profile.role === "subacqueo" && !frame.owner && !frame.platform);

  useEffect(() => {
    if (soloSub && frame.wizardOk === false && !wizardGiaVisto()) setApriWizard(true);
  }, [soloSub, frame.wizardOk]);

  useEffect(() => {
    if (!profile || ((frame.platform || isStaff(profile.role)) && !cliente)) return;
    let live = true;
    listSubmissions({ data: { sort: "created", personali: true } })
      .then((items) => {
        if (live) setRows(items);
      })
      .catch(() => {
        if (live) setRows([]);
      });
    listLogbook()
      .then((entries) => {
        if (!live) return;
        const minuti = entries.reduce((sum, row) => sum + (Number(row.minuti) || 0), 0);
        const conProfondita = entries.filter((row) => Number(row.profondita) > 0);
        const media = conProfondita.length
          ? Math.round(conProfondita.reduce((sum, row) => sum + Number(row.profondita), 0) / conProfondita.length)
          : 0;
        const massima = entries.reduce((max, row) => Math.max(max, Number(row.profondita) || 0), 0);
        setAnno({ immersioni: entries.length, minuti, media, massima });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [profile?.userId, profile?.role, frame.platform, cliente, frame.oggi]);

  if (!profile) return null;
  if (!cliente && frame.platform && (frame.vista !== "club" || !frame.club.id)) return <Gestione />;
  if (!cliente && frame.desk) return <BancoScuola />;
  if (apriWizard) return <Navigate to="/inizia" />;
  const iniziato = rows ? giornoIniziato(rows, giornoLocale(new Date().toISOString())) : null;

  return (
    <div className="mx-auto max-w-3xl">
      <ConvalideInAttesa />
      {frame.abbonamento.ruolo === "sub" && !frame.abbonamento.proAperto ? (
        <Link to="/piano" search={{ esito: undefined, session_id: undefined, tipo: undefined }} className="mt-3 block rounded-2xl border border-brass bg-brass/15 px-4 py-3 text-sm font-medium text-brass">
          {t("Passa a Pro — 14,90 €/anno")}
        </Link>
      ) : null}
      {soloSub && frame.wizardOk === false ? (
        <Link to="/inizia" className="mt-4 block rounded-2xl border border-brass px-4 py-3 text-sm font-medium">
          {t("Completa i tuoi documenti")}
        </Link>
      ) : null}
      <BannerViaggi />

      <div className="mt-4 rounded-card border border-line bg-deep p-3">
        <div className="flex items-stretch gap-4">
          <FotoProfilo />
          <Link to="/logbook" search={{ nuova: anno && anno.immersioni === 0 ? 1 : undefined, condivisione: undefined }} className="flex min-w-0 flex-1 flex-col justify-center py-1">
            <span className="text-sm text-mist">{t("Ore in acqua")}</span>
            <span className="mt-1 font-display leading-none">
              <span className="text-5xl">{anno ? oreNumero(anno.minuti) : "—"}</span>
              {anno ? <span className="ml-1 text-2xl">h</span> : null}
            </span>
            <span className="my-3 block border-t border-line/80" />
            <span className="text-sm text-mist">{t("Media")}</span>
            <span className="mt-1 font-display text-4xl leading-none">{anno?.media ? `${anno.media} m` : "—"}</span>
          </Link>
        </div>
        <Link to="/logbook" search={{ nuova: undefined, condivisione: undefined }} className="mt-3 block px-1 pb-1">
          <span className="flex items-baseline justify-between gap-3 text-sm">
            <span>{t("{n} di {totale} immersioni", { n: anno?.immersioni ?? 0, totale: 20 })}</span>
            {anno?.massima ? <span className="text-brass">{t("massima {m} m", { m: anno.massima })}</span> : null}
          </span>
          <span className="mt-2 block h-2 overflow-hidden rounded-full bg-line/40">
            <span className="block h-full rounded-full bg-gradient-to-r from-tide to-lagoon" style={{ width: `${anno ? Math.min(100, Math.max(2, Math.round((anno.immersioni / 20) * 100))) : 0}%` }} />
          </span>
          <span className="mt-1.5 block text-[11px] text-mist">{t("Traguardo consigliato: 20 immersioni l'anno. Non è un obbligo.")}</span>
        </Link>
      </div>

      <InvitoAnno nome={profile ? `${profile.nome} ${profile.cognome}`.trim() : ""} />

      {iniziato ? <DaFareOggi giorno={iniziato} /> : null}

      <Link to="/logbook" search={{ nuova: 1, condivisione: undefined }} className="mt-4 flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-lagoon text-base font-semibold text-ink shadow-[0_0_22px_rgba(94,234,212,0.25)] transition-transform duration-100 ease-out active:scale-[0.97]">
        <Plus className="size-5" strokeWidth={2.4} />
        {t("Nuova immersione")}
      </Link>

      <IMieiDiving />

      <div className="mt-6 grid grid-cols-2 gap-3">
        {(
          [
            { nome: "Condizioni", riga: "Mare di oggi", icona: Waves, to: "/condizioni" as const },
            { nome: "Punti", riga: "Dove immergersi", icona: MapPinned, to: "/punti" as const },
            { nome: "Pianifica", riga: "Piano d'immersione", icona: CalendarClock, to: "/personale" as const, voce: "pianifica" as const },
            { nome: "Specie", riga: "Riconosci e cerca", icona: Fish, to: "/personale" as const, voce: "specie" as const },
            { nome: "Tools", riga: "Tabelle e file tuoi", icona: Gauge, to: "/personale" as const, voce: "tools" as const },
            { nome: "MOD & CNS", riga: "Calcolatori", icona: FileText, to: "/personale" as const, voce: "mod" as const },
            { nome: "Checklist", riga: "Prima di entrare", icona: ListChecks, to: "/personale" as const, voce: "checklist" as const },
            { nome: "Cerca Diving", riga: "Trova un centro", icona: Search, to: "/cerca-diving" as const },
            { nome: "Ritocca una foto", riga: "Colori, sospensione, rumore", icona: ImagePlus, to: "/ritocca" as const },
            { nome: "Emergenze", riga: "Numeri utili", icona: Phone, to: "/personale" as const, voce: "emergenze" as const },
          ]
        ).map((voce) => (
          voce.to !== "/personale" ? (
            <Link key={voce.nome} to={voce.to} className="flex items-center gap-3 rounded-2xl border border-line bg-deep px-3 py-3 transition-transform duration-100 ease-out active:scale-[0.97] active:shadow-[0_0_16px_rgba(94,234,212,0.28),inset_0_0_0_2px_#1f8f84]">
              <voce.icona className="size-7 shrink-0 text-lagoon" strokeWidth={1.5} />
              <span className="min-w-0">
                <span className="block text-sm font-medium leading-tight">{t(voce.nome)}</span>
                <span className="mt-0.5 block text-xs text-mist">{t(voce.riga)}</span>
              </span>
            </Link>
          ) : (
          <Link key={voce.nome} to="/personale" search={{ voce: voce.voce }} className={`flex items-center gap-3 rounded-2xl bg-deep px-3 py-3 transition-transform duration-100 ease-out active:scale-[0.97] active:shadow-[0_0_16px_rgba(94,234,212,0.28),inset_0_0_0_2px_#1f8f84] ${voce.voce === "emergenze" ? "border-2 border-brass" : "border border-line"}`}>
            <voce.icona className="size-7 shrink-0 text-lagoon" strokeWidth={1.5} />
            <span className="min-w-0">
              <span className="block text-sm font-medium leading-tight">
                {t(voce.nome)}
                {voce.voce === "specie" ? <SegnoPro /> : null}
              </span>
              <span className="mt-0.5 block text-xs text-mist">{t(voce.riga)}</span>
            </span>
          </Link>
          )
        ))}
      </div>

      <DocumentiHome />

      <p className="mt-8 text-center text-[11px] leading-snug text-mist">{t("Modelli operativi allineati alla Legge 7 maggio 2026, n. 70 e alle prassi documentali di settore. Non sostituiscono certificati o polizze. I registri vanno conservati secondo normativa.")}</p>
      <InstallApp />
    </div>
  );
}

function BannerViaggi() {
  const t = useT();
  const [viaggi, setViaggi] = useState<ViaggioDaCompilare[]>([]);

  useEffect(() => {
    let live = true;
    viaggiDaCompilare()
      .then((rows) => {
        if (live) setViaggi(rows);
      })
      .catch(() => {
        if (live) setViaggi([]);
      });
    return () => {
      live = false;
    };
  }, []);

  if (!viaggi.length) return null;
  return (
    <div className="mt-4 grid gap-2">
      {viaggi.map((item) => (
        <Link
          key={item.id}
          to="/attivita-soci"
          search={{ id: undefined, club: undefined, socio: false, viaggio: item.id, invio: true }}
          className="block rounded-2xl border border-brass bg-brass/15 px-4 py-3"
        >
          <span className="block text-sm font-medium text-brass">{t("Invia moduli viaggio")}</span>
          <span className="mt-1 block text-sm">{item.titolo}</span>
          {item.clubNome ? <span className="mt-1 block text-xs text-mist">{item.clubNome}</span> : null}
        </Link>
      ))}
    </div>
  );
}

function oreNumero(minuti: number): string {
  const ore = Math.round(minuti / 6) / 10;
  return Number.isInteger(ore) ? String(ore) : ore.toFixed(1).replace(".", ",");
}

function FotoProfilo() {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getFotoProfilo()
      .then((foto) => {
        if (live) setSrc(foto);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setErrore(null);
    try {
      const foto = await prepareFotoProfilo(file);
      await setFotoProfilo({ data: { foto } });
      setSrc(foto);
    } catch (reason) {
      setErrore(messaggioErrore(reason, "Foto non salvata."));
    }
  }

  return (
    <button type="button" onClick={() => input.current?.click()} className="relative aspect-square w-1/2 shrink-0 overflow-hidden rounded-2xl bg-surface text-left">
      {src ? <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <span className="p-3 text-sm text-mist">{t("La tua foto")}</span>}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          void onFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {errore ? <span className="absolute inset-x-0 bottom-0 bg-ink/80 p-2 text-xs text-danger">{errore}</span> : null}
    </button>
  );
}

/** Compare solo se oggi hai cominciato i moduli per un diving e non li hai mandati tutti. */
function DaFareOggi({ giorno }: { giorno: GiornoIniziato }) {
  const t = useT();
  return (
    <Link
      to="/moduli"
      onClick={() => {
        try {
          // Moduli si apre già su questo diving
          sessionStorage.setItem("tritone-diving-scelto", String(giorno.clubId));
        } catch {
          /* si sceglie a mano */
        }
      }}
      className="mt-4 flex items-center gap-3 rounded-2xl border border-brass/60 bg-brass/10 px-4 py-3 transition-transform duration-100 ease-out active:scale-[0.97]"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brass/20 text-brass">
        <ClipboardList className="size-5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs uppercase tracking-widest text-brass">{t("Da fare adesso")}</span>
        <span className="mt-0.5 block text-sm font-medium leading-snug">{t("Moduli di oggi per {nome}: {n} di {totale}", { nome: giorno.clubNome, n: giorno.inviati, totale: giorno.totale })}</span>
      </span>
      <span className="shrink-0 rounded-full bg-brass px-4 py-2 text-sm font-semibold text-ink">{t("Completa")}</span>
    </Link>
  );
}
