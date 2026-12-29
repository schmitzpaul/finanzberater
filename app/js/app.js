import { el, sv, istVerdeckt, verdecke, merkeTitel } from './ui.js';
import { aufschliessen, oeffnen } from './krypto.js';
import { lies, merke, vergiss, hole } from './speicher.js';
import heute from './seiten/heute.js';
import vermoegen from './seiten/vermoegen.js';
import nachschlagen from './seiten/nachschlagen.js';

const SEITEN = { heute: ['Heute', heute], vermoegen: ['Vermögen', vermoegen], nachschlagen: ['Nachschlagen', nachschlagen] };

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
  const knopf = el('button', { class: 'knopf' }, 'Öffnen'), status = el('p', { role: 'alert' }, hinweis);
  buehne.replaceChildren(el('main', { class: 'sperre' },
    el('h1', null, 'Finanzen'),
    el('form', { onsubmit: async (e) => {
      e.preventDefault();
      knopf.disabled = true; knopf.textContent = 'Wird geöffnet'; status.textContent = '';
      try {
        umschlag = await hole().catch(async (f) => (await lies('umschlag')) ?? Promise.reject(f));
      } catch { status.textContent = 'Die Daten sind gerade nicht erreichbar. Prüf die Verbindung und versuch es noch einmal.'; return frei(); }
      try {
        schluessel = await aufschliessen(umschlag.k, feld.value);
        daten = await entpacke(umschlag, schluessel); merkeTitel(daten.tabs);
      } catch { status.textContent = 'Diese Passphrase passt nicht. Groß- und Kleinschreibung und Bindestriche sind egal, die Buchstaben müssen stimmen.'; frei(); return feld.select(); }
      await merke('schluessel', schluessel); await merke('umschlag', umschlag);
      navigator.storage?.persist?.();
      zeichne();
      function frei() { knopf.disabled = false; knopf.textContent = 'Öffnen'; }
    } },
      el('input', { type: 'text', name: 'username', autocomplete: 'username', value: 'Finanzberater', hidden: true, readonly: true }),
      el('label', { class: 'feld', for: 'passphrase' }, 'Passphrase', feld), knopf, status),
    el('p', null, 'Nur einmal pro Gerät. Die Daten werden erst hier lesbar.')));
}

// --- Gerüst und Wege -----------------------------------------------------------------------------
const pfad = () => { const [s, ...r] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/'); return { name: s in SEITEN ? s : 'heute', rest: r }; };

function zeichne({ behalte = false } = {}) {
  if (!daten) return;
  const { name, rest } = pfad();
  if (!document.querySelector('.wege')) geruest();
  document.querySelectorAll('.wege a').forEach((a) => a.dataset.seite === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (letzterPfad && !behalte) rollen[letzterPfad] = scrollY;
  let inhalt;
  try { inhalt = SEITEN[name][1](daten, { pfad: rest, app: { aktualisiere, abmelden, uebernommen: () => umschlag.t } }); } catch (e) {
    console.error(e);
    inhalt = [el('div', { class: 'antwort' }, el('h1', { class: 'lang' }, 'Diese Seite lässt sich nicht anzeigen'), el('p', null, 'Die Daten passen hier nicht zur App. Gib Claude diese Meldung: ', `${name}: ${e.message}`))];
  }
  document.querySelector('main').replaceChildren(...inhalt);
  document.querySelector('.antwort').prepend(el('div', { class: 'kopf' }, new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()), auge()));
  document.title = `${SEITEN[name][0]} · Finanzen`;
  const p = location.hash;
  if (!behalte && !rest[1]) scrollTo(0, letzterPfad === p ? scrollY : zurueck ? rollen[p] ?? 0 : 0);
  letzterPfad = p; zurueck = false;
}
let zurueck = false;
addEventListener('popstate', () => { zurueck = true; });
addEventListener('hashchange', () => zeichne());

const geruest = () => buehne.replaceChildren(el('main'),
  el('nav', { class: 'wege', 'aria-label': 'Bereiche' }, Object.entries(SEITEN).map(([k, [t]]) => el('a', { href: `#/${k}`, 'data-seite': k }, t))));

const auge = () => el('button', { id: 'auge', 'aria-label': 'Beträge verbergen', 'aria-pressed': String(istVerdeckt()), onclick: () => { verdecke(!istVerdeckt()); zeichne({ behalte: true }); document.getElementById('auge').focus({ preventScroll: true }); } },
  sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, sv('path', { d: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z' }), sv('path', { d: istVerdeckt() ? 'M4 20L20 4' : 'M12 9.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400z' })));

// --- Daten ------------------------------------------------------------------------------------------
/** true = neuer Stand, false = nichts Neues, null = nicht erreichbar */
async function aktualisiere() {
  let u;
  try { u = await hole(); } catch { return null; }
  if (umschlag && u.t <= umschlag.t) return false;
  try {
    const neu = await entpacke(u, schluessel);
    daten = neu; umschlag = u; merkeTitel(daten.tabs);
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

async function abmelden() {
  await vergiss('schluessel'); await vergiss('umschlag');
  daten = schluessel = umschlag = null;
  sperre();
}

async function start() {
  [schluessel, umschlag] = await Promise.all([lies('schluessel'), lies('umschlag')]);
  if (schluessel && umschlag) {
    try { daten = await entpacke(umschlag, schluessel); merkeTitel(daten.tabs); } catch { daten = null; }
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
