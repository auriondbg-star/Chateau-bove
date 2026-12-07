// Fonction Supabase « notifier » : notifications sur les appareils de l'équipe (appli La Bôve).
// À coller dans Supabase › Edge Functions › nom « notifier », « Verify JWT » désactivé (voir tools/supabase/INSTALLATION-APPLI.md).
// Aucun secret dans ce fichier : les clés de notification sont créées toutes seules au premier appel
// et gardées dans la table privée « reglages » (personne ne peut la lire depuis le site).
//
// Usages :
//   {action:'cle'}                         -> clé publique, pour qu'un appareil s'abonne
//   {action:'demande', id}                 -> nouvelle demande du site (ou séjour payé)  [appelé par le site]
//   {action:'avis', jeton}                 -> un client vient de laisser son avis         [appelé par le site]
//   {action:'test'}                        -> notification d'essai sur ses propres appareils  [équipe connectée]
//   {action:'evenement', type, titre, texte, url, cle, pour}  -> tournage, tâche…        [équipe connectée]
//   {action:'rappels', cle}                -> rappels de la veille (appelé chaque soir par Supabase, facultatif)

type Env = (k: string) => string | undefined;
// deno-lint-ignore no-explicit-any
const g: any = globalThis;
let env: Env = (k) => (g.Deno ? g.Deno.env.get(k) : undefined);
export function setEnv(e: Env) { env = e; }
let fetcher: typeof fetch = (...a) => fetch(...a);
export function setFetch(f: typeof fetch) { fetcher = f; }

// ---------- base Supabase (accès serveur) ----------
const SB_URL = () => env('SUPABASE_URL') || '';
const SB_KEY = () => env('SUPABASE_SERVICE_ROLE_KEY') || env('SUPABASE_SECRET_KEY') || '';
function sbHeaders(extra: Record<string, string> = {}) {
  const k = SB_KEY(); const h: Record<string, string> = { apikey: k, 'Content-Type': 'application/json', ...extra };
  if (k.startsWith('eyJ')) h.Authorization = 'Bearer ' + k;
  return h;
}
async function sb(path: string, init: RequestInit = {}) {
  const r = await fetcher(SB_URL() + '/rest/v1/' + path, { ...init, headers: sbHeaders((init.headers as Record<string, string>) || {}) });
  if (!r.ok) throw new Error('Base : ' + r.status + ' ' + (await r.text()));
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const q = encodeURIComponent;

// ---------- outils ----------
const enc = (s: string) => new TextEncoder().encode(s);
export const b64u = (b: Uint8Array) => { let s = ''; b.forEach((x) => { s += String.fromCharCode(x); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const deb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function hmac(key: Uint8Array, data: Uint8Array) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

// ---------- clés de notification (VAPID), créées une seule fois ----------
type Cles = { publique: string; jwk: JsonWebKey };
export async function nouvellesCles(): Promise<Cles> {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
  return { publique: b64u(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey))), jwk: await crypto.subtle.exportKey('jwk', kp.privateKey) };
}
async function cles(): Promise<Cles> {
  const lire = async () => { const r = await sb("reglages?select=valeur&cle=eq.vapid"); return r[0] ? JSON.parse(r[0].valeur) as Cles : null; };
  const c = await lire(); if (c) return c;
  await sb('reglages', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ cle: 'vapid', valeur: JSON.stringify(await nouvellesCles()) }) });
  return (await lire())!;
}
export async function enteteVapid(endpoint: string, c: Cles, sujet: string, maintenant = Date.now()) {
  const h = b64u(enc(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const p = b64u(enc(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(maintenant / 1000) + 12 * 3600, sub: sujet })));
  const k = await crypto.subtle.importKey('jwk', { ...c.jwk, key_ops: ['sign'] }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc(h + '.' + p)));
  return 'vapid t=' + h + '.' + p + '.' + b64u(sig) + ', k=' + c.publique;
}

// ---------- chiffrement du message (norme Web Push, RFC 8291, « aes128gcm ») ----------
export async function chiffrer(texte: string, p256dh: string, auth: string, sel?: Uint8Array, local?: CryptoKeyPair) {
  const ua = deb64u(p256dh), secret = deb64u(auth);
  const kp = local || await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const partage = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, kp.privateKey, 256));
  const ikm = await hmac(await hmac(secret, partage), cat(enc('WebPush: info\0'), ua, asPub, new Uint8Array([1])));
  const salt = sel || crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(enc('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(enc('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, cat(enc(texte), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([asPub.length]), asPub, ct);
}

// ---------- envoi ----------
type Message = { titre: string; texte: string; url: string; tag?: string };
type Abo = { endpoint: string; email: string; abo: { endpoint: string; keys: { p256dh: string; auth: string } }; prefs: Record<string, boolean> };
const court = (s: unknown, n: number) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
async function envoyer(abos: Abo[], m: Message) {
  if (!abos.length) return 0;
  const c = await cles(); let n = 0;
  const charge = JSON.stringify({ titre: court(m.titre, 120), texte: court(m.texte, 300), url: m.url.startsWith('/') ? m.url : '/appli', tag: m.tag || '' });
  await Promise.all(abos.map(async (a) => {
    try {
      const corps = await chiffrer(charge, a.abo.keys.p256dh, a.abo.keys.auth);
      const r = await fetcher(a.endpoint, { method: 'POST', body: corps, headers: {
        Authorization: await enteteVapid(a.endpoint, c, 'mailto:chateaudelabove@gmail.com'),
        'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high' } });
      if (r.status === 404 || r.status === 410) await sb('abonnements?endpoint=eq.' + q(a.endpoint), { method: 'DELETE' });
      else if (r.ok) n++;
    } catch (_) { /* un appareil injoignable ne bloque pas les autres */ }
  }));
  return n;
}
// abonnés de l'équipe qui veulent ce type de notification
async function abonnes(type: string, filtre: (a: Abo) => boolean = () => true): Promise<Abo[]> {
  const equipe = new Set(((await sb('equipe?select=email')) as { email: string }[]).map((e) => e.email));
  return ((await sb('abonnements?select=endpoint,email,abo,prefs')) as Abo[])
    .filter((a) => equipe.has(a.email) && (a.prefs || {})[type] !== false && filtre(a));
}
// une même notification n'est jamais envoyée deux fois
async function premiereFois(cle: string) {
  const r = await sb('notifs_envoyees', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify({ cle: cle.slice(0, 200) }) });
  return Array.isArray(r) && r.length > 0;
}

// ---------- textes ----------
const TYPES: Record<string, string> = { mariage: 'Mariage', seminaire: 'Séminaire', visite: 'Demande de visite', gite: 'Séjour à la maison', appart: "Séjour à l'appartement" };
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const jourTxt = (k: string) => { const [y, m, d] = k.split('-').map(Number); return d + ' ' + MOIS[m - 1] + ' ' + y; };
export function messageDemande(d: Record<string, any>, id: string): Message & { type: string } {
  const paye = d.paiement && d.paiement.etat === 'payé';
  const lodg = d.type === 'gite' || d.type === 'appart';
  const quand = lodg && d.date && d.depart ? 'du ' + jourTxt(d.date) + ' au ' + jourTxt(d.depart)
    : Array.isArray(d.dates) && d.dates.length ? jourTxt([...d.dates].sort()[0]) : d.date ? jourTxt(d.date) : 'dates à préciser';
  return {
    type: paye ? 'paiements' : lodg ? 'logements' : 'demandes',
    titre: (paye ? 'Séjour payé par carte : ' : 'Nouvelle demande : ') + (TYPES[d.type] || 'demande'),
    texte: court([d.noms, quand, d.invites].filter(Boolean).join(' · '), 300),
    url: '/appli#demandes/' + id, tag: 'demande-' + id,
  };
}
export const aujourdhui = (decalage = 0) => { const t = new Date(Date.now() + decalage * 86400000); return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(t); };

// ---------- réponses ----------
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
async function membre(req: Request): Promise<string> {
  const auth = req.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return '';
  const u = await fetcher(SB_URL() + '/auth/v1/user', { headers: { apikey: env('SUPABASE_ANON_KEY') || SB_KEY(), Authorization: auth } });
  if (!u.ok) return '';
  const em = String((await u.json()).email || '').toLowerCase();
  if (!em) return '';
  return (await sb('equipe?select=email&email=eq.' + q(em))).length ? em : '';
}
const recent = (iso: string | undefined, minutes: number) => !!iso && Date.now() - Date.parse(iso) < minutes * 60000;

export async function traiter(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ erreur: 'Méthode non prise en charge.' }, 405);
  let b: Record<string, any> = {};
  try { b = await req.json(); } catch (_) { return json({ erreur: 'Requête illisible.' }, 400); }
  try {
    switch (b.action) {
      case 'cle': return json({ cle: (await cles()).publique });

      case 'demande': {
        const r = (await sb('demandes?select=id,data,created_at&id=eq.' + q(String(b.id || ''))))[0];
        if (!r) return json({ envoye: 0 });
        const d = r.data || {}, paye = d.paiement && d.paiement.etat === 'payé';
        if (!(paye ? recent(d.paiement.le || r.created_at, 60) : recent(r.created_at, 30))) return json({ envoye: 0 });
        if (!paye && d.statut !== 'nouvelle') return json({ envoye: 0 });
        if (!(await premiereFois('demande-' + r.id + (paye ? '-paye' : '')))) return json({ envoye: 0 });
        const m = messageDemande(d, r.id);
        return json({ envoye: await envoyer(await abonnes(m.type), m) });
      }

      case 'avis': {
        const a = (await sb('avis?select=id,type,auteur,nom,note,recu_le&jeton=eq.' + q(String(b.jeton || ''))))[0];
        if (!a || !recent(a.recu_le, 30) || !(await premiereFois('avis-' + a.id))) return json({ envoye: 0 });
        return json({ envoye: await envoyer(await abonnes('avis'), { titre: 'Avis reçu : ' + '★'.repeat(a.note || 0), texte: court((a.auteur || a.nom || 'Un client') + ' · à lire avant publication', 200), url: '/appli#avis', tag: 'avis-' + a.id }) });
      }

      case 'test': {
        const em = await membre(req); if (!em) return json({ erreur: 'Connexion nécessaire.' }, 401);
        const n = await envoyer(await abonnes('test', (a) => a.email === em), { titre: 'La Bôve', texte: 'Les notifications fonctionnent sur cet appareil.', url: '/appli', tag: 'test' });
        return json({ envoye: n });
      }

      case 'evenement': {
        const em = await membre(req); if (!em) return json({ erreur: 'Connexion nécessaire.' }, 401);
        const type = ['tournages', 'taches'].includes(b.type) ? b.type : 'tournages';
        if (b.cle && !(await premiereFois('ev-' + String(b.cle)))) return json({ envoye: 0 });
        const pour = String(b.pour || '').toLowerCase();
        const L = await abonnes(type, (a) => (pour ? a.email === pour : a.email !== em));
        return json({ envoye: await envoyer(L, { titre: court(b.titre, 120), texte: court(b.texte, 300), url: String(b.url || '/appli'), tag: court(b.cle, 80) }) });
      }

      case 'rappels': {
        const cle = (await sb("reglages?select=valeur&cle=eq.cle_script"))[0];
        if (!cle || !b.cle || b.cle !== cle.valeur) return json({ erreur: 'Clé invalide.' }, 403);
        const demain = aujourdhui(1); let n = 0;
        const dem = (await sb("demandes?select=id,data&data->>statut=eq.confirmee")) as { id: string; data: Record<string, any> }[];
        for (const r of dem) {
          const d = r.data || {}; let premier = d.date;
          if (Array.isArray(d.dates) && d.dates.length) premier = [...d.dates].sort()[0];
          if (premier !== demain || !(await premiereFois('rappel-' + demain + '-' + r.id))) continue;
          const lodg = d.type === 'gite' || d.type === 'appart';
          n += await envoyer(await abonnes('rappels'), { titre: (lodg ? 'Arrivée demain : ' : 'Demain : ') + (TYPES[d.type] || ''), texte: court([d.noms, d.invites].filter(Boolean).join(' · '), 200), url: '/appli#demandes/' + r.id, tag: 'rappel-' + r.id });
        }
        const tg = (await sb('tournages?select=id,data')) as { id: string; data: Record<string, any> }[];
        for (const t of tg) {
          const j = ((t.data && t.data.jours) || []).find((x: { d: string; t: string }) => x.d === demain);
          if (!j || ['annule', 'termine'].includes(t.data.statut) || !(await premiereFois('rappel-' + demain + '-' + t.id))) continue;
          const lab: Record<string, string> = { reperage: 'Repérage', montage: 'Montage', tournage: 'Tournage', demontage: 'Démontage' };
          n += await envoyer(await abonnes('rappels'), { titre: (lab[j.t] || 'Tournage') + ' demain', texte: court(t.data.prod || 'Production', 200), url: '/appli#tournages/' + t.id, tag: 'rappel-' + t.id });
        }
        const tk = (await sb('taches?select=id,data')) as { id: string; data: Record<string, any> }[];
        for (const x of tk) {
          const d = x.data || {};
          if (d.fait || d.date !== demain || !d.pour || !(await premiereFois('rappel-' + demain + '-' + x.id))) continue;
          n += await envoyer(await abonnes('rappels', (a) => a.email === d.pour), { titre: 'Tâche pour demain', texte: court(d.titre, 200), url: '/appli#taches', tag: 'tache-' + x.id });
        }
        return json({ envoye: n });
      }
    }
    return json({ erreur: 'Action inconnue.' }, 400);
  } catch (e) {
    return json({ erreur: (e as Error).message || 'Erreur.' }, 500);
  }
}
if (g.Deno && g.Deno.serve) g.Deno.serve(traiter);
