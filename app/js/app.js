import { el, sv, melde, blatt, tagKurz, istVerdeckt, verdecke, aufklapp } from './ui.js';
import { aufschliessen, oeffnen } from './krypto.js';
import { lies, merke, vergiss, hole } from './speicher.js';
import heute from './seiten/heute.js';
import vermoegen from './seiten/vermoegen.js';
import monat from './seiten/monat.js';
import prognose from './seiten/prognose.js';
import steuern from './seiten/steuern.js';
import nachschlagen from './seiten/nachschlagen.js';

const SEITEN = {
  heute: ['Heute', heute, 'M7 4h10v5l-5 4.5L7 9zM12 13.5V21'],
  vermoegen: ['Vermögen', vermoegen, 'M3 6h13M3 12h18M3 18h8'],
  monat: ['Monat', monat, 'M4 6h16v14H4zM4 10.5h16M8.5 3v5M15.5 3v5'],
  prognose: ['Prognose', prognose, 'M3 19c6 0 9-3 11-7s3.500-6 7-7M3 13.500h4'],
  steuern: ['Steuern', steuern, 'M14.500 6.500C14.500 5 13.500 4 12 4s-2.500 1-2.500 2.500C9.500 9.500 15 9.500 15 13c0 1.500-1 2.500-2.500 2.500M9.500 17.500C9.500 19 10.500 20 12 20s2.500-1 2.500-2.500C14.500 14.500 9 14.500 9 11c0-1.500 1-2.500 2.500-2.500'],
};
const ICONS = {
  auge: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400z',
  augeZu: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM4 20L20 4',
  lupe: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.300 15.300L20.500 20.500',
  mehr: 'M4 8h16M4 16h16M9 5.500v5M15 13.500v5',
};
const icon = (p) => sv('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' }, sv('path', { d: p }));

const buehne = document.getElementById('app');
let daten = null, umschlag = null, schluessel = null, letzterPfad = null;
const rollen = {};

const entpacke = async (u, k) => {
  const strom = new Blob([await oeffnen(u, k)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return JSON.parse(await new Response(strom).text());
};

// --- Anmelden ----------------------------------------------------------------------------------
function sperre(hinweis) {
  const feld = el('input', { type: 'password', id: 'passphrase', name: 'password', autocomplete: 'current-password', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', required: true });
  const knopf = el('button', { class: 'knopf' }, 'Öffnen'), status = el('p', { class: 'eilt', role: 'alert' }, hinweis);
  buehne.replaceChildren(el('main', { class: 'sperre' },
    el('div', { class: 'motiv', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'), el('b')),
    el('h1', null, 'Finanzberater'),
    el('form', { onsubmit: async (e) => {
      e.preventDefault();
      knopf.disabled = true; knopf.textContent = 'Wird geöffnet'; status.textContent = '';
      try {
        umschlag = await hole().catch(async (f) => (await lies('umschlag')) ?? Promise.reject(f));
      } catch { status.textContent = 'Die Daten sind gerade nicht erreichbar. Prüf die Verbindung und versuch es noch einmal.'; return frei(); }
      try {
        schluessel = await aufschliessen(umschlag.k, feld.value);
        daten = await entpacke(umschlag, schluessel);
      } catch { status.textContent = 'Diese Passphrase passt nicht. Groß- und Kleinschreibung und Bindestriche sind egal, die Buchstaben müssen stimmen.'; frei(); return feld.select(); }
      await merke('schluessel', schluessel); await merke('umschlag', umschlag);
      navigator.storage?.persist?.();
      zeichne();
      function frei() { knopf.disabled = false; knopf.textContent = 'Öffnen'; }
    } },
      el('input', { type: 'text', name: 'username', autocomplete: 'username', value: 'Finanzberater', hidden: true, readonly: true }),
      el('label', { class: 'feld', for: 'passphrase' }, 'Passphrase', feld), knopf, status),
    el('p', { class: 'notiz' }, 'Nur einmal pro Gerät. Deine Daten liegen verschlüsselt im Netz und werden erst hier lesbar.')));
}

// --- Gerüst und Wege -----------------------------------------------------------------------------
const pfad = () => { const [s, ...r] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/'); return { name: s in SEITEN || s === 'nachschlagen' ? s : 'heute', rest: r }; };

function zeichne({ behalte = false } = {}) {
  if (!daten) return;
  const { name, rest } = pfad(), seite = SEITEN[name]?.[1] ?? nachschlagen;
  if (!document.querySelector('.kopf')) geruest();
  document.querySelectorAll('.haupt a').forEach((a) => a.toggleAttribute('aria-current', a.dataset.seite === name));
  document.getElementById('lupe').toggleAttribute('aria-current', name === 'nachschlagen');
  document.getElementById('datum').textContent = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  if (letzterPfad && !behalte) rollen[letzterPfad] = scrollY;
  const haupt = document.querySelector('main');
  haupt.className = `seite seite-${name}`;
  let inhalt;
  try { inhalt = seite(daten, { pfad: rest }); } catch (e) {
    console.error(e);
    inhalt = [el('div', { class: 'breit' }, el('h1', { class: 'seitentitel' }, 'Diese Seite lässt sich nicht anzeigen'), el('p', null, 'Der Aufbau des Docs passt hier nicht zur App. Gib Claude diese Meldung: ', el('code', null, `${name}: ${e.message}`)))];
  }
  haupt.replaceChildren(...inhalt.flat(Infinity).filter(Boolean));
  document.title = `${SEITEN[name]?.[0] ?? 'Nachschlagen'} · Finanzberater`;
  const p = location.hash;
  if (!behalte && !rest[1]) scrollTo(0, letzterPfad === p ? scrollY : zurueck ? rollen[p] ?? 0 : 0);
  letzterPfad = p; zurueck = false;
}
let zurueck = false;
addEventListener('popstate', () => { zurueck = true; });
addEventListener('hashchange', () => zeichne());

function geruest() {
  const auge = el('button', { class: 'rund', onclick: () => { verdecke(!istVerdeckt()); setzeAuge(); zeichne({ behalte: true }); } });
  const setzeAuge = () => { auge.replaceChildren(icon(istVerdeckt() ? ICONS.augeZu : ICONS.auge)); auge.setAttribute('aria-label', istVerdeckt() ? 'Beträge zeigen' : 'Beträge verbergen'); auge.setAttribute('aria-pressed', istVerdeckt()); };
  setzeAuge();
  buehne.replaceChildren(
    el('div', { class: 'kopf' }, el('p', { id: 'datum' }), el('div', { class: 'werkzeuge' }, auge,
      el('a', { class: 'rund', id: 'lupe', href: '#/nachschlagen', 'aria-label': 'Nachschlagen' }, icon(ICONS.lupe)),
      el('button', { class: 'rund', 'aria-label': 'Daten und Gerät', onclick: menue }, icon(ICONS.mehr)))),
    el('main'),
    el('nav', { class: 'haupt', 'aria-label': 'Bereiche' }, Object.entries(SEITEN).map(([k, [t, , i]]) => el('a', { href: `#/${k}`, 'data-seite': k }, icon(i), el('span', null, t)))));
}

function menue() {
  const wann = new Date(umschlag.t).toLocaleString('de-DE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const b = blatt('Daten und Gerät',
    el('p', null, `Stand des Docs: ${tagKurz(daten.stand)}. In die App übernommen am ${wann} Uhr.`),
    el('button', { class: 'knopf', onclick: async (e) => {
      e.target.disabled = true;
      const neu = await aktualisiere();
      melde(neu === null ? 'Gerade nicht erreichbar.' : neu ? 'Neuer Stand geladen.' : 'Du hast schon den neuesten Stand.');
      b.close();
    } }, 'Nach neuem Stand sehen'),
    aufklapp('So kommen neue Zahlen in die App', el('p', null, 'Sag Claude im Projekt, was sich geändert hat, oder nutze „Neue Stände melden“ unter Vermögen. Claude trägt es ins Doc ein und schickt den neuen Stand hierher.')),
    aufklapp('Auf den Home-Bildschirm', el('p', null, 'iPhone: in Safari auf Teilen tippen, dann „Zum Home-Bildschirm“. Beim ersten Öffnen dort fragt die App noch einmal nach der Passphrase.')),
    aufklapp('Von diesem Gerät abmelden', el('p', null, 'Löscht Schlüssel und Daten auf diesem Gerät. Zum Öffnen brauchst du dann wieder die Passphrase.'),
      el('button', { class: 'knopf-rot', onclick: async () => { await vergiss('schluessel'); await vergiss('umschlag'); daten = schluessel = umschlag = null; b.close(); sperre(); } }, 'Abmelden')));
}

// --- Daten ------------------------------------------------------------------------------------------
/** true = neuer Stand, false = nichts Neues, null = nicht erreichbar */
async function aktualisiere() {
  let u;
  try { u = await hole(); } catch { return null; }
  if (umschlag && u.t <= umschlag.t) return false;
  try {
    const neu = await entpacke(u, schluessel);
    daten = neu; umschlag = u;
    await merke('umschlag', u);
    zeichne({ behalte: true });
    return true;
  } catch { // Schlüssel wurde gewechselt
    await vergiss('schluessel');
    daten = schluessel = null;
    sperre('Die Passphrase wurde geändert. Gib bitte die neue ein.');
    return true;
  }
}

async function start() {
  [schluessel, umschlag] = await Promise.all([lies('schluessel'), lies('umschlag')]);
  if (schluessel && umschlag) {
    try { daten = await entpacke(umschlag, schluessel); } catch { daten = null; }
  }
  if (!daten) return sperre();
  zeichne();
  aktualisiere();
}
let zuletzt = Date.now(), tag = new Date().getDate();
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !daten) return;
  if (new Date().getDate() !== tag) { tag = new Date().getDate(); zeichne({ behalte: true }); }
  if (Date.now() - zuletzt > 5 * 60e3) { zuletzt = Date.now(); aktualisiere(); }
});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
start();
