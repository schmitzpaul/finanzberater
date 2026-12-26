// Liest einen Word-Export (.docx) ohne Fremdpakete und zerlegt ihn in einfache Blöcke:
//   {a:'h', e:1..3, t}                Überschrift
//   {a:'p', t}                        Absatz (**fett** bleibt als Markierung erhalten)
//   {a:'l', e:0.., t, h?:true|false}  Listenpunkt, h = Häkchen gesetzt/offen
//   {a:'t', k:[…], z:[[…],…]}         Tabelle mit Kopf und Zeilen
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';

function ausZip(puffer, name) {
  let ende = puffer.length - 22;
  while (ende >= 0 && puffer.readUInt32LE(ende) !== 0x06054b50) ende--;
  if (ende < 0) throw new Error('Keine gültige .docx-Datei.');
  let p = puffer.readUInt32LE(ende + 16);
  for (let i = puffer.readUInt16LE(ende + 10); i > 0; i--) {
    const verfahren = puffer.readUInt16LE(p + 10);
    const groesse = puffer.readUInt32LE(p + 20);
    const nl = puffer.readUInt16LE(p + 28), el = puffer.readUInt16LE(p + 30), kl = puffer.readUInt16LE(p + 32);
    if (puffer.toString('utf8', p + 46, p + 46 + nl) === name) {
      const k = puffer.readUInt32LE(p + 42);
      const start = k + 30 + puffer.readUInt16LE(k + 26) + puffer.readUInt16LE(k + 28);
      const roh = puffer.subarray(start, start + groesse);
      return (verfahren === 0 ? roh : inflateRawSync(roh)).toString('utf8');
    }
    p += 46 + nl + el + kl;
  }
  throw new Error(`${name} fehlt im Export.`);
}

const zeichen = (s) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&');

function absatz(xml) {
  let text = '', fett = false;
  const setze = (f) => { if (f !== fett) { text += '**'; fett = f; } };
  for (const [, lauf] of xml.matchAll(/<w:r[ >](.*?)<\/w:r>/gs)) {
    const f = /<w:b\/>|<w:b w:val="(?:1|true)"\/>/.test(lauf);
    for (const m of lauf.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>|<w:(tab|br)\b[^>]*\/>/g)) {
      const s = m[2] ? ' ' : zeichen(m[1]);
      if (!s) continue;
      if (s.trim()) setze(f);
      text += s;
    }
  }
  setze(false);
  return text.replace(/\*\*(\s*)\*\*/g, '$1').replace(/[ \t]+/g, ' ').trim();
}

export function bloecke(datei) {
  const xml = ausZip(readFileSync(datei), 'word/document.xml');
  const koerper = xml.slice(xml.indexOf('<w:body>') + 8, xml.lastIndexOf('</w:body>'));
  const aus = [];
  for (const [b] of koerper.matchAll(/<w:tbl>.*?<\/w:tbl>|<w:p[ >].*?<\/w:p>/gs)) {
    if (b.startsWith('<w:tbl>')) {
      const zeilen = [...b.matchAll(/<w:tr[ >].*?<\/w:tr>/gs)].map(([r]) =>
        [...r.matchAll(/<w:tc>.*?<\/w:tc>/gs)].map(([c]) =>
          [...c.matchAll(/<w:p[ >].*?<\/w:p>/gs)].map(([p]) => absatz(p)).filter(Boolean).join('\n')));
      const k = zeilen.shift().map((s) => s.replaceAll('**', ''));
      aus.push({ a: 't', k, z: zeilen });
      continue;
    }
    const t = absatz(b);
    if (!t) continue;
    const stil = b.match(/<w:pStyle w:val="Heading(\d)"/);
    const liste = b.match(/<w:ilvl w:val="(\d+)"/);
    if (stil) aus.push({ a: 'h', e: +stil[1], t: t.replaceAll('**', '') });
    else if (liste) {
      const h = t.match(/^(?:\*\*)?([☑☒☐])\s*/);
      aus.push(h ? { a: 'l', e: +liste[1], t: t.slice(h[0].length), h: h[1] !== '☐' } : { a: 'l', e: +liste[1], t });
    } else aus.push({ a: 'p', t });
  }
  return aus;
}
