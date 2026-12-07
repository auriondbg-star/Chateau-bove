// Vérifie la fonction « airbnb » sans réseau. Usage : node --experimental-strip-types tools/tests/tester-airbnb.mjs
import * as A from '../supabase/airbnb.ts';
let ok = 0, ko = 0; const t = (nom, c) => { c ? ok++ : (ko++, console.log('ÉCHEC', nom)); };
const ICAL = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nDTEND;VALUE=DATE:20991228\r\nDTSTART;VALUE=DATE:20991226\r\nUID:abc@airbnb.com\r\nSUMMARY:Reserved\r\nDESCRIPTION:Reservation URL: https://www.airbnb.fr/hosting/reservations/details/HM\r\n X\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTEND;VALUE=DATE:20991231\r\nDTSTART;VALUE=DATE:20991230\r\nUID:x@airbnb.com\r\nSUMMARY:Airbnb (Not available)\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n';
const L = A.lireIcal(ICAL);
t('lecture : seule la réservation est gardée', L.length === 1 && L[0].a === '2099-12-26' && L[0].b === '2099-12-28');
t('lien Airbnb reconnu', A.lienValide('https://www.airbnb.fr/calendar/ical/1289764032217506196.ics?s=abc123'));
t('autre lien refusé', !A.lienValide('https://evil.example/calendar/ical/1.ics') && !A.lienValide('http://www.airbnb.fr/calendar/ical/1.ics'));
const ex = A.ecrireIcal('gite', ['2099-01-03', '2099-01-01', '2099-01-02', '2099-01-10']);
t('export : 2 séjours regroupés', (ex.match(/BEGIN:VEVENT/g) || []).length === 2 && ex.includes('DTSTART;VALUE=DATE:20990101') && ex.includes('DTEND;VALUE=DATE:20990104') && ex.includes('DTEND;VALUE=DATE:20990111'));
t('export : relu par la lecture (si « Reserved »)', A.lireIcal(ex.replace(/Réservé \(site du château\)/g, 'Reserved')).length === 2);
// import complet avec fausse base
const etat = { appli: { airbnb: { appart: 'https://www.airbnb.fr/calendar/ical/1289764032217506196.ics?s=k' } }, occupation: { event: [], gite: [['2099-05-01', { type: 'conf', kind: 'gite', show: true }]], appart: [['2099-12-01', { type: 'man', kind: 'appart', show: true }], ['2099-11-01', { type: 'airbnb', kind: 'appart', show: true }]] } };
A.setEnv((k) => ({ SUPABASE_URL: 'https://sb.test', SUPABASE_SERVICE_ROLE_KEY: 'srv' })[k]);
A.setFetch(async (url, init = {}) => {
  url = String(url);
  if (url.startsWith('https://www.airbnb.fr/')) return new Response(ICAL);
  const u = new URL(url), tbl = u.pathname.split('/').pop();
  if (tbl === 'etat') { if (init.method === 'POST') { const b = JSON.parse(init.body); etat[b.cle] = b.valeur; return new Response(''); } const c = u.searchParams.get('cle').slice(3); return new Response(JSON.stringify(etat[c] ? [{ valeur: etat[c] }] : [])); }
  if (tbl === 'reglages') return new Response(JSON.stringify([{ valeur: 'K' }]));
  if (tbl === 'demandes') return new Response(JSON.stringify([{ data: { date: '2099-02-01', depart: '2099-02-03' } }]));
  return new Response('[]');
});
const r = await A.importer();
t('import : 1 séjour appartement', r.appart === 1 && r.gite === 0);
const ap = etat.occupation.appart.map((x) => x[0]);
t('occupation : nuits Airbnb ajoutées, ancienne retirée, blocage gardé', ap.join() === '2099-12-01,2099-12-26,2099-12-27');
t('occupation : maison intacte', etat.occupation.gite.length === 1);
const g = await A.traiter(new Request('https://f/airbnb?logement=gite&cle=K'));
const gt = await g.text();
t('export avec la bonne clé', g.status === 200 && gt.includes('DTSTART;VALUE=DATE:20990201') && gt.includes('DTEND;VALUE=DATE:20990203'));
t('export avec une mauvaise clé refusé', (await A.traiter(new Request('https://f/airbnb?logement=gite&cle=X'))).status === 403);
t('import sans clé refusé', (await A.traiter(new Request('https://f/airbnb', { method: 'POST', body: '{"action":"importer"}' }))).status === 401);
t('import avec la clé du script', (await A.traiter(new Request('https://f/airbnb', { method: 'POST', body: '{"action":"importer","cle":"K"}' }))).status === 200);
console.log(ok + ' réussi(s), ' + ko + ' échec(s)'); process.exit(ko ? 1 : 0);
