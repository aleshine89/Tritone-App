import { useEffect, useMemo, useState } from "react";
import { Errore } from "@/components/errore";
import { IndietroHome } from "@/components/indietro";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ChevronDown, Plus, Printer, Search } from "lucide-react";
import { AppFrame, useFondale } from "@/components/app-frame";
import { FondaleVuoto, Sagome } from "@/components/bello";
import { registroAttrezzatura, type InterventoAttrezzatura } from "@/lib/fondale.functions";
import { AttrezzaturaInBlocco } from "@/components/attrezzatura-in-blocco";
import { formatDay, scadenzaStato } from "@/lib/format";
import { scriviPdfBlocchi } from "@/lib/foglio-pdf";
import { useLogoPdf } from "@/lib/logo-pdf";
import { messaggioErrore, useT } from "@/lib/i18n";

export const Route = createFileRoute("/attrezzatura")({ component: Page });

function Page() {
  return (
    <AppFrame>
      <Registro />
    </AppFrame>
  );
}

// il pezzo scelto qui arriva già scritto nel modulo nuovo (scheda-editor lo legge una volta)
const PEZZO_NUOVO = "tritone-pezzo-attrezzatura";

type Stato = "scaduta" | "in-scadenza" | "revisione" | "ok" | "mancante" | "fuori";
type Pezzo = { chiave: string; ultimo: InterventoAttrezzatura; storia: InterventoAttrezzatura[]; stato: Stato };
type Filtro = "tutti" | "sistemare" | "regola" | "fuori";

const ORDINE: Stato[] = ["scaduta", "revisione", "in-scadenza", "mancante", "ok", "fuori"];
const LUCE: Record<Stato, string> = {
  scaduta: "bg-danger",
  "in-scadenza": "bg-warning-fill",
  revisione: "bg-warning-fill",
  ok: "bg-emerald-400",
  mancante: "bg-mist",
  fuori: "bg-mist/50",
};
const SCRITTA: Record<Stato, string> = {
  scaduta: "Scaduto",
  "in-scadenza": "Scade entro 30 giorni",
  revisione: "Da revisionare",
  ok: "In regola",
  mancante: "Senza scadenza",
  fuori: "Fuori servizio",
};

function proprietaLeggibile(value: string): string {
  return value === "ASD" ? "Del centro" : value;
}

function chiaveDi(item: InterventoAttrezzatura): string {
  const matricola = item.matricola.toUpperCase().replace(/[\s.\-/]+/g, "");
  return `${item.categoria.trim().toLowerCase()}|${matricola || `#${item.id}`}`;
}

function piuRecente(a: InterventoAttrezzatura, b: InterventoAttrezzatura): number {
  return (b.dataIntervento || b.createdAt).localeCompare(a.dataIntervento || a.createdAt) || b.createdAt.localeCompare(a.createdAt);
}

function statoDi(ultimo: InterventoAttrezzatura, oggi: string): Stato {
  if (ultimo.esito === "Fuori servizio" || ultimo.tipo === "Fuori servizio") return "fuori";
  const scadenza = scadenzaStato(ultimo.scadenza, oggi);
  if (scadenza === "scaduta") return "scaduta";
  if (ultimo.esito === "Da revisionare") return "revisione";
  return scadenza;
}

function nomePezzo(item: InterventoAttrezzatura): string {
  return [item.categoria, [item.marca, item.modello].filter(Boolean).join(" ")].filter(Boolean).join(" · ") || "Attrezzatura";
}

function Registro() {
  const t = useT();
  const frame = useFondale();
  const navigate = useNavigate();
  const logoPdf = useLogoPdf(frame.club?.hasLogo ? frame.club.id : null);
  const staff = frame.desk;
  const [dati, setDati] = useState<{ club: string; interventi: InterventoAttrezzatura[] } | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("tutti");
  const [cerca, setCerca] = useState("");
  const [blocco, setBlocco] = useState<"serie" | "foglio" | null>(null);
  const [fatti, setFatti] = useState<string | null>(null);
  const [giro, setGiro] = useState(0);

  useEffect(() => {
    if (!staff) return;
    let live = true;
    registroAttrezzatura()
      .then((risposta) => {
        if (live) setDati(risposta);
      })
      .catch((reason: unknown) => {
        if (!live) return;
        setDati({ club: "", interventi: [] });
        setErrore(messaggioErrore(reason, "Non riesco a leggere il registro."));
      });
    return () => {
      live = false;
    };
  }, [staff, giro]);

  const pezzi = useMemo<Pezzo[]>(() => {
    const gruppi = new Map<string, InterventoAttrezzatura[]>();
    for (const item of dati?.interventi ?? []) {
      const chiave = chiaveDi(item);
      gruppi.set(chiave, [...(gruppi.get(chiave) ?? []), item]);
    }
    const out = [...gruppi.entries()].map(([chiave, lista]) => {
      const storia = [...lista].sort(piuRecente);
      return { chiave, ultimo: storia[0], storia, stato: statoDi(storia[0], frame.oggi) };
    });
    out.sort(
      (a, b) =>
        ORDINE.indexOf(a.stato) - ORDINE.indexOf(b.stato) ||
        (a.ultimo.scadenza || "9999").localeCompare(b.ultimo.scadenza || "9999") ||
        nomePezzo(a.ultimo).localeCompare(nomePezzo(b.ultimo)),
    );
    return out;
  }, [dati, frame.oggi]);

  if (!staff) {
    return (
      <div className="mx-auto max-w-3xl">
        <IndietroHome />
        <h1 className="mt-2 text-3xl leading-none">{t("Registro attrezzatura")}</h1>
        <p className="mt-3 text-sm text-mist">{t("Il registro di collaudo e manutenzione è riservato a istruttori e guide.")}</p>
      </div>
    );
  }

  const scaduti = pezzi.filter((p) => p.stato === "scaduta").length;
  const daSistemare = pezzi.filter((p) => p.stato === "scaduta" || p.stato === "revisione" || p.stato === "in-scadenza").length;
  const fuori = pezzi.filter((p) => p.stato === "fuori").length;
  const testo = cerca.trim().toLowerCase();
  const visibili = pezzi.filter((p) => {
    if (filtro === "sistemare" && !["scaduta", "revisione", "in-scadenza"].includes(p.stato)) return false;
    if (filtro === "regola" && !["ok", "mancante"].includes(p.stato)) return false;
    if (filtro === "fuori" && p.stato !== "fuori") return false;
    if (!testo) return true;
    const u = p.ultimo;
    return [u.categoria, u.marca, u.modello, u.matricola, proprietaLeggibile(u.proprieta)].join(" ").toLowerCase().includes(testo);
  });

  function nuovoSuPezzo(pezzo?: InterventoAttrezzatura) {
    try {
      if (pezzo) {
        sessionStorage.setItem(
          PEZZO_NUOVO,
          JSON.stringify({ categoria: pezzo.categoria, marca: pezzo.marca, modello: pezzo.modello, matricola: pezzo.matricola, proprieta: pezzo.proprieta, data_acquisto: pezzo.dataAcquisto }),
        );
      } else sessionStorage.removeItem(PEZZO_NUOVO);
    } catch {
      /* si compila a mano */
    }
    void navigate({ to: "/nuova/$formKey", params: { formKey: "registro-attrezzatura" } });
  }

  function scaricaPdf() {
    const riga = (item: InterventoAttrezzatura) =>
      [
        item.dataIntervento ? formatDay(item.dataIntervento) : "",
        item.tipo ? t(item.tipo) : "",
        item.officina,
        item.esito ? t("esito: {esito}", { esito: t(item.esito) }) : "",
        item.scadenza ? t("prossima scadenza {data}", { data: formatDay(item.scadenza) }) : "",
        item.registratoDa ? t("registrato da {nome}", { nome: item.registratoDa }) : "",
      ]
        .filter(Boolean)
        .join(" · ");
    const bytes = scriviPdfBlocchi({
      titolo: t("Registro di collaudo e manutenzione dell'attrezzatura"),
      nota: [dati?.club ?? "", t("art. 11 L. 70/2026"), t("stampato il {data}", { data: formatDay(frame.oggi) }), pezzi.length === 1 ? t("1 pezzo") : t("{n} pezzi", { n: pezzi.length })].filter(Boolean).join(" · "),
      vuoto: t("Il registro è vuoto"),
      logo: logoPdf,
      blocchi: pezzi.map((pezzo) => {
        const u = pezzo.ultimo;
        return [
          [nomePezzo(u), u.matricola ? t("matricola {n}", { n: u.matricola }) : "", t(proprietaLeggibile(u.proprieta)), t(SCRITTA[pezzo.stato])].filter(Boolean).join(" · "),
          ...(u.dataAcquisto ? [t("In servizio dal {data}", { data: formatDay(u.dataAcquisto) })] : []),
          ...pezzo.storia.map((item) => "- " + riga(item)),
        ];
      }),
    });
    const binario = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(binario).set(bytes);
    const url = URL.createObjectURL(new Blob([binario], { type: "application/pdf" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "registro-attrezzatura-" + frame.oggi + ".pdf";
    link.click();
    URL.revokeObjectURL(url);
  }

  const chip = (valore: Filtro, etichetta: string, n?: number) => (
    <button
      type="button"
      onClick={() => setFiltro(valore)}
      className={`min-h-11 rounded-full border px-3 text-sm ${filtro === valore ? "border-lagoon bg-lagoon/15 text-ink" : "border-line text-mist"}`}
    >
      {t(etichetta)}
      {n ? <span className="ml-1.5 tabular-nums">{n}</span> : null}
    </button>
  );

  return (
    <div className="mx-auto max-w-3xl">
      <div>
        <IndietroHome />
        <h1 className="mt-2 text-3xl leading-none">{t("Registro attrezzatura")}</h1>
        <p className="mt-2 text-sm text-mist">{t("Collaudo e manutenzione (art. 11 L. 70/2026). Un modulo per ogni intervento, qui tutti insieme pezzo per pezzo.")}</p>

        {dati ? (
          <div className="mt-5 grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-line bg-deep p-3">
              <p className="text-2xl tabular-nums">{pezzi.length}</p>
              <p className="text-xs text-mist">{t(pezzi.length === 1 ? "pezzo" : "pezzi")}</p>
            </div>
            <div className={`rounded-2xl border p-3 ${scaduti ? "border-danger/60 bg-danger/10" : "border-line bg-deep"}`}>
              <p className={`text-2xl tabular-nums ${scaduti ? "text-danger" : ""}`}>{scaduti}</p>
              <p className="text-xs text-mist">{t("scaduti")}</p>
            </div>
            <div className="rounded-2xl border border-line bg-deep p-3">
              <p className="text-2xl tabular-nums">{fuori}</p>
              <p className="text-xs text-mist">{t("fuori servizio")}</p>
            </div>
          </div>
        ) : null}

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button type="button" onClick={() => nuovoSuPezzo()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-lagoon px-4 text-sm font-medium text-ink">
            <Plus className="size-4" aria-hidden />
            {t("Nuovo intervento")}
          </button>
          <button
            type="button"
            disabled={!pezzi.length}
            onClick={scaricaPdf}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line px-4 text-sm disabled:opacity-50"
          >
            <Printer className="size-4" aria-hidden />
            {t("Registro in PDF")}
          </button>
          <button type="button" onClick={() => setBlocco("serie")} className="inline-flex min-h-11 items-center justify-center rounded-full border border-lagoon px-4 text-sm text-lagoon">
            {t("Tanti pezzi uguali")}
          </button>
          <button type="button" onClick={() => setBlocco("foglio")} className="inline-flex min-h-11 items-center justify-center rounded-full border border-lagoon px-4 text-sm text-lagoon">
            {t("Carica da Excel")}
          </button>
        </div>
        {blocco ? (
          <AttrezzaturaInBlocco
            key={blocco}
            modo={blocco}
            onChiudi={() => setBlocco(null)}
            onFatto={async (n) => {
              setBlocco(null);
              setFatti(n === 1 ? t("1 pezzo registrato.") : t("{n} pezzi registrati.", { n }));
              setGiro((g) => g + 1);
            }}
          />
        ) : null}
        {fatti ? <p className="mt-3 text-sm text-lagoon">{fatti}</p> : null}

        {errore ? <Errore className="mt-4 text-sm">{t(errore)}</Errore> : null}
        {dati === null ? <Sagome righe={4} className="mt-6" /> : null}
        {dati && !pezzi.length && !errore ? (
          <FondaleVuoto titolo={t("Il registro è vuoto")} className="mt-6">
            <p className="text-sm text-mist">{t("Registra il primo intervento: ogni pezzo compare qui con la sua storia.")}</p>
          </FondaleVuoto>
        ) : null}

        {pezzi.length ? (
          <>
            <div className="mt-6 flex flex-wrap gap-2">
              {chip("tutti", "Tutti")}
              {chip("sistemare", "Da sistemare", daSistemare)}
              {chip("regola", "In regola")}
              {fuori ? chip("fuori", "Fuori servizio", fuori) : null}
            </div>
            <label className="mt-3 flex min-h-11 items-center gap-2 rounded-full border border-line bg-deep px-4 focus-within:border-lagoon">
              <Search className="size-4 text-mist" aria-hidden />
              <input value={cerca} onChange={(e) => setCerca(e.target.value)} aria-label={t("Cerca per matricola, marca o tipo")} placeholder={t("Cerca per matricola, marca o tipo")} className="w-full bg-transparent text-sm outline-none" />
            </label>
            <ul className="mt-4 grid gap-2.5">
              {visibili.map((pezzo) => (
                <li key={pezzo.chiave}>
                  <SchedaPezzo pezzo={pezzo} onNuovo={() => nuovoSuPezzo(pezzo.ultimo)} />
                </li>
              ))}
            </ul>
            {!visibili.length ? <p className="mt-4 text-sm text-mist">{t("Nessun pezzo con questo filtro.")}</p> : null}
          </>
        ) : null}
      </div>

    </div>
  );
}

function SchedaPezzo({ pezzo, onNuovo }: { pezzo: Pezzo; onNuovo: () => void }) {
  const t = useT();
  const u = pezzo.ultimo;
  const colore = pezzo.stato === "scaduta" ? "text-danger" : pezzo.stato === "in-scadenza" || pezzo.stato === "revisione" ? "text-warning" : "text-mist";
  return (
    <details className={`group rounded-2xl border bg-deep ${pezzo.stato === "scaduta" ? "border-danger/60" : "border-line"}`}>
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-3">
        <span className={`size-2.5 shrink-0 rounded-full ${LUCE[pezzo.stato]}`} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm font-medium ${pezzo.stato === "fuori" ? "text-mist line-through" : ""}`}>{nomePezzo(u)}</span>
          <span className="block truncate text-xs text-mist">
            {[u.matricola ? t("Matricola {n}", { n: u.matricola }) : "", t(proprietaLeggibile(u.proprieta))].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block text-xs ${colore}`}>{t(SCRITTA[pezzo.stato])}</span>
          {u.scadenza && pezzo.stato !== "fuori" ? <span className="block text-sm tabular-nums">{formatDay(u.scadenza)}</span> : null}
        </span>
        <ChevronDown className="size-4 shrink-0 text-mist transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="border-t border-line px-4 pb-4 pt-3">
        <p className="text-xs uppercase tracking-widest text-mist">{pezzo.storia.length === 1 ? t("1 intervento") : t("{n} interventi", { n: pezzo.storia.length })}</p>
        <ul className="mt-2 divide-y divide-line/70">
          {pezzo.storia.map((item) => (
            <li key={item.id}>
              <Link to="/scheda/$id" params={{ id: String(item.id) }} className="flex min-h-12 items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block text-sm">
                    {item.dataIntervento ? formatDay(item.dataIntervento) : "—"} · {t(item.tipo || "Intervento")}
                  </span>
                  <span className="block truncate text-xs text-mist">
                    {[item.officina, item.registratoDa ? t("registrato da {nome}", { nome: item.registratoDa }) : ""].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className={`shrink-0 text-xs ${item.esito === "Idoneo" ? "text-lagoon" : item.esito ? "text-warning" : "text-mist"}`}>{item.esito ? t(item.esito) : "—"}</span>
              </Link>
            </li>
          ))}
        </ul>
        {u.dataAcquisto ? <p className="mt-2 text-xs text-mist">{t("In servizio dal {data}", { data: formatDay(u.dataAcquisto) })}</p> : null}
        <button type="button" onClick={onNuovo} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-lagoon text-sm text-lagoon">
          <Plus className="size-4" aria-hidden />
          {t("Nuovo intervento su questo pezzo")}
        </button>
      </div>
    </details>
  );
}
