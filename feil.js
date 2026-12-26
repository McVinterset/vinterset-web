// Feilrapporter til Sentry (vinterset-as/nettsider), uten bibliotek og informasjonskapsler. Lastes først, så tidlige feil også fanges.
// Bare den publiserte siden rapporterer. En DSN er offentlig: den kan bare sende inn rapporter, ikke lese dem.
// Sendes: feilen, hvor i koden den skjedde og hvilken side. Aldri det som står etter «?» og «#» i adressen.
(function () {
  var VERT = 'vinterset.no';
  var NOKKEL = 'fff0c627e224b31d6ed54d40c211a5de';
  var ADRESSE = 'https://o4512588441976832.ingest.de.sentry.io/api/4512668522643536/envelope/';
  if (location.hostname !== VERT || navigator.webdriver) return;
  var igjen = 5; // en feil i løkke skal ikke sende uendelig mange rapporter
  function rens(s) { return String(s).replace(/[?#]\S*/g, '').slice(0, 500); }
  function meld(type, tekst, fil, linje, kolonne) {
    if (igjen-- <= 0) return;
    var id = '';
    while (id.length < 32) id += Math.floor(Math.random() * 16).toString(16);
    var feil = { type: type, value: rens(tekst) };
    if (fil) feil.stacktrace = { frames: [{ filename: rens(fil), lineno: linje || undefined, colno: kolonne || undefined, in_app: true }] };
    var hendelse = {
      event_id: id, timestamp: Date.now() / 1000, platform: 'javascript', level: 'error', environment: 'production',
      tags: { nettsted: VERT }, request: { url: location.origin + location.pathname }, exception: { values: [feil] },
      // «never»: Sentry skal ikke lagre IP-adressen rapporten kom fra
      sdk: { name: 'vinterset.nettside', version: '1.0.0', settings: { infer_ip: 'never' } }
    };
    var konvolutt = [{ event_id: id, sdk: hendelse.sdk }, { type: 'event' }, hendelse].map(function (d) { return JSON.stringify(d); }).join('\n');
    fetch(ADRESSE + '?sentry_version=7&sentry_key=' + NOKKEL, { method: 'POST', body: konvolutt, keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(function () {});
  }
  addEventListener('error', function (e) {
    if (!e.message) return;
    meld((e.error && e.error.name) || 'Error', e.message, e.filename, e.lineno, e.colno);
  });
  addEventListener('unhandledrejection', function (e) {
    var g = e.reason;
    meld((g && g.name) || 'UnhandledRejection', (g && g.message) || g);
  });
})();
