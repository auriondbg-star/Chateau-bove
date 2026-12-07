// Vérifie la fonction « notifier » sans réseau : chiffrement Web Push déchiffré par une autre méthode (node:crypto),
// signature VAPID vérifiée, et parcours « nouvelle demande » avec une fausse base.
// Usage : node --experimental-strip-types tools/tests/tester-notifier.mjs
import * as N from '../supabase/notifier.ts';
import nc from 'node:crypto';
let ok = 0, ko = 0; const t = (nom, c) => { c ? ok++ : (ko++, console.log('ÉCHEC', nom)); };

// 1. chiffrement : le « navigateur » (node:crypto) doit retrouver le texte
const ua = nc.createECDH('prime256v1'); ua.generateKeys();
const auth = nc.randomBytes(16);
const p256dh = N.b64u(new Uint8Array(ua.getPublicKey())), authS = N.b64u(new Uint8Array(auth));
const texte = JSON.stringify({ titre: 'Nouvelle demande : Mariage', texte: 'Claire et Thomas · 19 juin 2027 · éàü' });
const corps = Buffer.from(await N.chiffrer(texte, p256dh, authS));
const salt = corps.subarray(0, 16), rs = corps.readUInt32BE(16), idlen = corps[20], asPub = corps.subarray(21, 21 + idlen), ct = corps.subarray(21 + idlen);
t('en-tête : taille des blocs 4096', rs === 4096); t('en-tête : clé de 65 octets', idlen === 65);
const partage = ua.computeSecret(asPub);
const ikm = Buffer.from(nc.hkdfSync('sha256', partage, auth, Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), asPub]), 32));
const cek = Buffer.from(nc.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
const nonce = Buffer.from(nc.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
const dec = nc.createDecipheriv('aes-128-gcm', cek, nonce); dec.setAuthTag(ct.subarray(ct.length - 16));
const clair = Buffer.concat([dec.update(ct.subarray(0, ct.length - 16)), dec.final()]);
t('déchiffré : délimiteur final 0x02', clair[clair.length - 1] === 2);
t('déchiffré : texte identique', clair.subarray(0, clair.length - 1).toString() === texte);

// 2. signature VAPID vérifiable avec la clé publique
const c = await N.nouvellesCles();
const h = await N.enteteVapid('https://web.push.apple.com/abc', c, 'mailto:chateaudelabove@gmail.com');
const m = h.match(/^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/);
t('VAPID : format', !!m && m[4] === c.publique);
const charge = JSON.parse(Buffer.from(m[2], 'base64url').toString());
t('VAPID : audience = origine', charge.aud === 'https://web.push.apple.com' && charge.sub.startsWith('mailto:'));
const pub = nc.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: c.jwk.x, y: c.jwk.y }, format: 'jwk' });
t('VAPID : signature valide', nc.verify('sha256', Buffer.from(m[1] + '.' + m[2]), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(m[3], 'base64url')));
t('VAPID : clé publique = 65 octets', N.deb64u(c.publique).length === 65);

// 3. textes
const md = N.messageDemande({ type: 'gite', noms: 'Famille Test', date: '2026-12-11', depart: '2026-12-13', invites: '9 voyageurs', statut: 'nouvelle' }, 'x1');
t('message logement', md.type === 'logements' && md.texte.includes('du 11 déc. 2026 au 13 déc. 2026') && md.url === '/appli#demandes/x1');
t('message payé', N.messageDemande({ type: 'appart', paiement: { etat: 'payé' } }, 'y').type === 'paiements');

// 4. parcours « nouvelle demande » avec une fausse base : 1 envoi, puis 0 (pas de doublon), abonné désabonné ignoré
const envoyes = [], deja = new Set();
const base = {
  demandes: [{ id: 'd1', data: { type: 'mariage', noms: 'Claire et Thomas', date: '2027-06-19', statut: 'nouvelle' }, created_at: new Date().toISOString() }],
  equipe: [{ email: 'a@x.fr' }, { email: 'b@x.fr' }],
  abonnements: [
    { endpoint: 'https://push.example/1', email: 'a@x.fr', abo: { endpoint: 'https://push.example/1', keys: { p256dh, auth: authS } }, prefs: {} },
    { endpoint: 'https://push.example/2', email: 'b@x.fr', abo: { endpoint: 'https://push.example/2', keys: { p256dh, auth: authS } }, prefs: { demandes: false } },
    { endpoint: 'https://push.example/3', email: 'ancien@x.fr', abo: { endpoint: 'https://push.example/3', keys: { p256dh, auth: authS } }, prefs: {} }],
  reglages: [],
};
N.setEnv((k) => ({ SUPABASE_URL: 'https://sb.test', SUPABASE_SERVICE_ROLE_KEY: 'srv' })[k]);
N.setFetch(async (url, init = {}) => {
  url = String(url);
  if (url.startsWith('https://push.example/')) { envoyes.push(url); return new Response('', { status: 201 }); }
  const u = new URL(url), tbl = u.pathname.split('/').pop(), meth = init.method || 'GET';
  const rep = (o) => new Response(JSON.stringify(o), { status: 200 });
  if (tbl === 'reglages') { if (meth === 'POST') { const b = JSON.parse(init.body); if (!base.reglages.some((r) => r.cle === b.cle)) base.reglages.push(b); return rep(null); } return rep(base.reglages.filter((r) => r.cle === u.searchParams.get('cle').slice(3))); }
  if (tbl === 'notifs_envoyees') { const b = JSON.parse(init.body); if (deja.has(b.cle)) return rep([]); deja.add(b.cle); return rep([b]); }
  if (tbl === 'demandes') return rep(base.demandes.filter((d) => d.id === u.searchParams.get('id').slice(3)));
  return rep(base[tbl]);
});
const appel = async (b) => (await N.traiter(new Request('https://f/notifier', { method: 'POST', body: JSON.stringify(b) }))).json();
t('clé publique fournie', !!(await appel({ action: 'cle' })).cle);
const r1 = await appel({ action: 'demande', id: 'd1' });
t('nouvelle demande : 1 appareil prévenu', r1.envoye === 1 && envoyes.length === 1 && envoyes[0].endsWith('/1'));
const r2 = await appel({ action: 'demande', id: 'd1' });
t('pas de doublon', r2.envoye === 0 && envoyes.length === 1);
t('demande inconnue', (await appel({ action: 'demande', id: 'zz' })).envoye === 0);
t('test sans connexion refusé', (await N.traiter(new Request('https://f', { method: 'POST', body: '{"action":"test"}' }))).status === 401);
t('rappels sans clé refusés', (await N.traiter(new Request('https://f', { method: 'POST', body: '{"action":"rappels","cle":"x"}' }))).status === 403);
console.log(ok + ' réussi(s), ' + ko + ' échec(s)');
process.exit(ko ? 1 : 0);
