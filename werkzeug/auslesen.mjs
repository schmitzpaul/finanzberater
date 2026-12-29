// Macht aus den Blöcken des Docs die Daten der App und prüft sie gegeneinander.
// Die App rechnet Summen, Abstände und Prognosen selbst; hier stehen nur Ausgangswerte.

const MONATE = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
const zwei = (n) => String(n).padStart(2, '0');

/** Erste Zahl in deutscher Schreibweise, sonst null: „ca. −1.234,50 €“ → -1234.5 */
export function zahl(s) {
  const m = String(s ?? '').match(/([−-]\s?)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?/);
  if (!m) return null;
  const n = Number(m[2].replaceAll('.', '') + '.' + (m[3] ?? '0'));
  return m[1] ? -n : n;
}

/** „31.05.2030“ → 2030-05-31, „06/2030“ und „Juni 2030“ → 2030-06 */
export function datum(s) {
  const t = String(s ?? '');
  let m = t.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  m = t.match(/\b(\d{2})\/(\d{4})/);
  if (m) return `${m[2]}-${m[1]}`;
  m = t.toLowerCase().match(/([a-zäöü]+) (\d{4})/);
  const i = m ? MONATE.indexOf(m[1]) : -1;
  return i < 0 ? null : `${m[2]}-${zwei(i + 1)}`;
}

const rund = (n) => Math.round(n * 100) / 100;
const summe = (a) => rund(a.reduce((x, y) => x + y, 0));
const nackt = (s) => String(s ?? '').replaceAll('**', '').trim();
const ohneMarke = (s) => nackt(s).replace(/\s*\[(?:F|S|R|IBKR|B-\d+)\]/g, '').trim();

export function auslesen(alle) {
  const fehler = [], hinweise = [];
  const muss = (ok, text) => { if (!ok) fehler.push(text); return ok; };
  const soll = (ok, text) => { if (!ok) hinweise.push(text); return ok; };
  const eur = (n) => n == null ? '–' : n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

  // --- Tabs ------------------------------------------------------------------
  const tabs = [];
  for (const b of alle) {
    const m = b.a === 'h' && b.e === 1 && b.t.match(/^(\d{2})\s*[–-]\s*(.+)$/);
    if (m) tabs.push({ nr: m[1], titel: m[2], stand: null, b: [] });
    else if (tabs.length) tabs.at(-1).b.push(b);
  }
  for (const t of tabs) {
    const i = t.b.findIndex((b) => b.a === 'p' && /^\**Stand:/.test(b.t));
    if (i >= 0) t.stand = datum(t.b[i].t);
  }
  const tab = (nr) => tabs.find((t) => t.nr === nr) ?? { b: [] };
  for (const nr of ['01', '02', '03', '04', '06', '07', '09']) muss(tab(nr).b.length, `Tab ${nr} fehlt im Export.`);

  const abschnitt = (nr, name) => {
    const b = tab(nr).b, i = b.findIndex((x) => x.a === 'h' && name.test(x.t));
    if (i < 0) return [];
    const j = b.findIndex((x, k) => k > i && x.a === 'h' && x.e <= b[i].e);
    return b.slice(i + 1, j < 0 ? undefined : j);
  };
  const tabelle = (nr, name, spalten, pflicht = true) => {
    const t = abschnitt(nr, name).find((x) => x.a === 't');
    if (!t) { (pflicht ? fehler : hinweise).push(`Tab ${nr}: Tabelle unter „${name.source}“ fehlt.`); return []; }
    const pos = {};
    for (const [k, re] of Object.entries(spalten)) {
      pos[k] = t.k.findIndex((x) => re.test(x));
      if (pos[k] < 0) (pflicht ? fehler : hinweise).push(`Tab ${nr}: Spalte „${re.source}“ fehlt in „${name.source}“.`);
    }
    return t.z.map((z) => Object.fromEntries(Object.entries(pos).map(([k, i]) => [k, i < 0 ? '' : z[i] ?? ''])));
  };
  const text = (nr) => tab(nr).b.map((b) => b.a === 't' ? b.z.flat().join('\n') : b.t).join('\n').replaceAll('**', '');

  // --- 03 Vermögen -------------------------------------------------------------
  const zeilen = tabelle('03', /^Vermögensübersicht/, { name: /^Posten/, wert: /^Betrag/, stand: /^Stand/, quelle: /^Quelle/ });
  const vermoegen = zeilen.filter((z) => !/^Summe/.test(nackt(z.name))).map((z) => ({
    name: nackt(z.name).replace(/\s*\([^)]*\)$/, ''),
    art: /ETF/.test(z.name) ? 'depot' : /Notgroschen/.test(z.name) ? 'notgroschen' : 'konto',
    wert: zahl(z.wert), stand: datum(z.stand), quelle: nackt(z.quelle),
    ...(/\(/.test(z.wert) ? { teile: nackt(z.wert).replace(/^[^(]*\(|\)$/g, '') } : {}),
  }));
  for (const v of vermoegen) muss(v.wert != null && v.stand, `03: „${v.name}“ ohne lesbaren Betrag oder Stand.`);
  const gesamt = summe(vermoegen.map((v) => v.wert ?? 0));
  const gesamtDoc = zahl(zeilen.find((z) => /^Summe/.test(nackt(z.name)))?.wert);
  muss(Math.abs(gesamt - gesamtDoc) < 0.03, `03: Summe im Doc ${eur(gesamtDoc)}, gerechnet ${eur(gesamt)}.`);
  const m = text('03').match(/([\d.]+,\d{2}) TRY.*?Kurs ([\d.,]+)(?: vom (\d{2}\.\d{2}\.\d{4}))?/);
  const lira = m ? { betrag: zahl(m[1]), kurs: zahl(m[2]), stand: datum(m[3]) } : null;

  const freiZeilen = tabelle('03', /^Frei verfügbar/, { name: /^Posten/, wert: /^Betrag/, quelle: /^Quelle/ });
  const abzuege = freiZeilen.filter((z) => zahl(z.wert) < 0).map((z) => ({ name: ohneMarke(z.name), wert: -zahl(z.wert), quelle: nackt(z.quelle) }));
  const liquide = summe(vermoegen.filter((v) => v.art !== 'depot').map((v) => v.wert ?? 0));
  const frei = rund(liquide - summe(abzuege.map((a) => a.wert)));
  const freiDoc = zahl(freiZeilen.find((z) => /^Frei verfügbar/.test(nackt(z.name)))?.wert);
  const liquideDoc = zahl(freiZeilen.find((z) => /^Liquide/.test(nackt(z.name)))?.wert);
  muss(Math.abs(liquide - liquideDoc) < 0.03, `03: Liquide Mittel im Doc ${eur(liquideDoc)}, gerechnet ${eur(liquide)}.`);
  muss(Math.abs(frei - freiDoc) < 0.03, `03: Frei verfügbar im Doc ${eur(freiDoc)}, gerechnet ${eur(frei)}.`);

  // Was von „Frei verfügbar“ bis zum nächsten Gehalt noch ausgegeben werden kann
  const gehaltZeilen = tabelle('03', /^Bis zum Gehalt/, { name: /^Posten/, wert: /^Betrag/ });
  const gehaltWert = (re) => zahl(gehaltZeilen.find((z) => re.test(nackt(z.name)))?.wert);
  const bisGehalt = {
    d: datum(abschnitt('03', /^Bis zum Gehalt/).map((b) => String(b.t ?? '').match(/Nächstes Gehalt:\**\s*(\d{2}\.\d{2}\.\d{4})/)?.[1]).find(Boolean)),
    vorgesehen: gehaltZeilen.filter((z) => zahl(z.wert) < 0 && !/^Bis zum Gehalt/.test(nackt(z.name))).map((z) => ({ name: ohneMarke(z.name), wert: -zahl(z.wert) })),
  };
  const uebrig = rund(frei - summe(bisGehalt.vorgesehen.map((a) => a.wert)));
  muss(bisGehalt.d, '03: „Nächstes Gehalt: TT.MM.JJJJ“ fehlt unter „Bis zum Gehalt“.');
  muss(Math.abs(gehaltWert(/^Frei verfügbar/) - frei) < 0.03, `03: „Bis zum Gehalt“ beginnt mit ${eur(gehaltWert(/^Frei verfügbar/))}, frei verfügbar sind ${eur(frei)}.`);
  muss(Math.abs(gehaltWert(/^Bis zum Gehalt/) - uebrig) < 0.03, `03: Bis zum Gehalt übrig im Doc ${eur(gehaltWert(/^Bis zum Gehalt/))}, gerechnet ${eur(uebrig)}.`);

  const konten = tabelle('03', /^Konten/, { name: /^Konto/, zweck: /^Zweck/, hinweis: /^Hinweise/ }, false)
    .map((z) => ({ name: nackt(z.name), zweck: ohneMarke(z.zweck), hinweis: ohneMarke(z.hinweis) }));

  // --- 03 Depot ----------------------------------------------------------------
  const t03 = text('03');
  const einstand = {};
  for (const [, k, kurs, g] of (t03.match(/Einstandskurse[^\n]*/)?.[0] ?? '').matchAll(/\b([A-Z][A-Z0-9]{1,5}) ([\d.,]+) € \((?:Buchgewinn |Buchverlust )?([−-]?[\d.,]+) €\)/g))
    einstand[k] = { kurs: zahl(kurs), gewinn: zahl(g) };
  const positionen = tabelle('03', /^Depot/, { k: /^Position/, name: /^Was/, stueck: /^Stück/, wert: /^Wert/ })
    .filter((z) => zahl(z.stueck) != null)
    .map((z) => {
      const k = nackt(z.k), e = einstand[k];
      soll(e, `03: Einstandskurs für ${k} fehlt.`);
      return { k, name: nackt(z.name), stueck: zahl(z.stueck), wert: zahl(z.wert), einstand: e?.kurs ?? null, gewinn: e?.gewinn ?? null };
    });
  const depotWert = vermoegen.find((v) => v.art === 'depot')?.wert;
  soll(Math.abs(summe(positionen.map((p) => p.wert)) - depotWert) < depotWert * 0.01, `03: Positionen und Depotwert liegen mehr als 1 % auseinander.`);
  const mischung = (s) => {
    const f = (re) => { const x = s?.match(re); return x ? (x[2] ? (zahl(x[1]) + zahl(x[2])) / 2 : zahl(x[1])) : null; };
    const r = { usa: f(/USA (?:ca\. )?(\d+)(?:[–-](\d+))? %/), de: f(/Deutschland (?:ca\. )?(\d+)(?:[–-](\d+))? %/), em: f(/Schwellenländer (?:ca\. )?(\d+)(?:[–-](\d+))? %/) };
    return Object.values(r).some((x) => x == null) ? null : r;
  };
  const [heute, welt] = (t03.match(/Einordnung[^\n]*/)?.[0] ?? '').split(/Weltmarkt/);
  const mix = { heute: mischung(heute), welt: mischung(welt), plan: mischung(t03.match(/Prognose mit Sparplan[^\n]*/)?.[0]) };

  const verbindlichkeiten = tabelle('03', /^Verbindlichkeiten/, { was: /^Was/, rate: /^Rate/, ende: /^Ende/, quelle: /^Quelle/ }, false)
    .map((z) => ({ was: ohneMarke(z.was), rate: ohneMarke(z.rate), ende: ohneMarke(z.ende) }));

  // --- 07 Kaufhistorien (für den Freibetrag-Rechner, älteste zuerst) -----------
  const belege = (tab('07').b.find((b) => b.a === 't')?.z ?? []);
  const kaeufe = {};
  for (const z of belege) {
    const k = z.join(' ').match(/Kaufhistorie ([A-Z][A-Z0-9]{1,5})/)?.[1];
    if (!k) continue;
    kaeufe[k] = [...z.join(' ').matchAll(/(\d{2}\.\d{2}\.\d{4}) ([\d.,]+) \/ ([\d.,]+) €/g)].map(([, d, s, e]) => ({ d: datum(d), s: zahl(s), e: zahl(e) }));
  }
  for (const [k, lose] of Object.entries(kaeufe)) {
    const ist = positionen.find((p) => p.k === k)?.stueck ?? 0;
    let weg = lose.reduce((a, l) => a + l.s, 0) - ist;
    while (weg > 0.0001 && lose.length) { // schon verkaufte Anteile: älteste zuerst abziehen
      const l = lose[0], x = Math.min(weg, l.s);
      l.e = l.e * (1 - x / l.s); l.s -= x; weg -= x;
      if (l.s < 0.0001) lose.shift();
    }
    soll(weg > -0.01, `07: Für ${k} fehlen Kaufdaten zu ${(-weg).toFixed(2)} Stück.`);
    kaeufe[k] = lose.map((l) => ({ d: l.d, s: +l.s.toFixed(4), e: rund(l.e) }));
  }

  // --- 01 Status ---------------------------------------------------------------
  const kz = tabelle('01', /^Kennzahlen/, { k: /^Kennzahl/, wert: /^Wert/ });
  const kzWert = (re) => zahl(kz.find((z) => re.test(z.k))?.wert);
  muss(Math.abs(kzWert(/^Vermögen/) - gesamt) < 0.03, `01: Vermögen gesamt ${eur(kzWert(/^Vermögen/))} passt nicht zu 03 (${eur(gesamt)}).`);
  muss(Math.abs(kzWert(/^Frei/) - frei) < 0.03, `01: Frei verfügbar ${eur(kzWert(/^Frei/))} passt nicht zu 03 (${eur(frei)}).`);
  const termine = tabelle('01', /^Fristen/, { d: /^Datum/, was: /^Was/, tab: /^Details/, s: /^Status/ }).map((z) => {
    const d = datum(z.d);
    muss(d, `01: Datum „${z.d}“ ist nicht lesbar.`);
    return { d, was: nackt(z.was), tab: z.tab.match(/\d{2}/)?.[0] ?? null, ...(/erledigt/i.test(z.s) ? { ok: true } : {}) };
  });
  const pruefung = text('01').match(/Letzter Morgencheck:\s*(\d{2}\.\d{2}\.\d{4})\s*[–-]\s*([^\n]+)/);
  const check = pruefung ? { d: datum(pruefung[1]), text: pruefung[2].replace(/\s*[–-]\s*(?:Popup gesendet|kein Popup nötig|Popup fehlgeschlagen)\.?\s*$/, '') } : null;
  const aufgaben = tabelle('01', /^Offene Aufgaben/, { was: /^Aufgabe/, tab: /^Details/ }, false)
    .map((z) => ({ was: nackt(z.was), tab: z.tab.match(/\d{2}/)?.[0] ?? null }));

  // --- 02 Cashflow -------------------------------------------------------------
  const gehalt = tabelle('02', /^Gehalt/, { name: /^Posten/, wert: /^Betrag/ })
    .map((z) => ({ name: nackt(z.name), wert: zahl(z.wert), art: /^Brutto/.test(nackt(z.name)) ? 'brutto' : /^Netto/.test(nackt(z.name)) ? 'netto' : zahl(z.wert) < 0 ? 'abzug' : 'teil' }));
  const brutto = gehalt.find((g) => g.art === 'brutto')?.wert, netto = gehalt.find((g) => g.art === 'netto')?.wert;
  const vorBrutto = gehalt.slice(0, gehalt.findIndex((g) => g.art === 'brutto'));
  muss(Math.abs(summe(vorBrutto.map((g) => g.wert)) - brutto) < 0.03, `02: Bestandteile ergeben nicht das Brutto ${eur(brutto)}.`);
  muss(Math.abs(brutto + summe(gehalt.filter((g) => g.art === 'abzug').map((g) => g.wert)) - netto) < 0.03, `02: Brutto minus Abzüge ergibt nicht das Netto ${eur(netto)}.`);

  const mr = abschnitt('02', /^Monatsrechnung/).find((b) => b.a === 't');
  muss(mr, '02: Tabelle „Monatsrechnung“ fehlt.');
  const schluessel = [[/^Netto/, 'netto'], [/^Miete/, 'miete'], [/^Tilgung/, 'tilgung'], [/^(Lebenshaltung|Budget)/, 'leben'], [/^Sparrate/, 'sparen'], [/^Rest/, 'rest']];
  const phasen = (mr?.k ?? []).slice(1).map((kopf, i) => {
    const d = [...kopf.matchAll(/\d{2}\/\d{4}/g)].map(([x]) => datum(x));
    const p = { von: /^bis/.test(kopf) ? null : d[0] ?? null, bis: /^ab/.test(kopf) ? null : d.at(-1) ?? null, sonst: [] };
    for (const z of mr.z) {
      const k = schluessel.find(([re]) => re.test(nackt(z[0])))?.[1], w = zahl(z[i + 1]);
      if (k) p[k] = k === 'netto' || k === 'rest' ? w : Math.abs(w); else if (w) p.sonst.push({ name: ohneMarke(z[0]), wert: Math.abs(w) });
    }
    const rest = p.netto - p.miete - p.tilgung - p.leben - p.sparen - summe(p.sonst.map((x) => x.wert));
    muss(Math.abs(rest - p.rest) <= 25, `02: Monatsrechnung „${kopf}“: Rest im Doc ${eur(p.rest)}, gerechnet ${eur(rest)}.`);
    p.rest = Math.round(rest);
    return p;
  });

  // Feste Termine im Monat: Listenpunkte wie „Dauerauftrag …: 100 € am 1. des Monats, …“
  const monatlich = tab('02').b.filter((b) => b.a === 'l').map((b) => nackt(b.t)).flatMap((t) => {
    const x = t.match(/^([^:]{3,60}):.*?([\d.]+(?:,\d+)?) €(?:\/Monat)?[^€]*? am (\d{1,2})\. (?:des Monats|von )/);
    if (!x) return [];
    const ausnahme = t.match(/im (\S+ \d{4}) einmalig am (\d{2})\.(\d{2})\./);
    return [{ name: x[1], wert: zahl(x[2]), tag: +x[3], ...(ausnahme ? { ausnahme: { monat: datum(ausnahme[1]), tag: +ausnahme[2] } } : {}) }];
  }).sort((a, b) => a.tag - b.tag);
  soll(monatlich.length, '02: Keine festen Monatstermine gefunden.');

  const t02 = text('02'), t06 = text('06');
  const danach = {
    netto: zahl(t02.match(/grob ([\d.]+) € netto/)?.[1]),
    alg: zahl(t02.match(/ALG I grob ([\d.]+) €/)?.[1] ?? t06.match(/grob ([\d.]+) €\/Monat/)?.[1]),
    algMonate: zahl(t06.match(/bis zu (\d+) Monate/)?.[1]),
  };
  soll(danach.netto && danach.alg, '02: Werte für die Zeit nach der Rückkehr nicht gefunden.');

  // --- 04 Ziele ----------------------------------------------------------------
  const eck = tabelle('04', /^Eckdaten/, { was: /^Was/, wert: /^Wert/ });
  const eckwert = (re) => eck.find((z) => re.test(z.was))?.wert;
  const vertrag = { von: datum(eckwert(/^In /)), bis: datum(eckwert(/^Vertragsende/)), plusJahre: zahl(eckwert(/^Verlängerung/)) };
  muss(vertrag.von && vertrag.bis, '04: Beginn oder Ende des Vertrags fehlt in „Eckdaten“.');
  const grundsaetze = tabelle('04', /Grundsätze/, { was: /^Grundsatz/, d: /^Entschieden/ }, false).map((z) => ({ was: ohneMarke(z.was), d: datum(z.d) }));
  const ziele = tabelle('04', /^Ziele/, { was: /^Ziel/, betrag: /^Betrag/, status: /^Status/ }, false)
    .map((z) => ({ was: ohneMarke(z.was), betrag: nackt(z.betrag), wert: zahl(z.betrag), status: ohneMarke(z.status) }));

  const ueberschuss = zahl(ziele.map((z) => z.status.match(/grob ([\d.]+) €\/Monat/)?.[1]).find(Boolean));

  // --- 06 Absicherung ------------------------------------------------------------
  const versicherungen = tabelle('06', /^Weitere Versicherungen/, { was: /^Versicherung/, status: /^Status/, hinweis: /^Hinweise/ }, false)
    .map((z) => ({ was: nackt(z.was), status: ohneMarke(z.status), hinweis: ohneMarke(z.hinweis) }));

  // --- 09 Verlauf (mehrere Zeilen je Monat: die unterste gilt) -----------------
  const letzte = (a) => [...new Map(a.map((x) => [x.monat, x])).values()].sort((x, y) => x.monat.localeCompare(y.monat));
  const verlauf = letzte(tabelle('09', /^Vermögen/, { monat: /^Monat/, d: /^Stichtag/, etf: /ETF/, cash: /Cash$/, gesamt: /^Gesamt/ })
    .map((z) => ({ monat: datum(z.monat), d: datum(z.d), etf: zahl(z.etf), cash: zahl(z.cash), gesamt: zahl(z.gesamt) }))
    .filter((z) => z.monat && z.gesamt != null));
  soll(verlauf.length, '09: Noch kein vollständiger Monatsstand.');
  const einkommen = letzte(tabelle('09', /^Einkommen/, { monat: /^Monat/, netto: /^Netto/, aus: /^Auszahlung/, depot: /^Einzahlung/, info: /^Besonderes/ }, false)
    .map((z) => ({ monat: datum(z.monat), netto: zahl(z.netto), aus: zahl(z.aus), depot: zahl(z.depot), info: nackt(z.info) })).filter((z) => z.monat));

  // --- Jahresakten Steuer --------------------------------------------------------
  const steuer = tabs.filter((t) => /^Steuerjahr \d{4}/.test(t.titel)).map((t) => {
    const g = text(t.nr), kopf = nackt(t.b[0]?.t);
    const rest = g.match(/Rest also ca\. ([\d.]+) bis ([\d.]+) €/);
    return {
      jahr: +t.titel.match(/\d{4}/)[0], tab: t.nr, frist: datum(kopf.match(/Frist:\s*(\S+)/)?.[1]), status: kopf.match(/Status:\s*(.+)$/)?.[1] ?? '',
      liste: t.b.filter((b) => 'h' in b).map((b) => ({ was: nackt(b.t), ...(b.h ? { ok: true } : {}) })),
      belege: tabelle(t.nr, /^Belege/, { was: /^Beleg/, status: /^Status/, id: /^ID/ }, false).map((z) => ({ was: nackt(z.was), status: ohneMarke(z.status), id: z.id.match(/B-\d+/)?.[0] ?? null })),
      freibetrag: rest ? { von: zahl(rest[1]), bis: zahl(rest[2]) } : null,
      vorab: zahl(g.match(/geschätzt ca\. ([\d.,]+) € je Stück/)?.[1]),
      vorschlag: ((x) => x && { stueck: +x[1], k: x[2] })(g.match(/Vorschlag für den Verkauf[^:]*: (\d+) Stück ([A-Z][A-Z0-9]+)/)),
      nachzahlung: zahl(g.match(/Nachzahlung grob ([\d.]+) €/)?.[1]),
      ruecklage: zahl(g.match(/Rücklage: ([\d.]+) €/)?.[1]),
    };
  });
  soll(steuer.length, 'Keine Steuer-Jahresakte gefunden.');

  const staende = tabs.map((t) => t.stand).filter((s) => s?.length === 10).sort();
  const daten = {
    v: 1, stand: staende.at(-1) ?? null, vermoegen, abzuege, bisGehalt, lira, konten,
    depot: { positionen, mix, kaeufe }, verbindlichkeiten, termine, check, aufgaben,
    gehalt, phasen, monatlich, danach, vertrag, grundsaetze, ziele, ueberschuss, versicherungen, verlauf, einkommen, steuer,
    tabs: tabs.map(({ nr, titel, stand, b }) => ({ nr, titel, stand, b: b.map((x) => x.a === 'h' ? ['h', x.e, x.t] : x.a === 'p' ? ['p', x.t] : x.a === 't' ? ['t', x.k, x.z] : 'h' in x ? ['c', x.h ? 1 : 0, x.t] : ['l', x.e, x.t]) })),
  };
  const kurz = [
    `Stand ${daten.stand}, ${tabs.length} Tabs, ${termine.filter((t) => !t.ok).length} offene Fristen`,
    `Vermögen ${eur(gesamt)}, frei verfügbar ${eur(frei)}, bis zum Gehalt ${eur(uebrig)}`,
    `Depot ${positionen.map((p) => p.k).join(', ')}; Verlauf ${verlauf.map((v) => v.monat).join(', ')}; Phasen ${phasen.map((p) => `${p.von ?? '…'} bis ${p.bis ?? '…'}`).join(' | ')}`,
  ];
  return { daten, fehler, hinweise, kurz };
}
