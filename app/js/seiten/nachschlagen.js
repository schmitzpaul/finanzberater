// Alles, was man selten braucht: Suche und Unterlagen, dazu Datenstand und Abmelden.
import { el, seite, reich, verweis, melde, aufklapp, tagMonat } from '../ui.js';

const RANG = ['02', '03', 'akte', '05', '06', '04', '07', '09', '08', '01', '00']; // Geldfluss zuerst, Archiv und Anleitung zuletzt
const rang = (t) => RANG.indexOf(+t.nr >= 10 ? 'akte' : t.nr);
const sortiert = (d) => [...d.tabs].sort((a, b) => rang(a) - rang(b) || b.nr - a.nr);
const pur = (s) => String(s).replaceAll('**', '').replace(/ ?\[(?:B-\d+|F|S|R|IBKR)\]/g, '');

let gesucht = '';

export default function nachschlagen(d, { pfad, app }) {
  const [nr, ziel] = pfad, tab = d.tabs.find((t) => t.nr === nr);
  if (tab) return unterlage(tab, ziel);

  const treffer = el('div', { 'aria-live': 'polite' });
  const feld = el('input', { id: 'suche', type: 'search', value: gesucht, placeholder: 'Zum Beispiel Haftpflicht', autocomplete: 'off', enterkeyhint: 'search', oninput: () => { gesucht = feld.value; suche(); } });
  const alles = el('div', null,
    el('nav', { class: 'unterlagen', 'aria-label': 'Unterlagen' }, sortiert(d).map((t) => el('a', { href: `#/nachschlagen/${t.nr}` }, el('b', null, t.titel),
      el('span', { class: 'neben' }, t.b.filter((b) => b[0] === 'h' && b[1] === 2).slice(0, 5).map((b) => pur(b[2]).replace(/ \(.*/, '')).join(', '))))),
    geraet(d, app));

  function suche() {
    const q = gesucht.trim().toLowerCase();
    alles.hidden = q.length > 1; treffer.hidden = !alles.hidden;
    if (treffer.hidden) return;
    const gruppen = sortiert(d).map((t) => ({ t, f: stellen(t, q) })).filter((g) => g.f.length);
    treffer.replaceChildren(...gruppen.length ? gruppen.map(({ t, f }) => el('section', null, el('h2', null, t.titel), f.slice(0, 5).map((s) => stelle(t, s, q)), f.length > 5 && aufklapp(`Weitere (${f.length - 5})`, f.slice(5).map((s) => stelle(t, s, q)))))
      : [el('p', null, `Nichts zu „${gesucht.trim()}“ gefunden.`)]);
  }
  suche();
  return seite([el('h1', null, 'Nach\u00adschlagen'), el('label', { class: 'nur-vorlesen', for: 'suche' }, 'Suche in allen Unterlagen'), el('div', { class: 'eingabe' }, feld)], [treffer, alles]);
}

const stelle = (t, s, q) => el('a', { class: 'treffer', href: `#/nachschlagen/${t.nr}/${s.ziel}` }, reich(kuerze(s.text, q), { suche: q, marken: false, verweise: false }), s.ueber && el('span', { class: 'neben' }, s.ueber));

function stellen(t, q) {
  const aus = [];
  let ueber = '', ziel = '';
  t.b.forEach((b, i) => {
    const nimm = (text, z = ziel) => text.toLowerCase().includes(q) && aus.push({ ueber, ziel: z, text });
    if (b[0] === 'h') { ueber = ''; ziel = `s${i}`; nimm(pur(b[2])); ueber = pur(b[2]); }
    else if (b[0] === 't') for (const z of b[2]) nimm(pur(z.filter((x) => x && x !== '–').join(', ')), /^B-\d+$/.test(z[0]) ? z[0] : ziel);
    else nimm(pur(b.at(-1)));
  });
  return ['07', '08', '09'].includes(t.nr) ? aus.reverse() : aus;
}
function kuerze(s, q, n = 150) {
  if (s.length <= n) return s;
  const i = Math.max(0, s.toLowerCase().indexOf(q) - 50);
  return (i ? '… ' : '') + s.slice(i, i + n).trim() + (i + n < s.length ? ' …' : '');
}

function geraet(d, app) {
  const wann = new Date(app.uebernommen()).toLocaleString('de-DE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  return el('section', null, el('h2', null, 'Datenstand'),
    el('p', null, `${tagMonat(d.stand)}, in der App seit ${wann} Uhr.`),
    el('div', { class: 'knoepfe' },
      el('button', { class: 'leise', onclick: async (e) => {
        e.target.disabled = true;
        const neu = await app.aktualisiere();
        e.target.disabled = false;
        melde(neu === null ? 'Gerade nicht erreichbar.' : neu ? 'Neuer Stand geladen.' : 'Du hast schon den neuesten Stand.');
      } }, 'Neuen Stand holen'),
      el('button', { class: 'leise', onclick: () => confirm('Schlüssel und Daten auf diesem Gerät löschen? Danach brauchst du wieder die Passphrase.') && app.abmelden() }, 'Gerät abmelden')));
}

// --- Eine Unterlage ----------------------------------------------------------------------------------
function unterlage(tab, ziel) {
  if (ziel) requestAnimationFrame(() => document.getElementById(ziel)?.scrollIntoView({ block: ziel[0] === 's' ? 'start' : 'center' }));
  return seite([el('p', { class: 'zurueck' }, el('a', { href: '#/nachschlagen' }, 'Alle Unterlagen')), el('h1', { class: 'lang' }, tab.titel)], el('article', { class: 'doc' }, bloecke(tab.b, ziel)));
}

/** Blöcke aus den Unterlagen. Breite Tabellen werden auf dem Handy zu Einträgen untereinander. */
function bloecke(liste, ziel) {
  const aus = [];
  let punkte = null;
  liste.forEach((b, i) => {
    if (b[0] === 'l' || b[0] === 'c') {
      const art = b[0] === 'c' ? 'haken' : 'punkte';
      if (!punkte?.classList.contains(art)) aus.push(punkte = el('ul', { class: art }));
      punkte.append(el('li', { class: b[0] === 'c' ? (b[1] ? 'ok' : null) : b[1] ? 'e1' : null }, b[0] === 'c' && el('span', { class: 'nur-vorlesen' }, b[1] ? 'Erledigt: ' : 'Offen: '), reich(b[2])));
      return;
    }
    punkte = null;
    if (b[0] === 'h') aus.push(el(b[1] <= 2 ? 'h2' : 'h3', { id: `s${i}` }, reich(b[2])));
    else if (b[0] === 'p') aus.push(el('p', null, reich(b[1])));
    else if (b[0] === 't') aus.push(tabelle(b[1], b[2], ziel));
  });
  return aus;
}
function tabelle(kopf, zeilen, ziel) {
  const istZahl = (x) => /^\**(ca\. )?[−+]?\d[\d.,]*( ?[€%])?\**$/.test(x ?? '');
  const nummern = kopf.map((k) => /^(Details|Verwendet in)$/.test(k)); // dort stehen nur Nummern von Unterlagen
  const zahlSpalte = kopf.map((_, i) => i > 0 && !nummern[i] && zeilen.filter((z) => istZahl(z[i])).length > zeilen.length / 2);
  return el('div', { class: 'tafel' + (kopf.length > 3 ? ' eintraege' : '') }, el('table', null,
    el('thead', null, el('tr', null, kopf.map((k, i) => el('th', { class: zahlSpalte[i] ? 'zahl' : null }, k)))),
    el('tbody', null, zeilen.map((z) => {
      const id = z[0]?.match(/^B-\d+$/)?.[0];
      return el('tr', { id, class: id && id === ziel ? 'ziel' : null }, z.map((x, i) => el('td', { 'data-k': kopf[i], class: [zahlSpalte[i] && istZahl(x) ? 'zahl' : '', !x || x === '–' ? 'leer' : ''].join(' ').trim() || null }, nummern[i] ? x.split(', ').flatMap((nr, j) => [j ? ', ' : '', verweis(nr)]) : reich(x))));
    }))));
}
