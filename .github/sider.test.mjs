// Sjekker alle HTML-sidene uten nettverk: interne lenker og filer finnes, ankere treffer, og hver side har det den trenger.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { test } from 'node:test';

const ROT = join(import.meta.dirname, '..');
const sider = readdirSync(ROT, { recursive: true }).map(String).filter((f) => f.endsWith('.html') && !/^(\.git|node_modules)/.test(f));
const utenKommentarer = (f) => readFileSync(f, 'utf8').replace(/<!--[\s\S]*?-->/g, '');

/** Filen en intern adresse peker på, eller null for eksterne adresser. */
function fil(adresse, side) {
  const sti = decodeURIComponent(adresse.split(/[?#]/)[0]);
  if (!sti) return side;
  const f = join(sti.startsWith('/') ? ROT : dirname(side), sti);
  return existsSync(f) && statSync(f).isDirectory() ? join(f, 'index.html') : f;
}

test('det finnes sider å sjekke', () => assert.ok(sider.length > 0));

for (const navn of sider) {
  const side = join(ROT, navn);
  const html = utenKommentarer(side);

  test(`${navn}: har språk, tittel og visning for mobil`, () => {
    assert.match(html, /^\s*<!doctype html>/i);
    assert.match(html, /<html[^>]*\slang="[a-z-]+"/i);
    assert.match(html, /<title>[^<]+<\/title>/i);
    assert.match(html, /<meta[^>]*name="viewport"/i);
  });

  test(`${navn}: ingen id er brukt to ganger`, () => {
    const ider = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(ider.filter((x, i) => ider.indexOf(x) !== i), []);
  });

  test(`${navn}: interne lenker, filer og ankere finnes`, () => {
    const feil = [];
    for (const [, adresse] of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
      if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(adresse) || adresse === '#' || adresse === '#top') continue;
      const mal = fil(adresse, side);
      if (!existsSync(mal)) { feil.push(`${adresse}: finner ikke ${relative(ROT, mal)}`); continue; }
      const anker = adresse.split('#')[1];
      if (anker && mal.endsWith('.html') && !utenKommentarer(mal).includes(`id="${anker}"`)) feil.push(`${adresse}: ankeret finnes ikke`);
    }
    assert.deepEqual(feil, []);
  });
}
