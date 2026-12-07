// Fonction Supabase « airbnb » : synchronise les calendriers Airbnb de la maison et de l'appartement (appli La Bôve).
// À coller dans Supabase › Edge Functions › nom « airbnb », « Verify JWT » désactivé (voir tools/supabase/INSTALLATION-APPLI.md).
// Aucun secret dans ce fichier.
//
// 1. Importer (POST {action:'importer'}, par l'équipe connectée ou par Supabase chaque heure avec la clé) :
//    lit les liens « calendrier » d'Airbnb enregistrés dans l'appli, garde les vraies réservations (« Reserved »),
//    les range dans etat.airbnb et bloque ces nuits sur le site (« Réservé »).
// 2. Exporter (GET ?logement=gite|appart&cle=…) : le calendrier du site (séjours confirmés et nuits bloquées à la main),
//    à coller dans Airbnb pour qu'il bloque ces nuits.

type Env = (k: string) => string | undefined;
// deno-lint-ignore no-explicit-any
const g: any = globalThis;
let env: Env = (k) => (g.Deno ? g.Deno.env.get(k) : undefined);
export function setEnv(e: Env) { env = e; }
let fetcher: typeof fetch = (...a) => fetch(...a);
export function setFetch(f: typeof fetch) { fetcher = f; }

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
const lireEtat = async (cle: string) => { const r = await sb('etat?select=valeur&cle=eq.' + q(cle)); return r[0] ? r[0].valeur : null; };
const ecrireEtat = (cle: string, valeur: unknown) => sb('etat', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ cle, valeur, maj: new Date().toISOString() }) });

// ---------- dates ----------
const jour = (v: string) => { const [y, m, d] = v.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const iso = (d: Date) => d.toISOString().slice(0, 10);
export function nuits(a: string, b: string): string[] { const out: string[] = []; const d = jour(a), fin = jour(b); while (d < fin) { out.push(iso(d)); d.setUTCDate(d.getUTCDate() + 1); } return out; }
const plus = (k: string, n: number) => { const d = jour(k); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const aujourdhui = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
const LOGEMENTS = ['gite', 'appart'];

// ---------- lecture d'un calendrier iCal ----------
export type Sejour = { a: string; b: string; uid: string };
export function lireIcal(txt: string): Sejour[] {
  const lignes = txt.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  const out: Sejour[] = []; let ev: Record<string, string> | null = null;
  for (const l of lignes) {
    if (l === 'BEGIN:VEVENT') { ev = {}; continue; }
    if (l === 'END:VEVENT') {
      if (ev && ev.DTSTART && ev.DTEND && /reserved/i.test(ev.SUMMARY || '')) out.push({ a: ev.DTSTART, b: ev.DTEND, uid: (ev.UID || '').slice(0, 120) });
      ev = null; continue;
    }
    if (!ev) continue;
    const i = l.indexOf(':'); if (i < 0) continue;
    const nom = l.slice(0, i).split(';')[0].toUpperCase(), val = l.slice(i + 1).trim();
    if (nom === 'DTSTART' || nom === 'DTEND') { const m = val.match(/^(\d{4})(\d{2})(\d{2})/); if (m) ev[nom] = m[1] + '-' + m[2] + '-' + m[3]; }
    else if (nom === 'SUMMARY' || nom === 'UID') ev[nom] = val;
  }
  return out.filter((s) => s.a < s.b);
}
export const lienValide = (u: unknown) => typeof u === 'string' && /^https:\/\/(www\.)?airbnb\.[a-z.]{2,8}\/calendar\/ical\/[\w-]+\.ics(\?[\w=&%.-]*)?$/.test(u);

// ---------- calendrier du site, pour Airbnb ----------
function blocs(ks: string[]): [string, string][] {
  const s = [...new Set(ks)].sort(); const out: [string, string][] = [];
  s.forEach((k) => { const l = out[out.length - 1]; if (l && plus(l[1], 0) === k) l[1] = plus(k, 1); else out.push([k, plus(k, 1)]); });
  return out;
}
export function ecrireIcal(logement: string, ks: string[], maintenant = new Date()): string {
  const stamp = maintenant.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const d = (k: string) => k.replace(/-/g, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Chateau de la Bove//Appli//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  blocs(ks).forEach(([a, b]) => L.push('BEGIN:VEVENT', 'UID:bove-' + logement + '-' + d(a) + '@chateau-bove', 'DTSTAMP:' + stamp,
    'DTSTART;VALUE=DATE:' + d(a), 'DTEND;VALUE=DATE:' + d(b), 'SUMMARY:Réservé (site du château)', 'END:VEVENT'));
  L.push('END:VCALENDAR');
  return L.join('\r\n') + '\r\n';
}
async function nuitsDuSite(logement: string): Promise<string[]> {
  const ks: string[] = [];
  const rows = await sb('demandes?select=data&data->>type=eq.' + q(logement) + '&data->>statut=eq.confirmee') as { data: Record<string, string> }[];
  rows.forEach((r) => { if (r.data.date && r.data.depart) ks.push(...nuits(r.data.date, r.data.depart)); });
  ((await lireEtat(logement + '-bloques')) || []).forEach((b: { days?: string[] }) => ks.push(...(b.days || [])));
  const auj = aujourdhui();
  return ks.filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && k >= plus(auj, -1));
}

// ---------- import ----------
export async function importer(): Promise<Record<string, unknown>> {
  const reg = (await lireEtat('appli')) || {}, liens = reg.airbnb || {};
  const res: Record<string, Sejour[]> = {}, erreurs: Record<string, string> = {}, ancien = (await lireEtat('airbnb')) || {};
  const limite = plus(aujourdhui(), -120);
  for (const p of LOGEMENTS) {
    if (!liens[p]) { res[p] = []; continue; }
    if (!lienValide(liens[p])) { erreurs[p] = "Le lien Airbnb n'est pas reconnu."; res[p] = ancien[p] || []; continue; }
    try {
      const r = await fetcher(liens[p], { headers: { Accept: 'text/calendar' } });
      if (!r.ok) throw new Error('Airbnb a répondu ' + r.status);
      res[p] = lireIcal(await r.text()).filter((s) => s.b >= limite);
    } catch (e) { erreurs[p] = (e as Error).message; res[p] = ancien[p] || []; }
  }
  await ecrireEtat('airbnb', { ...res, maj: new Date().toISOString(), erreurs });
  // occupation publique : on remplace les nuits Airbnb, sans toucher au reste
  const occ = (await lireEtat('occupation')) || { event: [], gite: [], appart: [] };
  for (const p of LOGEMENTS) {
    const garde = (occ[p] || []).filter((x: [string, { type?: string }]) => x[1] && x[1].type !== 'airbnb');
    const pris = new Set(garde.map((x: [string]) => x[0]));
    res[p].forEach((s) => nuits(s.a, s.b).forEach((k, i) => { if (!pris.has(k)) { pris.add(k); garde.push([k, { type: 'airbnb', kind: p, show: i === 0 || k.endsWith('-01') }]); } }));
    occ[p] = garde.sort((x: [string], y: [string]) => x[0].localeCompare(y[0]));
  }
  await ecrireEtat('occupation', occ);
  return { gite: res.gite.length, appart: res.appart.length, erreurs };
}

// ---------- réponses ----------
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
async function membre(req: Request): Promise<boolean> {
  const auth = req.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return false;
  const u = await fetcher(SB_URL() + '/auth/v1/user', { headers: { apikey: env('SUPABASE_ANON_KEY') || SB_KEY(), Authorization: auth } });
  if (!u.ok) return false;
  const em = String((await u.json()).email || '').toLowerCase();
  return !!em && (await sb('equipe?select=email&email=eq.' + q(em))).length > 0;
}
const reglage = async (cle: string) => { const r = await sb('reglages?select=valeur&cle=eq.' + q(cle)); return r[0] ? String(r[0].valeur) : ''; };

export async function traiter(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (req.method === 'GET') {
      const u = new URL(req.url), p = u.searchParams.get('logement') || '', cle = u.searchParams.get('cle') || '';
      const attendu = await reglage('cle_ical');
      if (!LOGEMENTS.includes(p) || !attendu || cle !== attendu) return new Response('Lien non valable.', { status: 403, headers: CORS });
      return new Response(ecrireIcal(p, await nuitsDuSite(p)), { headers: { ...CORS, 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-cache' } });
    }
    if (req.method !== 'POST') return json({ erreur: 'Méthode non prise en charge.' }, 405);
    const b = await req.json().catch(() => ({}));
    if (b.action !== 'importer') return json({ erreur: 'Action inconnue.' }, 400);
    const cle = await reglage('cle_script');
    if (!((b.cle && cle && b.cle === cle) || (await membre(req)))) return json({ erreur: 'Connexion nécessaire.' }, 401);
    return json(await importer());
  } catch (e) {
    return json({ erreur: (e as Error).message || 'Erreur.' }, 500);
  }
}
if (g.Deno && g.Deno.serve) g.Deno.serve(traiter);
