// Kjører feil.js i en liksom-nettleser og ser på det som ville blitt sendt til Sentry.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const ROT = join(import.meta.dirname, '..');
const VERT = 'vinterset.no';

function nettleser(hostname, webdriver = false) {
  const lyttere = {}, sendt = [];
  runInNewContext(readFileSync(join(ROT, 'feil.js'), 'utf8'), {
    location: { hostname, origin: `https://${hostname}`, pathname: '/side/', search: '?hemmelig' },
    navigator: { webdriver },
    addEventListener: (navn, f) => { lyttere[navn] = f; },
    fetch: (url, valg) => { sendt.push({ url, valg }); return Promise.resolve(); },
  });
  return { lyttere, sendt };
}

test('melder feil uten det som står etter ? og # i adresser', () => {
  const { lyttere, sendt } = nettleser(VERT);
  lyttere.error({ message: `Feil på https://${VERT}/a?kode=hemmelig`, error: new TypeError('x'), filename: `https://${VERT}/a.js?hemmelig`, lineno: 3, colno: 7 });
  const hendelse = JSON.parse(sendt[0].valg.body.split('\n')[2]);
  assert.equal(hendelse.exception.values[0].type, 'TypeError');
  assert.equal(hendelse.exception.values[0].stacktrace.frames[0].lineno, 3);
  assert.equal(hendelse.sdk.settings.infer_ip, 'never');
  assert.ok(!sendt[0].valg.body.includes('hemmelig'));
});

test('melder avviste løfter, men høyst fem rapporter per sidevisning', () => {
  const { lyttere, sendt } = nettleser(VERT);
  for (let i = 0; i < 20; i++) lyttere.unhandledrejection({ reason: new Error('nei') });
  assert.equal(sendt.length, 5);
});

test('er stille lokalt og for roboter', () => {
  assert.deepEqual(nettleser('localhost').lyttere, {});
  assert.deepEqual(nettleser(VERT, true).lyttere, {});
});

test('alle sidene laster feil.js før andre skript', () => {
  for (const f of readdirSync(ROT, { recursive: true }).map(String).filter((f) => f.endsWith('.html') && !/^(\.git|node_modules)/.test(f)))
    assert.match(readFileSync(join(ROT, f), 'utf8').match(/<script[^>]*>/)?.[0] ?? '', /src="\/feil\.js"/, f);
});
