// @ts-nocheck
// Disegno del fondale di un punto d'immersione (stesso disegno delle pagine di controllo e dell'anteprima approvata il 13/12/2026).
// Indicativo, non in scala. p = { forma, min, max, assetto, grotta, gorgonie, posidonia, entrata, note, quote, cose }
// Restituisce il contenuto di un <svg viewBox="0 0 340 150">.
// disegno del fondale v2: ogni elemento alla sua quota vera (dalle fonti, campo «quote»)
// p = { forma, min, max, grotta, gorgonie, posidonia, entrata, assetto, quote: { grotte:[m], gorgonie:[da,a], posidonia:[da,a], statua:m, ancore:[m], anfore:[da,a], gradini:[m], pianoro:m, archi:[m], prua:m, poppa:m } }
function profilo3(p) {
  const tipo = p.forma, note = p.note || "";
  // valori: numero o [da, a] → posizione media ed etichetta
  const M = (v) => Array.isArray(v) ? (v[0] + v[1]) / 2 : v;
  const L = (v) => Array.isArray(v) ? (v[0] === v[1] ? v[0] : v[0] + "–" + v[1]) : v;
  const q0 = p.quote || {}, q = { ...q0 };
  const qMax = Math.max(0, ...Object.entries(p.quote || {}).flatMap(([k, v]) => [].concat(v).flat().filter((n) => typeof n === "number"))), max = p.max ?? Math.max(p.min != null ? p.min + 10 : 15, qMax + 6), min = p.min ?? Math.round(max * 0.4), mt = p.min ?? "?", Mt = p.max ?? "?";
  // «Cosa c'è» scelto dal diving (campo cose): se manca la quota vera, si disegna a una quota media e l'etichetta non dice i metri.
  const cose = new Set(p.cose || []), senzaQ = {};
  if (cose.has("arco") && !q.archi) { q.archi = [Math.round(min + (max - min) * .45)]; senzaQ.archi = 1; }
  if (cose.has("statua") && q.statua == null) { q.statua = Math.round(min + (max - min) * .55); senzaQ.statua = 1; }
  if (cose.has("ancore") && !q.ancore) { q.ancore = [Math.round(max * .9)]; senzaQ.ancore = 1; }
  if (cose.has("anfore") && !q.anfore) { q.anfore = [Math.round(max * .75), Math.round(max * .95)]; senzaQ.anfore = 1; }
  const W = 340, S = 22, B = 140;
  const fondo = Math.max(10, Math.ceil(max * 1.12 / 5) * 5);
  if (q.gorgonie) q.gorgonie = [Math.min(q.gorgonie[0], max), Math.min(q.gorgonie[1] ?? max, max)];
  if (tipo === "parete" && q.pianoro) q.gradini = [...(q.gradini || []), q.pianoro];
  const cima = Math.min(min, ...(q.prua != null ? [M(q.prua)] : []), ...(q.poppa != null ? [M(q.poppa)] : []), ...((q.grotte || []).filter((x) => x != null).map(M)), ...(q.statua != null ? [q.statua] : []));
  let salto = tipo !== "faraglioni" && cima > 12 && cima > max * .4 ? Math.floor((cima - Math.max(6, (max - cima) * .7)) / 5) * 5 : 0; if (salto < 10) salto = 0;
  const Sb = salto ? S + 16 : S;
  const y = (m) => m <= salto ? S + (m / Math.max(1, salto)) * (Sb - S) : Sb + (m - salto) / (fondo - salto) * (B - Sb);
  const lab = [];
  const T = (x, yy, t, o = {}) => `<text x="${x}" y="${yy}" fill="${o.c || "#f4f1ea"}" font-size="${o.s || 10.5}" text-anchor="${o.a || "start"}" font-family="Outfit" font-weight="${o.w || 500}" paint-order="stroke" stroke="#04131a" stroke-width="3" stroke-opacity=".75">${t}</text>`;
  // etichette che non si sovrappongono
  const etichetta = (x, yy, t, c, a = "start") => {
    if (a === "start" && x < 36) x = 36; if (a === "end" && x < 100) { a = "start"; x = Math.max(36, x - 60); }
    let ny = yy;
    for (let k = 1; k < 12; k++) { const urta = lab.some((l) => Math.abs(l.y - ny) < 11 && Math.abs(l.x - x) < 90) || ny > 146 || ny < 12; if (!urta) break; ny = yy + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 11; }
    lab.push({ x, y: ny });
    return (Math.abs(ny - yy) > 2 ? `<path d="M${x - (a === "end" ? -3 : 3)} ${ny - 3} L${x - (a === "end" ? -8 : 8)} ${yy - 3}" stroke="${c}" stroke-opacity=".6"/>` : "") + T(x, ny, t, { c, s: 10, a });
  };
  const defs = `<defs>
    <linearGradient id="pfAcqua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b7a8a"/><stop offset=".45" stop-color="#0b3d4c"/><stop offset="1" stop-color="#03141c"/></linearGradient>
    <linearGradient id="pfCielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#21414f"/><stop offset="1" stop-color="#3d6a78"/></linearGradient>
    <linearGradient id="pfRoccia" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a6e60"/><stop offset="1" stop-color="#1d2b27"/></linearGradient>
    <linearGradient id="pfSabbia" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a7a5c"/><stop offset="1" stop-color="#3b3427"/></linearGradient>
    <linearGradient id="pfRaggio" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <filter id="pfMano" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter>
    <linearGradient id="pfFerro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a4b32"/><stop offset="1" stop-color="#3e2116"/></linearGradient>
    <pattern id="pfGrana" width="9" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".7" fill="#000" fill-opacity=".25"/><circle cx="6.5" cy="5" r=".6" fill="#fff" fill-opacity=".08"/></pattern>
  </defs>`;
  const acqua = `<rect width="${W}" height="150" fill="url(#pfAcqua)"/><rect width="${W}" height="${S}" fill="url(#pfCielo)"/>
    <path d="M40 ${S} L70 ${S} L120 150 L60 150Z M150 ${S} L170 ${S} L215 150 L170 150Z M245 ${S} L275 ${S} L330 150 L280 150Z" fill="url(#pfRaggio)"/>
    <path d="M0 ${S} q8.5 -3 17 0 t17 0 t17 0 t17 0 t17 0 t17 0 t17 0 t17 0 t17 0 t17 0 t17 0 t17 0 t17 0 t17 0 t17 0 t17 0 t17 0 t17 0 t17 0 t17 0" fill="none" stroke="#cfe9ee" stroke-opacity=".7" stroke-width="1.2"/>`;
  let righello = "";
  const passo = (fondo - salto) > 40 ? 10 : 5;
  for (let m = salto ? Math.ceil((salto + 1) / passo) * passo : passo; m < fondo; m += passo) righello += `<path d="M0 ${y(m)} H6" stroke="#cfe9ee" stroke-opacity=".55"/><path d="M8 ${y(m)} H${W}" stroke="#cfe9ee" stroke-opacity=".07" stroke-dasharray="2 4"/>` + (m % (passo * ((fondo - salto) > 60 ? 2 : 1)) === 0 ? T(9, y(m) + 3.5, m + " m", { s: 8.5, c: "#cfe9ee", w: 400 }) : "");

  // profilo della roccia: punti [x, profondità] da sinistra a destra
  let pts, sabbiaDa = null;
  const g = (q.gradini || []).filter((m) => m > min && m < max).sort((a, b) => a - b);
  if (tipo === "parete") {
    // falesia a sinistra, gradini alle quote dette, sabbia al fondo
    pts = [[0, -2], [52, -2], [56, min]];
    let x = 58, prec = min;
    for (const m of g) { x += (m - prec) / Math.max(1, max - min) * 22; pts.push([x, m]); x += 22; pts.push([x, m + 0.6]); prec = m; }
    x += (max - prec) / Math.max(1, max - min) * 22; pts.push([x, max]); pts.push([W, max]);
    sabbiaDa = x;
  } else if (tipo === "scogli") {
    const riva = p.entrata === "riva" || p.entrata === "entrambe";
    pts = riva ? [[0, -3], [22, -3], [30, 0.3]] : [[0, max]];
    if (!riva) pts.push([40, max], [70, min + (max - min) * .6]);
    pts.push([riva ? 46 : 92, min], [riva ? 96 : 130, min + (max - min) * .15]);
    for (const m of g) pts.push([150 + (m - min) / Math.max(1, max - min) * 60, m], [168 + (m - min) / Math.max(1, max - min) * 60, m + .5]);
    pts.push([240, max], [W, max]);
  } else if (tipo === "faraglioni") {
    pts = [[0, max], [40, max], [70, max * .55], [86, max * .15], [92, -6], [124, -8], [132, max * .25], [150, max * .75], [182, max * .8], [196, max * .3], [206, -5], [232, -6], [240, max * .35], [266, max], [W, max]];
  } else if (tipo === "relitto") {
    pts = [[0, max], [W, max]];
  } else {
    // secca: cima a min, pianoro e gradini se detti
    const pi = q.pianoro && q.pianoro > min && q.pianoro < max ? q.pianoro : null;
    pts = [[0, max], [50, max]];
    if (pi) pts.push([66, pi + (max - pi) * .3], [74, pi], [104, pi]);
    else pts.push([92, min + (max - min) * .55]);
    for (const m of g.filter((m) => m !== pi && m < (pi || max))) pts.push([112, m], [120, m]);
    pts.push([132, min + 1], [150, min], [184, min], [200, min + (max - min) * .25], [236, min + (max - min) * .7], [270, max], [W, max]);
  }
  pts = pts.map(([x, m]) => [x, m]).sort((a, b) => a[0] - b[0]);
  const PP = pts.map(([x, m]) => [x, y(m)]);
  let curva = "M" + PP[0][0].toFixed(1) + " " + PP[0][1].toFixed(1);
  for (let i = 0; i < PP.length - 1; i++) { const p0 = PP[i - 1] || PP[i], p1 = PP[i], p2 = PP[i + 1], p3 = PP[i + 2] || p2; const t = (Math.abs(p2[0] - p1[0]) < 3 || Math.abs(p2[1] - p1[1]) / Math.max(1, Math.abs(p2[0] - p1[0])) > 6) ? 0 : 1 / 6; curva += " C" + (p1[0] + (p2[0] - p0[0]) * t).toFixed(1) + " " + (p1[1] + (p2[1] - p0[1]) * t).toFixed(1) + " " + (p2[0] - (p3[0] - p1[0]) * t).toFixed(1) + " " + (p2[1] - (p3[1] - p1[1]) * t).toFixed(1) + " " + p2[0].toFixed(1) + " " + p2[1].toFixed(1); }
  const path = curva + " L" + W + " 150 L0 150Z";
  // dove la superficie della roccia passa per la profondità m (lato sinistro o destro)
  const xA = (m, lato = "sx") => {
    const L = lato === "sx" ? pts : [...pts].reverse();
    for (let i = 0; i < L.length - 1; i++) { const [x1, m1] = L[i], [x2, m2] = L[i + 1]; if ((m1 - m) * (m2 - m) <= 0 && m1 !== m2) return x1 + (m - m1) / (m2 - m1) * (x2 - x1); }
    return lato === "sx" ? 70 : 250;
  };
  if (salto) righello += `<path d="M0 ${Sb - 9} l6 -3 l6 3 l6 -3 l6 3 M0 ${Sb - 5} l6 -3 l6 3 l6 -3 l6 3" fill="none" stroke="#cfe9ee" stroke-opacity=".6"/>` + T(30, Sb - 4, salto + " m", { s: 8.5, c: "#cfe9ee", w: 400 });
  const roccia = tipo === "relitto" ? "" : `<g filter="url(#pfMano)"><path d="${path}" fill="url(#pfRoccia)"/></g><path d="${path}" fill="url(#pfGrana)"/><path d="${curva}" fill="none" stroke="#a9c2b2" stroke-opacity=".45"/>`;
  const fy = y(max);
  const sabbiaD = `M0 ${fy} C60 ${fy - 2} 120 ${fy + 2} 180 ${fy} C240 ${fy - 2} 300 ${fy + 2} ${W} ${fy} V150 H0Z`;
  let sabbia = `<path d="${sabbiaD}" fill="url(#pfSabbia)"/><path d="${sabbiaD}" fill="url(#pfGrana)"/>`;
  for (let x = 20; x < W; x += 34) sabbia += `<path d="M${x} ${fy + 6} q5 -2 10 0" fill="none" stroke="#c9b48a" stroke-opacity=".35"/>`;

  // pezzi del disegno
  const ciuffo = (x, yy, n = 4) => { let s = ""; for (let k = 0; k < n; k++) { const xx = x + k * 3, h = 8 + (k * 7) % 5; s += `<path d="M${xx} ${yy} q${k % 2 ? 3 : -3} ${-h / 2} ${k % 2 ? 1 : -1} ${-h}" fill="none" stroke="#5f9a5a" stroke-width="1.5" stroke-linecap="round"/>`; } return s; };
  let gk = 0; const gorg = (x, yy, s = .8, dir = 1) => `<g transform="translate(${x.toFixed(1)} ${yy.toFixed(1)}) scale(${s})" stroke="${(gk++ % 3 === 1) ? "#f2c94c" : "#d9534f"}" stroke-width="1.3" fill="none" stroke-linecap="round"><path d="M0 0 q${dir * 2} -6 0 -12 M0 -6 q${dir * 5} -3 ${dir * 7} -9 M0 -9 q${-dir * 4} -2 ${-dir * 5} -7 M${dir * 3} -9 q${dir} -3 ${dir * 4} -5"/></g>`;
  const pesci = (x, yy) => `<g fill="#cfe9ee" fill-opacity=".5"><path d="M${x} ${yy} q4 -3 8 0 q-4 3 -8 0z M${x + 8} ${yy} l3 -2 v4z"/><path d="M${x + 12} ${yy + 6} q3 -2 6 0 q-3 2 -6 0z M${x + 18} ${yy + 6} l2 -1.5 v3z"/></g>`;
  const sub = (x, yy) => `<g transform="translate(${x} ${yy})" fill="#f4f1ea" fill-opacity=".85"><ellipse cx="0" cy="0" rx="7" ry="2.3"/><circle cx="-8.5" cy="-.5" r="2.2"/><path d="M6 -1 L13 -3.5 L13 2.5 L6 1Z"/><rect x="-4" y="-4.4" width="7" height="2.2" rx="1" fill="#e8b86d"/></g>`;
  const fondoEt = T(W - 8, fy - 5, "fondo " + Mt + " m", { a: "end", c: "#e6d7b0" });
  lab.push({ x: W - 8, y: fy - 5 });
  let el = "", et = "";
  const lato = tipo === "parete" ? "sx" : "dx";

  // posidonia: solo dove la superficie è tra le quote dette
  if (p.posidonia) {
    const [da, a] = q.posidonia || [0, Math.min(max, 30)];
    for (let x = 40; x < W; x += 16) {
      let m = null;
      for (let i = 0; i < pts.length - 1; i++) { const [x1, m1] = pts[i], [x2, m2] = pts[i + 1]; if (x >= x1 && x <= x2) m = m1 + (x - x1) / (x2 - x1 || 1) * (m2 - m1); }
      if (tipo === "relitto") m = max;
      if (m != null && m >= da && m <= a && m > 0.5 && (tipo !== "relitto" || x < 70 || x > 270)) el += ciuffo(x, y(m) + 1, 3);
    }
    if (q.posidonia) et += etichetta(W - 8, y(q.posidonia[1]) - 4, "posidonia " + (q.posidonia[0] ? q.posidonia[0] + "–" : "fino a ") + q.posidonia[1] + " m", "#8fc98a", "end");
  }
  // gorgonie: lungo la roccia tra le quote dette
  if (p.gorgonie && tipo !== "relitto") {
    let [da, a] = q.gorgonie || [Math.max(min, max * .45), max * .95]; const og = q0.gorgonie, etG = og ? (og[1] == null ? "gorgonie da " + og[0] + " m" : og[0] === og[1] ? "gorgonie " + og[0] + " m" : "gorgonie " + og[0] + "–" + og[1] + " m") : ""; if (da === a) { da = Math.max(min, da - 3); a = Math.min(max, a + 3); }
    const n = Math.max(2, Math.min(6, Math.round((a - da) / Math.max(4, fondo / 14))));
    for (let k = 0; k < n; k++) { const m = da + (a - da) * (n === 1 ? .5 : k / (n - 1)); const x = xA(m, lato); el += gorg(x + (lato === "sx" ? 2 : -2), y(m), .75 + (k % 2) * .15, lato === "sx" ? 1 : -1); }
    if (q.gorgonie) et += etichetta(xA((da + a) / 2, lato) + (lato === "sx" ? 16 : -16), y((da + a) / 2), etG, "#f08a86", lato === "sx" ? "start" : "end");
  } else if (p.gorgonie && tipo === "relitto") el += gorg(118, y(min) + 10, .7);
  // coralligeno: macchie rosse e arancio sulla roccia nella parte profonda
  if (cose.has("coralligeno") && tipo !== "relitto") {
    const da = Math.max(min, max * .55), a = max * .97;
    for (let k = 0; k < 7; k++) { const m = da + (a - da) * k / 6, x = xA(m, lato) + (lato === "sx" ? 3 : -3) + (k % 2 ? 2 : -1); el += `<circle cx="${x}" cy="${y(m)}" r="${1.4 + (k % 3) * .5}" fill="${k % 2 ? "#e07a5f" : "#f2a65a"}" fill-opacity=".85"/>`; }
    et += etichetta(xA((da + a) / 2, lato) + (lato === "sx" ? 16 : -16), y((da + a) / 2) + 10, "coralligeno", "#f2a65a", lato === "sx" ? "start" : "end");
  }
  // grotte alle quote dette
  const grotte = q.grotte || (p.grotta && tipo !== "relitto" ? [null] : []);
  grotte.forEach((m, i) => {
    const mm = m != null ? M(m) : (tipo === "parete" ? min + (max - min) * .6 : min + (max - min) * .5);
    const x = xA(mm, tipo === "parete" ? "sx" : "sx") + (tipo === "parete" ? -2 : 6), yy = y(mm);
    el += `<g filter="url(#pfMano)"><ellipse cx="${x}" cy="${yy - 1}" rx="9" ry="5.5" fill="#020a0e"/></g>`;
    et += etichetta(x + 14, yy + 3, "grotta" + (m != null ? " " + L(m) + " m" : ""), "#e8b86d");
  });
  // archi
  (q.archi || []).forEach((m) => { const x = xA(m, "dx") - 10, yy = y(m); el += `<path d="M${x - 12} ${yy + 2} V${yy - 4} C${x - 12} ${yy - 14} ${x + 12} ${yy - 14} ${x + 12} ${yy - 4} V${yy + 2} H${x + 7} V${yy - 3} C${x + 7} ${yy - 9} ${x - 7} ${yy - 9} ${x - 7} ${yy - 3} V${yy + 2}Z" fill="url(#pfRoccia)" stroke="#9fb7a8" stroke-opacity=".5"/>`; et += etichetta(x - 16, yy - 6, (senzaQ.archi ? "arco" : "arco " + m + " m"), "#cfe9ee", "end"); });
  // statua, ancore, anfore
  if (q.statua != null) { const m = q.statua, x = tipo === "relitto" ? 300 : xA(m, "dx") - 14, yy = y(m); el += `<g transform="translate(${x} ${yy})" fill="#c9d6c4" stroke="#04131a" stroke-width=".6"><rect x="-4" y="-2" width="8" height="3"/><path d="M-2.5 -2 L-3 -14 Q0 -19 3 -14 L2.5 -2Z"/><circle cx="0" cy="-17" r="2.4"/><path d="M-3 -12 L-8 -16 M3 -12 L8 -16" stroke="#c9d6c4" stroke-width="1.4"/></g>`; et += etichetta(x - 12, yy - 8, (senzaQ.statua ? "statua" : "statua " + m + " m"), "#dfe9da", "end"); }
  (q.ancore || []).forEach((v, i) => { const m = M(v), x = tipo === "relitto" ? 290 - i * 14 : xA(m, "dx") - 6 - i * 10, yy = y(m); el += `<g transform="translate(${x} ${yy - 1})" stroke="#e8b86d" stroke-width="1.4" fill="none" stroke-linecap="round"><circle cx="0" cy="-10" r="1.5"/><path d="M0 -8.5 V0 M-4 -6.5 H4 M-5 -3 Q0 3 5 -3"/></g>`; if (i === 0) et += etichetta(x + 9, yy - 2, (senzaQ.ancore ? "ancore" : (q.ancore.length > 1 ? "ancore " : "ancora ") + [...new Set(q.ancore.map(L))].join(", ") + " m"), "#e8b86d"); });
  if (q.anfore) { const [da, a] = q.anfore, etA = senzaQ.anfore ? "anfore" : da === a ? "anfora " + da + " m" : "anfore " + da + "–" + a + " m"; for (let k = 0; k < 3; k++) { const m = da + (a - da) * k / 2, x = xA(m, "dx") - 5, yy = y(m); el += `<path d="M${x} ${yy} l-2 -5 q2 -3 4 0 l-2 5z" fill="#a8693f" stroke="#04131a" stroke-width=".5"/>`; } et += etichetta(xA(a, "dx") - 12, y(a) + 9, etA, "#d79a6a", "end"); }

  // relitto disegnato come una nave vera (castello, oblò, boccaporti), prua e poppa alle loro quote
  let nave = "";
  if (tipo === "relitto") {
    const a = p.assetto || "dritto", base = fy + 1;
    const dP = q.poppa != null ? M(q.poppa) : min + (max - min) * .3, dB = q.prua != null ? M(q.prua) : dP;
    const yq = Math.min(y(dP), base - 12), yb = Math.min(y(dB), base - 12), ytop = Math.min(y(min), yq - 8);
    const pezzo = (x1, x2, y1, y2, o = {}) => {
      const yAt = (x) => y1 + (x - x1) / (x2 - x1) * (y2 - y1);
      let d = "M" + (x1 + 5) + " " + base + " L" + x1 + " " + y1;
      d += o.prora ? " L" + (x2 - 22) + " " + y2 + " L" + x2 + " " + (y2 - 7) + " L" + (x2 - 13) + " " + base : o.rotto ? " L" + x2 + " " + y2 + " L" + (x2 - 5) + " " + (y2 + (base - y2) * .3) + " L" + (x2 + 3) + " " + (y2 + (base - y2) * .55) + " L" + (x2 - 4) + " " + base : " L" + x2 + " " + y2 + " L" + (x2 - 4) + " " + base;
      d += "Z";
      if (o.rottoSx) d = "M" + (x1 + 4) + " " + base + " L" + (x1 - 4) + " " + (y1 + (base - y1) * .6) + " L" + (x1 + 4) + " " + (y1 + (base - y1) * .3) + " L" + x1 + " " + y1 + " L" + (x2 - 22) + " " + y2 + " L" + x2 + " " + (y2 - 7) + " L" + (x2 - 13) + " " + base + "Z";
      let s = '<g filter="url(#pfMano)"><path d="' + d + '" fill="url(#pfFerro)"/></g><path d="' + d + '" fill="url(#pfGrana)" stroke="#e8b86d" stroke-opacity=".45" stroke-width=".9"/>';
      const ys = (x) => yAt(x) + (base - yAt(x)) * .45;
      s += '<path d="M' + (x1 + 6) + ' ' + ys(x1 + 6).toFixed(1) + ' L' + (x2 - 16) + ' ' + ys(x2 - 16).toFixed(1) + '" stroke="#2b1a12" stroke-width="3" stroke-opacity=".55"/>';
      for (let x = x1 + (o.castello ? 56 : 22); x < x2 - 28; x += 34) s += '<rect x="' + (x - 7) + '" y="' + (yAt(x) - 2.2).toFixed(1) + '" width="14" height="2.4" fill="#2b1a12" stroke="#e8b86d" stroke-opacity=".35" stroke-width=".5"/>';
      if (o.castello) { const cx = x1 + 8, cw = 34, ct = Math.min(ytop, y1 - 8); s += '<g filter="url(#pfMano)"><rect x="' + cx + '" y="' + ct + '" width="' + cw + '" height="' + (y1 - ct + 1) + '" fill="url(#pfFerro)"/></g><rect x="' + cx + '" y="' + ct + '" width="' + cw + '" height="' + (y1 - ct + 1) + '" fill="url(#pfGrana)" stroke="#e8b86d" stroke-opacity=".45" stroke-width=".9"/>'; if (y1 - ct > 9) s += [10, 21].map((dx) => '<rect x="' + (cx + dx) + '" y="' + (ct + 3.5) + '" width="5" height="3.5" rx="1" fill="#020a0e"/>').join(""); }
      return s;
    };
    if (a === "spezzato") nave = pezzo(30, 156, yq, yq + 1, { castello: true, rotto: true }) + pezzo(180, 316, yb + 1, yb, { prora: true, rottoSx: true });
    else if (a === "capovolto") { const t = Math.min(yq, yb); nave = '<g filter="url(#pfMano)"><path d="M40 ' + base + ' C52 ' + t + ' 290 ' + t + ' 308 ' + base + 'Z" fill="url(#pfFerro)"/></g><path d="M40 ' + base + ' C52 ' + t + ' 290 ' + t + ' 308 ' + base + 'Z" fill="url(#pfGrana)" stroke="#e8b86d" stroke-opacity=".45"/><path d="M70 ' + (base - 3) + ' Q174 ' + (t + 7) + ' 280 ' + (base - 3) + '" fill="none" stroke="#2b1a12" stroke-width="2.5" stroke-opacity=".6"/><path d="M300 ' + (base - 10) + ' l10 -3 l2 9 l-9 3z" fill="#3e2116" stroke="#e8b86d" stroke-opacity=".4"/>'; }
    else if (a === "pezzi") { const z = base - 1, t = Math.max(y(min), z - 16); nave = '<g filter="url(#pfMano)" fill="url(#pfFerro)" stroke="#e8b86d" stroke-opacity=".4"><path d="M56 ' + z + ' L64 ' + t + ' L104 ' + (t + 3) + ' L112 ' + z + 'Z"/><circle cx="156" cy="' + (z - 8) + '" r="9"/><path d="M196 ' + z + ' L204 ' + (z - 7) + ' L238 ' + (z - 4) + ' L242 ' + z + 'Z"/><path d="M264 ' + z + ' L272 ' + (z - 9) + ' L290 ' + (z - 7) + ' L296 ' + z + 'Z"/></g><g stroke="#e8b86d" stroke-opacity=".5" stroke-width="1.6" fill="none"><path d="M124 ' + z + ' q-3 -10 2 -16 M132 ' + z + ' q-3 -9 2 -14"/><path d="M178 ' + z + ' L188 ' + (z - 16) + '"/></g>'; }
    else if (a === "inclinato") nave = '<g transform="rotate(-8 174 ' + base + ')">' + pezzo(40, 310, yq, yb, { castello: true, prora: true }) + '</g>';
    else nave = pezzo(34, 312, yq, yb, { castello: true, prora: true });
    if (q.prua != null) et += etichetta(250, yb - 6, "prua " + L(q.prua) + " m", "#e8b86d");
    if (q.poppa != null) et += etichetta(60, yq - 4, "poppa " + L(q.poppa) + " m", "#e8b86d");
    if (q.prua == null && q.poppa == null) et += etichetta(a === "capovolto" || a === "pezzi" ? 170 : 25, (a === "capovolto" || a === "pezzi" ? y(min) : ytop) - 6, (a === "capovolto" ? "chiglia " : a === "pezzi" ? "resti da " : "") + mt + " m", "#f4f1ea", a === "capovolto" || a === "pezzi" ? "middle" : "start");
  }
  // boe d'ormeggio e nudibranchi, solo se la scheda li nomina
  const frO = (note.match(/[^.]*(ormegg|gavitell|\bboa\b|\bboe\b)[^.]*/i) || [])[0];
  const boa = (x, fino, t) => { el += '<path d="M' + x + ' ' + S + ' V' + fino + '" stroke="#cfe9ee" stroke-opacity=".5"/><g filter="url(#pfMano)"><circle cx="' + x + '" cy="' + (S - 3) + '" r="4.3" fill="#e8734f"/></g>'; if (t) et += etichetta(x + (x > 200 ? -8 : 8), S + 12, t, "#cfe9ee", x > 200 ? "end" : "start"); };
  if (frO && !/non c'è|niente/i.test(frO)) {
    if (tipo === "relitto") { const pr = /prua/i.test(frO), po = /poppa/i.test(frO); const base = fy + 1; if (pr || !po) boa(308, Math.min(y(min), base - 14), po ? "ormeggio prua" : "ormeggio"); if (po) boa(52, Math.min(y(min), base - 14), "ormeggio poppa"); }
    else if (!(tipo === "scogli" && (p.entrata === "riva"))) boa(tipo === "parete" ? 120 : 170, y(min) - 2, "");
  }
  if (/nudibranch/i.test(note)) { const yy = tipo === "relitto" ? Math.min(y(min) + 8, fy - 14) : y(min) + 2; const x = tipo === "relitto" ? 236 : (tipo === "parete" ? 70 : 186); el += '<g transform="translate(' + x + ' ' + yy + ') scale(1.15)"><path d="M-7 0 Q-6 -4 0 -4 Q6 -4 8 0 Z" fill="#b07ce8"/><path d="M-4 -4 l-1 -3 M-2 -4 l0 -3 M4 -4 l1 -3" stroke="#ffd166" stroke-width="1" stroke-linecap="round"/></g>'; et += etichetta(x, yy - 12, "nudibranchi", "#d4b0ff", "middle"); }
  // etichette di quota principali
  let base = "";
  if (tipo === "secca") base = etichetta(167, y(min) - 7, "cima " + mt + " m", "#f4f1ea", "middle");
  else if (tipo === "parete") base = etichetta(64, y(min) + 4, "parete da " + mt + " m", "#f4f1ea");
  else if (tipo === "scogli") base = etichetta((p.entrata === "riva" || p.entrata === "entrambe") ? 50 : 60, y(min) - 8, ((p.entrata === "riva" || p.entrata === "entrambe") ? "da riva · " : "da ") + mt + " m", "#f4f1ea");
  else if (tipo === "faraglioni") base = T(160, S + 12, "escono dall'acqua", { a: "middle", s: 10 });
  g.forEach((m) => { base += etichetta(xA(m, tipo === "parete" ? "sx" : "sx") + 6, y(m) - 3, "gradino " + m + " m", "#cfe9ee"); });
  if (q.pianoro) base += etichetta(74, y(q.pianoro) - 4, "pianoro " + q.pianoro + " m", "#cfe9ee");
  return defs + acqua + righello + sabbia + roccia + nave + el + pesci(230, y(min) - 12 > S + 6 ? y(min) - 12 : S + 10) + sub(tipo === "parete" ? 200 : 118, Math.max(S + 8, y(min) - (tipo === "relitto" ? 16 : 8))) + base + et + fondoEt;
}
export { profilo3 as disegnoFondale };
