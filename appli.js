// Appli La Bôve (https://chateau-bove.pages.dev/appli) : gestion du domaine pour l'équipe.
// Fichier fabriqué par tools/appli/fabriquer.sh à partir des morceaux de tools/appli/ : modifier les morceaux, pas appli.js.
// Mêmes données que le site : tables demandes, etat (calendriers, occupation publique), tournages, taches, equipe, avis, visites.
(() => {
'use strict';
const CFG = window.BOVE_CONFIG || {};
const CLOUD = !!(CFG.url && CFG.anonKey && window.supabase);
const SB = CLOUD ? window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'bove-session' } }) : null;
const FN = (n) => CFG.url + '/functions/v1/' + n;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sGet = (st, k) => { try { return window[st].getItem(k); } catch (e) { return null; } };
const sSet = (st, k, v) => { try { v == null ? window[st].removeItem(k) : window[st].setItem(k, v); } catch (e) {} };

// ---------- dates ----------
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const D = (v) => new Date(v + 'T12:00');
const auj = () => iso(new Date());
const plusJ = (k, n) => { const d = D(k); d.setDate(d.getDate() + n); return iso(d); };
const okDate = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k || '');
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const fmt = (k) => okDate(k) ? D(k).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : (k ? String(k) : '');
const fmtC = (k) => okDate(k) ? D(k).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : '';
const longue = (k) => D(k).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const maj1 = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
function rangeDays(a, b) { const out = []; const x = D(a); while (iso(x) <= b) { out.push(iso(x)); x.setDate(x.getDate() + 1); } return out; }
function nights(a, b) { return rangeDays(a, b).slice(0, -1); }
function periode(a, b) {
  const da = D(a), db = D(b), y = db.getFullYear();
  if (a === b) return 'Le ' + da.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  const sameM = da.getMonth() === db.getMonth() && da.getFullYear() === y;
  return 'Du ' + (sameM ? da.getDate() : da.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(da.getFullYear() !== y ? { year: 'numeric' } : {}) })) + ' au ' + db.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}
// mêmes règles que le site : un mariage prend le week-end (vendredi au dimanche), un séminaire ses jours
function wkKey(v) { const d = D(v), w = d.getDay(); if (w === 5) d.setDate(d.getDate() + 1); else if (w === 0) d.setDate(d.getDate() - 1); return iso(d); }
function weDays(v) { const sat = D(wkKey(v)); if (sat.getDay() !== 6) return [v]; const f = new Date(sat), su = new Date(sat); f.setDate(f.getDate() - 1); su.setDate(su.getDate() + 1); return [iso(f), iso(sat), iso(su)]; }
function semDays(v, n) { const out = []; const x = D(v); for (let i = 0; i < n; i++) { out.push(iso(x)); x.setDate(x.getDate() + 1); } return out; }
const daysFor = (t, v, n) => t === 'seminaire' ? semDays(v, n || 1) : weDays(v);
function runs(ds) { const out = []; ds.slice().sort().forEach((d) => { const l = out[out.length - 1]; if (l && rangeDays(l[1], d).length === 2) l[1] = d; else out.push([d, d]); }); return out; }
const isLodg = (t) => t === 'gite' || t === 'appart';
function reqKeys(r) { if (!isLodg(r.type) && r.dates && r.dates.length) return r.dates.slice().sort(); if (!r.date) return []; if (isLodg(r.type)) return r.depart ? nights(r.date, r.depart) : []; return daysFor(r.type, r.date, r.jours); }
const premierJour = (r) => { const k = reqKeys(r); return k[0] || r.date || ''; };
const dernierJour = (r) => isLodg(r.type) ? (r.depart || '') : (reqKeys(r).slice(-1)[0] || r.date || '');

// ---------- nombres ----------
const nombre = (v) => { const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
const eur = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €';
const eur0 = (n) => Math.round(n).toLocaleString('fr-FR') + ' €';
const nid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const somme = (a) => a.reduce((x, y) => x + y, 0);

// ---------- textes ----------
const KLAB = { visite: 'Visite', mariage: 'Mariage', seminaire: 'Séminaire', gite: 'Maison', appart: 'Appartement', tournage: 'Tournage' };
const ST = { nouvelle: 'Nouvelle', 'en-cours': 'En cours', confirmee: 'Confirmée', refusee: 'Refusée', annulee: 'Annulée' };
const LOGT = { gite: 'la maison', appart: "l'appartement" };
const TG_ST = { contact: 'Contact reçu', reperage: 'Repérage prévu', devis: 'Devis envoyé', confirme: 'Confirmé', termine: 'Terminé', annule: 'Annulé' };
const TG_J = { reperage: 'Repérage', montage: 'Montage', tournage: 'Tournage', demontage: 'Démontage' };
const TG_BLOQUE = (st) => st === 'confirme' || st === 'termine';
const CK = [
  ['Au premier contact', ['La société existe et est active (SIREN vérifié)', 'Le dirigeant officiel correspond aux noms cités', 'Au moins une adresse e-mail au nom de la société', 'Le téléphone de la société répond et confirme la demande', 'Site, réalisations et réseaux sociaux vérifiés', "Aucun paiement n'est demandé de notre côté",
    'Titre, type d\'œuvre et mode de diffusion', 'Scènes prévues, lieu montré comme réel ou fictif', 'Zones : extérieurs seulement, ou intérieur aussi', 'Dates, installation et démontage compris', 'Nombre de personnes et de véhicules', 'Besoins particuliers : drone, feu, fumée, faux sang, cascades, armes factices, animaux, décor', 'Hébergement de l\'équipe souhaité', 'Budget décor demandé avant de donner un prix']],
  ['Avant de dire oui', ['Rien ne sera fixé, percé, peint ni construit (Monument historique)', 'Pas de structure de plus de 20 m² plus d\'un mois', 'Pas de terrassement ni d\'arbre coupé', 'Sinon : appeler l\'UDAP de l\'Aisne avant de répondre', 'Tous les propriétaires sont d\'accord (ou pouvoir écrit)', "L'assureur du château est prévenu", 'Le comptable sait comment déclarer ce revenu', "Le film ne nuit pas à l'image du château", 'Décidé : nom du château cité ou non', 'Convention choisie : extérieurs, ou intérieur et extérieurs', 'Prix, acompte, dépôt de garantie et annulation fixés', 'Dates libres et confirmées dans l\'appli', 'Repérage fait avec un membre de la famille']],
  ['Préparer le site', ['Zones autorisées délimitées (rubalise, panneaux)', 'Portes des zones exclues fermées à clé', 'Objets fragiles rangés ou protégés', 'Si intérieur : inventaire du mobilier fait', 'Photos datées de chaque zone prises à l\'avance', 'Prises électriques et puissance maximale connues', 'Eau et sanitaires accessibles pour l\'équipe', 'Zone prévue pour loge, repas et matériel', 'Stationnement et accès des camions prévus', 'Allées et pelouses praticables', 'Logements prêts, clés et consignes préparées', 'Issues et accès des secours dégagés, extincteurs vérifiés', "Numéros d'urgence et adresse affichés", 'Voisins prévenus', 'Mairie informée si besoin', 'Référent de la famille désigné et disponible']],
  ["Le jour de l'arrivée", ['Personne ne s\'installe avant : convention, assurance, acompte et dépôt reçus', "État des lieux d'entrée fait et signé, photos datées", 'Tour des lieux : zones autorisées et interdites', 'Règles rappelées à l\'oral', 'Numéros échangés avec le régisseur', 'Personnes et véhicules conformes à la liste', 'Clés remises contre signature']],
];
const PIECES = ['Extrait Kbis de moins de 3 mois', "Attestation d'assurance RC (dates du tournage, biens confiés)", 'Plan de travail (installation, tournage, démontage)', "Liste de l'équipe et des véhicules", 'Description des scènes et des effets', 'Si drone : télépilote et autorisations de vol', 'Si voie publique : autorisation de la mairie ou de la préfecture', 'Nom et téléphone du régisseur sur place', 'Convention signée en deux exemplaires', 'Plan des zones (annexe 1)', 'Acompte reçu', 'Dépôt de garantie reçu', "État des lieux d'entrée signé", 'État des lieux de sortie signé'];
const TARIFS = { jour: 1500, int: 40, montage: 50, maison: 23, appart: 25, caution: 2000 };
const tarifs = () => ({ ...TARIFS, ...((S.kv.appli || {}).tarifs || {}) });
const TVA_SEUIL = 37500;

// ---------- état en mémoire ----------
const S = { reqs: [], kv: {}, tg: [], tk: [], eq: [], moi: '', role: '', synced: {}, tgOK: true, tkOK: true, boite: null, avis: null };
const reqs = () => S.reqs.filter((r) => r.statut !== 'attente-paiement' && r.type);
const appli = () => S.kv.appli || {};
const nomDe = (em) => { if (!em) return 'Personne'; if (em === S.moi) return 'Toi'; const e = S.eq.find((x) => x.email === em); return (e && e.nom) || em.split('@')[0]; };
const proprio = () => (S.eq.find((e) => e.role === 'owner') || {}).email || S.moi;

// ---------- mode démonstration (sans base : essais, tests) ----------
const DEMO_KEY = 'bove-appli-demo';
let DEMO = null;
function demoInit() {
  const t = auj(), j = (n) => plusJ(t, n);
  const sam = (() => { const d = D(j(40)); while (d.getDay() !== 6) d.setDate(d.getDate() + 1); return iso(d); })();
  return { v: 1, eq: [{ email: 'moi@exemple.fr', role: 'owner', nom: '' }, { email: 'marie@exemple.fr', role: 'acces', nom: 'Marie' }, { email: 'paul@exemple.fr', role: 'acces', nom: 'Paul' }],
    kv: { bloques: [], 'gite-bloques': [], 'appart-bloques': [], public: { email: 'chateaudelabove@gmail.com' } }, tg: [], tk: [],
    reqs: [
      { id: 'dm1', type: 'mariage', recu: j(-1), noms: 'Claire et Thomas', date: sam, invites: '150 à 200', formule: 'Week-end complet', ceremonie: "Laïque, dans l'allée", email: 'claire.exemple@mail.fr', tel: '', msg: "Cérémonie dans l'allée puis vin d'honneur dans la cour.", statut: 'nouvelle' },
      { id: 'dm2', type: 'seminaire', recu: j(-6), noms: 'Société Exemple', date: j(20), jours: 2, invites: '30 à 80', formule: 'Séminaire sur plusieurs jours', email: 'rh.exemple@mail.fr', tel: '01 00 00 00 05', msg: 'Déjeuner sur place.', statut: 'en-cours', visite: true },
      { id: 'dm3', type: 'gite', recu: j(-3), noms: 'Famille Exemple', date: j(4), depart: j(6), invites: '9 voyageurs', formule: 'Séjour à la maison · 414 €', email: 'famille.exemple@mail.fr', tel: '', msg: 'Arrivée vers 18 h.', statut: 'confirmee', paiement: { etat: 'payé', montant: 414, le: j(-3) } },
      { id: 'dm4', type: 'visite', recu: j(-2), noms: 'Camille Exemple', date: '', projet: 'Mariage', invites: '—', formule: 'Visite du domaine', email: 'camille.exemple@mail.fr', tel: '06 00 00 00 10', msg: 'Une visite un samedi matin ?', statut: 'nouvelle' },
      { id: 'dm5', type: 'appart', recu: j(-1), noms: 'Julie Exemple', date: j(11), depart: j(13), invites: '2 voyageurs', formule: "Séjour : l'appartement", email: 'julie.exemple@mail.fr', tel: '', msg: '', statut: 'nouvelle' },
      { id: 'dm6', type: 'mariage', recu: j(-90), noms: 'Louise et Antoine', date: j(-60), invites: '150 à 200', formule: 'Week-end complet', ceremonie: 'Laïque', email: 'louise.exemple@mail.fr', statut: 'confirmee', visite: true, montant: 4500, encaisse: [{ id: 'e1', le: j(-120), montant: 1350, note: 'Acompte 30 %' }, { id: 'e2', le: j(-58), montant: 3150, note: 'Solde' }] },
    ] };
}
function demo() { if (DEMO) return DEMO; try { const v = JSON.parse(localStorage.getItem(DEMO_KEY)); if (v && v.v === 1) return (DEMO = v); } catch (e) {} return (DEMO = demoInit()); }
function demoSave() { try { localStorage.setItem(DEMO_KEY, JSON.stringify(DEMO)); } catch (e) {} }

// ---------- lecture et écriture ----------
let erreurAffichee = false;
function erreurReseau(msg) { if (erreurAffichee) return; erreurAffichee = true; toast(msg || "Une modification n'a pas pu être enregistrée. Vérifiez la connexion internet."); setTimeout(() => { erreurAffichee = false; }, 6000); }
const DB = {
  async charger() {
    if (!CLOUD) { const d = demo(); S.reqs = d.reqs; S.kv = d.kv; S.tg = d.tg; S.tk = d.tk; S.eq = d.eq; return true; }
    const [d, e, t, k, q] = await Promise.all([
      SB.from('demandes').select('id,data,created_at').order('created_at', { ascending: false }),
      SB.from('etat').select('cle,valeur'), SB.from('tournages').select('id,data'), SB.from('taches').select('id,data'), SB.from('equipe').select('*').order('cree')]);
    if (d.error || e.error) return false;
    S.reqs = d.data.map((x) => ({ ...x.data, id: x.id })); S.synced = {}; d.data.forEach((x) => { S.synced[x.id] = JSON.stringify(x.data); });
    S.kv = {}; e.data.forEach((x) => { S.kv[x.cle] = x.valeur; });
    S.tgOK = !t.error; S.tg = t.error ? [] : t.data.map((x) => ({ ...x.data, id: x.id }));
    S.tkOK = !k.error; S.tk = k.error ? [] : k.data.map((x) => ({ ...x.data, id: x.id }));
    S.eq = q.error ? [] : q.data;
    return true;
  },
  majDemande(r) {
    if (!CLOUD) { demoSave(); pushOcc(); return; }
    const j = JSON.stringify(r); if (S.synced[r.id] === j) return; S.synced[r.id] = j;
    SB.from('demandes').update({ data: r }).eq('id', r.id).then(({ error }) => { if (error) erreurReseau(); });
    pushOcc();
  },
  async kvSet(k, v, occ = true) {
    S.kv[k] = v;
    if (!CLOUD) { demoSave(); } else { const { error } = await SB.from('etat').upsert({ cle: k, valeur: v, maj: new Date().toISOString() }); if (error) erreurReseau(); }
    if (occ && /bloques$/.test(k)) pushOcc();
  },
  async sauver(table, o) {
    const L = table === 'tournages' ? S.tg : S.tk, i = L.findIndex((x) => x.id === o.id);
    if (i < 0) L.push(o); else L[i] = o;
    if (!CLOUD) { demoSave(); return true; }
    const { id, ...data } = o;
    const { error } = await SB.from(table).upsert({ id, data, maj: new Date().toISOString() });
    if (error) { erreurReseau(table === 'tournages' && !S.tgOK || table === 'taches' && !S.tkOK ? "Les tournages et les tâches ne sont pas encore installés dans Supabase (fichier tools/supabase/ajout-appli.sql)." : null); return false; }
    return true;
  },
  // ajoute seulement si la fiche n'existe pas encore (tâches automatiques) : true si elle vient d'être créée
  async ajouterSiNouveau(table, o) {
    const L = table === 'tournages' ? S.tg : S.tk;
    if (L.some((x) => x.id === o.id)) return false;
    if (!CLOUD) { L.push(o); demoSave(); return true; }
    const { id, ...data } = o;
    const { data: r, error } = await SB.from(table).upsert({ id, data, maj: new Date().toISOString() }, { onConflict: 'id', ignoreDuplicates: true }).select('id');
    if (error) return false;
    L.push(o); return !!(r && r.length);
  },
  async suppr(table, id) {
    if (table === 'tournages') S.tg = S.tg.filter((x) => x.id !== id); else S.tk = S.tk.filter((x) => x.id !== id);
    if (!CLOUD) { if (table === 'tournages') DEMO.tg = S.tg; else DEMO.tk = S.tk; demoSave(); return; }
    const { error } = await SB.from(table).delete().eq('id', id); if (error) erreurReseau();
  },
};
const majAppli = (p) => DB.kvSet('appli', { ...appli(), ...p });

// ---------- calendriers (mêmes règles que le site) ----------
const blocs = (k) => Array.isArray(S.kv[k]) ? S.kv[k] : [];
// jours des mariages et séminaires : date -> {type: conf|man, kind: mariage|seminaire|tournage, label, id, tid, g, show}
function blockedMap() {
  const m = new Map();
  blocs('bloques').forEach((b, gi) => (b.days || []).forEach((k, i) => m.set(k, { type: 'man', kind: b.kind, label: b.kind === 'tournage' ? (b.label || 'Tournage') : b.kind === 'seminaire' ? 'Séminaire' : 'Mariage', g: gi, tid: b.tid,
    show: b.kind === 'mariage' ? D(k).getDay() === 6 || b.days.length === 1 : b.kind === 'tournage' ? i === 0 || D(k).getDate() === 1 : true })));
  reqs().filter((r) => r.statut === 'confirmee' && !isLodg(r.type)).forEach((r) => {
    const ks = reqKeys(r), st = r.dates && r.dates.length ? new Set(runs(ks).map((x) => x[0])) : null;
    ks.forEach((k) => m.set(k, { type: 'conf', kind: r.type, label: r.noms, id: r.id, show: st ? st.has(k) : r.type === 'mariage' ? D(k).getDay() === 6 || ks.length === 1 : true }));
  });
  return m;
}
// nuits de la maison (gite) ou de l'appartement : blocages, Airbnb, séjours confirmés
function gMap(p) {
  const m = new Map();
  blocs(p + '-bloques').forEach((g, gi) => (g.days || []).forEach((k, i) => m.set(k, { type: 'man', kind: p, label: 'Bloqué', g: gi, show: i === 0 || D(k).getDate() === 1 })));
  ((S.kv.airbnb || {})[p] || []).forEach((s) => nights(s.a, s.b).forEach((k, i) => { if (!m.has(k)) m.set(k, { type: 'airbnb', kind: p, label: 'Airbnb', a: s.a, b: s.b, show: i === 0 || D(k).getDate() === 1 }); }));
  reqs().filter((r) => r.type === p && r.statut === 'confirmee' && r.date && r.depart).forEach((r) => nights(r.date, r.depart).forEach((k, i) => m.set(k, { type: 'conf', kind: p, label: r.noms, id: r.id, show: i === 0 || D(k).getDate() === 1 })));
  return m;
}
// occupation publique (sans nom), lue par le site : la même que celle de l'espace propriétaire
async function mergePaid() {
  try {
    const { data, error } = await SB.from('demandes').select('id,data'); if (error || !data) return;
    data.forEach((x) => { const i = S.reqs.findIndex((r) => r.id === x.id), j = JSON.stringify(x.data);
      if (i < 0) { S.reqs.push({ ...x.data, id: x.id }); S.synced[x.id] = j; }
      else if (x.data.paiement && S.synced[x.id] === JSON.stringify(S.reqs[i]) && S.synced[x.id] !== j) { S.reqs[i] = { ...x.data, id: x.id }; S.synced[x.id] = j; } });
    const a = await SB.from('etat').select('valeur').eq('cle', 'airbnb').maybeSingle(); if (!a.error && a.data) S.kv.airbnb = a.data.valeur;
  } catch (e) {}
}
let occT = null;
function pushOcc() {
  if (!CLOUD) return;
  clearTimeout(occT);
  occT = setTimeout(async () => {
    await mergePaid();
    const pick = (m) => [...m].map(([k, v]) => [k, { type: v.type, kind: v.kind, show: !!v.show }]);
    const occ = { event: pick(blockedMap()), gite: pick(gMap('gite')), appart: pick(gMap('appart')) };
    S.kv.occupation = occ;
    const { error } = await SB.from('etat').upsert({ cle: 'occupation', valeur: occ, maj: new Date().toISOString() });
    if (error) erreurReseau();
  }, 300);
}

// ---------- tournages : jours bloqués dans le calendrier des événements ----------
const joursTg = (t) => (t.jours || []).filter((j) => okDate(j.d)).sort((a, b) => a.d.localeCompare(b.d));
const joursBloquants = (t) => joursTg(t).filter((j) => j.t !== 'reperage').map((j) => j.d);
async function syncBlocsTournage(t, supprime = false) {
  const avant = blocs('bloques'), apres = avant.filter((b) => b.tid !== t.id), ds = joursBloquants(t);
  if (!supprime && TG_BLOQUE(t.statut) && ds.length) apres.push({ kind: 'tournage', days: ds, tid: t.id, label: t.prod || 'Tournage' });
  if (JSON.stringify(avant) !== JSON.stringify(apres)) await DB.kvSet('bloques', apres);
}
// jours déjà pris par autre chose qu'un tournage donné
function conflitTournage(t, ds) {
  const bm = blockedMap();
  for (const k of ds) { const b = bm.get(k); if (b && b.tid !== t.id) return { k, label: b.type === 'conf' ? KLAB[b.kind] + ' · ' + b.label : b.label + (b.kind === 'tournage' ? '' : ' (bloqué)') }; }
  return null;
}

// ---------- notifications envoyées par l'appli (tournages, tâches) ----------
async function jeton() { if (!CLOUD) return ''; const { data: { session } } = await SB.auth.getSession(); return session ? session.access_token : ''; }
async function prevenir(o) {
  if (!CLOUD) return;
  try { await fetch(FN('notifier'), { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.anonKey, Authorization: 'Bearer ' + (await jeton()) }, body: JSON.stringify({ action: 'evenement', ...o }) }); } catch (e) {}
}

// ---------- tâches automatiques : ménage et linge après chaque départ ----------
let menageEnCours = false;
async function menageAuto() {
  if (menageEnCours || !S.tkOK) return; menageEnCours = true;
  try {
    const m = appli().menage || {}, t = plusJ(auj(), -1), besoin = [];
    reqs().filter((r) => isLodg(r.type) && r.statut === 'confirmee' && okDate(r.depart) && r.depart >= t).forEach((r) => besoin.push({ id: 'menage-' + r.id, p: r.type, d: r.depart, qui: r.noms }));
    ['gite', 'appart'].forEach((p) => ((S.kv.airbnb || {})[p] || []).filter((s) => okDate(s.b) && s.b >= t).forEach((s) => besoin.push({ id: 'menage-ab-' + p + '-' + s.b, p, d: s.b, qui: 'Airbnb' })));
    for (const b of besoin) {
      if (S.tk.some((x) => x.id === b.id)) continue;
      const pour = m[b.p] || proprio();
      const o = { id: b.id, titre: 'Ménage et linge : ' + (b.p === 'gite' ? 'maison' : 'appartement'), detail: 'Départ ' + b.qui, pour, date: b.d, cat: 'menage', auto: 1, cree: new Date().toISOString() };
      if (await DB.ajouterSiNouveau('taches', o) && pour !== S.moi) prevenir({ type: 'taches', pour, titre: 'Ménage à prévoir', texte: o.titre + ' · ' + fmt(o.date), url: '/appli#taches', cle: 'tache-' + o.id });
    }
  } finally { menageEnCours = false; }
}

// ---------- exemples (une production et quelques tâches) : retirables en un clic dans Équipe ----------
async function semerExemples() {
  if (appli().exemples || !S.tgOK || !S.tkOK) return;
  if (S.tg.length || S.tk.length) { await majAppli({ exemples: 'aucun' }); return; }
  await majAppli({ exemples: 'crees' });
  const t = auj(), j = (n) => plusJ(t, n), autre = (S.eq.find((e) => e.email !== S.moi) || {}).email || S.moi;
  const jours = [{ d: j(5), t: 'reperage' }, { d: j(30), t: 'montage' }, { d: j(31), t: 'tournage' }, { d: j(32), t: 'tournage' }, { d: j(33), t: 'tournage' }, { d: j(34), t: 'demontage' }];
  await DB.sauver('tournages', { id: 'ex-tg1', ex: 1, prod: 'Production Exemple', projet: 'Court-métrage fantastique', oeuvre: 'Film', contact: 'Chargée de production', email: 'production@exemple.fr', tel: '06 00 00 00 11', budget: '15 000 € annoncés', zones: 'ext', statut: 'reperage', jours, check: { 0: 1, 1: 1, 2: 1 }, pieces: { 0: 1 }, notes: "Fiche d'exemple. Elle disparaît avec le bouton « Retirer tous les exemples » (Équipe et réglages).", cree: new Date().toISOString() });
  await DB.sauver('taches', { id: 'ex-tk1', ex: 1, titre: "Exemple : préparer les clés et le livret d'accueil", pour: S.moi, date: j(3), cat: 'accueil', cree: new Date().toISOString() });
  await DB.sauver('taches', { id: 'ex-tk2', ex: 1, titre: "Exemple : tondre l'allée de buis", pour: autre, date: j(6), cat: 'entretien', cree: new Date().toISOString() });
  await DB.sauver('taches', { id: 'ex-tk3', ex: 1, titre: 'Exemple : rentrer du bois pour le poêle', pour: S.moi, date: j(-1), cat: 'entretien', fait: 1, cree: new Date().toISOString() });
  await DB.kvSet('recettes', [...(S.kv.recettes || []), { id: 'ex-r1', ex: 1, date: j(-2), lib: 'Exemple : versement Airbnb', cat: 'logements', montant: 150 }]);
  await DB.kvSet('depenses', [...(S.kv.depenses || []), { id: 'ex-f1', ex: 1, lib: 'Exemple : abonnement internet', cat: 'internet', montant: 40, date: j(-40), rec: 'mois' }, { id: 'ex-f2', ex: 1, lib: 'Exemple : facture du plombier', cat: 'entretien', montant: 180, date: j(-3), rec: 'non', paye: false }]);
}
const nbExemples = () => S.tg.filter((x) => x.ex).length + S.tk.filter((x) => x.ex).length + (S.kv.recettes || []).filter((x) => x.ex).length + (S.kv.depenses || []).filter((x) => x.ex).length;
async function retirerExemples() {
  for (const t of S.tg.filter((x) => x.ex)) { await syncBlocsTournage(t, true); await DB.suppr('tournages', t.id); }
  for (const t of S.tk.filter((x) => x.ex)) await DB.suppr('taches', t.id);
  await DB.kvSet('recettes', (S.kv.recettes || []).filter((x) => !x.ex));
  if ((S.kv.depenses || []).some((x) => x.ex)) await DB.kvSet('depenses', S.kv.depenses.filter((x) => !x.ex));
  await majAppli({ exemples: 'retires' });
}

// ---------- cadre : menu, adresse (#vue/fiche), messages ----------
const ICO = {
  jour: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>', dem: '<path d="M4 5h16v11H9l-5 4z"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', task: '<rect x="3.5" y="3.5" width="17" height="17"/><path d="M8 12l3 3 5-6"/>',
  tg: '<rect x="3" y="7" width="13" height="11"/><path d="M16 11l5-3v9l-5-3"/>', fin: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  mail: '<rect x="3" y="5" width="18" height="14"/><path d="M3 6l9 7 9-7"/>', avis: '<path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  reg: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.9.8 3 2.6 3.5 5.2"/>',
  plus: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
};
const VUES = [['jour', "Aujourd'hui", 'jour'], ['demandes', 'Demandes', 'dem'], ['calendrier', 'Calendrier', 'cal'], ['taches', 'Tâches', 'task'], ['tournages', 'Tournages', 'tg', 1], ['finances', 'Finances', 'fin', 1],
  ['messagerie', 'Messagerie', 'mail'], ['avis', 'Avis', 'avis', 1], ['vues', 'Vues du site', 'eye', 1], ['equipe', 'Équipe et réglages', 'reg', 1]];
let vue = 'jour', plus = false;
const SEL = { demandes: null, tournages: null, messagerie: null };
function badges() {
  return { demandes: reqs().filter((r) => r.statut === 'nouvelle').length, taches: S.tk.filter((t) => !t.fait && !t.masque && t.pour === S.moi).length,
    messagerie: mailCpt.boite != null ? mailCpt.boite : S.boite ? S.boite.filter((f) => f.nonLu).length : 0, avis: S.avis ? S.avis.filter((a) => a.recu_le && !a.publie).length : 0 };
}
function dessinerMenu() {
  const B = badges(), cur = VUES.find((x) => x[0] === vue);
  $('nav').innerHTML = VUES.map(([k, l, i, m]) => `<button type="button" data-act="aller" data-v="${k}" class="${m ? 'more' : ''}" ${vue === k ? 'aria-current="page"' : ''} aria-label="${l}"><svg viewBox="0 0 24 24">${ICO[i]}</svg><span class="t">${k === 'equipe' ? 'Équipe' : l}</span>${B[k] ? `<span class="n">${B[k]}</span>` : ''}</button>`).join('')
    + `<button type="button" class="plus" data-act="plus" aria-expanded="${plus}" ${cur && cur[3] ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24">${ICO.plus}</svg><span class="t">Plus</span></button>`;
  const mp = $('morepop'); mp.hidden = !plus;
  mp.innerHTML = VUES.filter((x) => x[3]).map(([k, l]) => `<button type="button" data-act="aller" data-v="${k}">${l}${B[k] ? ' · ' + B[k] : ''}</button>`).join('') + '<a href="/" target="_blank" rel="noopener">Voir le site ↗</a>';
  const alerte = B.demandes + B.avis + B.messagerie > 0; $('bn').hidden = !alerte;
  $('moi').textContent = (S.role === 'owner' ? 'Propriétaire' : 'Équipe') + ' · ' + S.moi;
  document.title = (B.demandes ? '(' + B.demandes + ') ' : '') + 'La Bôve';
  if (navigator.setAppBadge) { try { const n = B.demandes + B.taches; n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } catch (e) {} }
}
function lireAdresse() {
  const [v, id] = decodeURIComponent(location.hash.slice(1)).split('/');
  vue = VUES.some((x) => x[0] === v) ? v : 'jour';
  if (id && vue in SEL) SEL[vue] = id;
}
function aller(v, id) { const h = '#' + v + (id ? '/' + encodeURIComponent(id) : ''); plus = false; if (location.hash === h) rendre(true); else location.hash = h; }
function rendre(haut) {
  dessinerMenu();
  const cur = VUES.find((x) => x[0] === vue); $('vt').textContent = cur[1];
  const el = $('view'), y = el.scrollTop;
  try { el.innerHTML = V[vue](); } catch (e) { console.error(e); el.innerHTML = '<p class="err">Cette page n\'a pas pu s\'afficher. Rechargez l\'appli.</p>'; }
  if (APRES[vue]) APRES[vue]();
  el.scrollTop = haut ? 0 : y;
}
const V = {}, APRES = {}, ACT = {}, CHG = {}, INP = {};
let toastT = null;
function toast(t) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 4200); }
async function copier(t, msg) { try { await navigator.clipboard.writeText(t); toast(msg || 'Copié.'); return true; } catch (e) { toast('La copie a été refusée par le navigateur.'); return false; } }
const lienFiche = (v, id) => '#' + v + '/' + encodeURIComponent(id);

// ---------- la cloche : ce qui attend ----------
function dessinerPop() {
  const L = [], n = reqs().filter((r) => r.statut === 'nouvelle').sort((a, b) => (b.recu || '').localeCompare(a.recu || ''));
  n.slice(0, 6).forEach((r) => L.push([lienFiche('demandes', r.id), 'Nouvelle demande : ' + KLAB[r.type].toLowerCase() + ' · ' + r.noms, r.recu ? 'reçue le ' + fmt(r.recu) : '']));
  if (S.avis) S.avis.filter((a) => a.recu_le && !a.publie).forEach((a) => L.push(['#avis', 'Avis à lire : ' + (a.auteur || a.nom || 'client'), '★'.repeat(a.note || 0)]));
  if (S.boite) { const nl = mailCpt.boite != null ? mailCpt.boite : S.boite.filter((f) => f.nonLu).length; if (nl) L.push(['#messagerie', nl + ' e-mail' + (nl > 1 ? 's' : '') + ' non lu' + (nl > 1 ? 's' : ''), 'boîte du château']); }
  S.tk.filter((t) => !t.fait && !t.masque && t.pour === S.moi && t.date && t.date <= plusJ(auj(), 2)).forEach((t) => L.push(['#taches', 'Tâche : ' + t.titre, t.date < auj() ? 'en retard (' + fmt(t.date) + ')' : fmt(t.date)]));
  $('pop').innerHTML = '<h3>À voir</h3>' + (L.length ? L.map(([h, a, b]) => `<a href="${h}">${esc(a)}<small>${esc(b)}</small></a>`).join('') : '<p class="vide">Rien en attente.</p>')
    + `<div class="pied"><button class="lk" type="button" data-act="aller" data-v="equipe">Notifications sur cet appareil</button></div>`;
}

// ---------- Claude : fenêtre à droite, avec le compte Claude de chacun ----------
const lienClaude = () => sGet('localStorage', 'bove-claude') || 'https://claude.ai/new';
function ouvrirClaude() {
  const url = lienClaude(), tactile = matchMedia('(pointer:coarse)').matches;
  if (tactile || screen.availWidth < 1000) { window.open(url, '_blank', 'noopener'); return; }
  const w = Math.min(600, Math.round(screen.availWidth * 0.38)), l = (screen.availLeft || 0) + screen.availWidth - w;
  const f = window.open(url, 'claude-bove', `popup=yes,width=${w},height=${screen.availHeight},left=${l},top=${screen.availTop || 0}`);
  if (!f) window.open(url, '_blank', 'noopener');
}
async function copierPourClaude(t) { await copier(t, 'Texte copié : collez-le dans Claude.'); ouvrirClaude(); }
function ficheClaude() {
  const T = tarifs(), a = auj(), L = [];
  L.push('Château de la Bôve : fiche à garder pour répondre à mes questions (tarifs, contrats, conseils). Mise à jour le ' + fmt(a) + '.', '');
  L.push('LE DOMAINE', "- Bouconville-Vauclair (Aisne), à 35 min de Reims et 2 h de Paris. Château et parc classés Monument historique.",
    "- Loués : les extérieurs (allée de buis, cour d'honneur, parc). L'intérieur n'est pas loué (sauf tournage, au cas par cas).",
    '- Activités : mariages (week-end), séminaires (jusqu\'à 200 personnes), visites, tournages, deux logements.', '');
  L.push('LOGEMENTS', '- Maison de la Bôve : 14 voyageurs, 7 chambres. Dès 23 € par nuit et par personne (28 € à Pâques, 30 € à Noël et au Nouvel An).',
    "- Appartement de la Bôve : 4 personnes. 30 € par nuit et par personne à 2, 25 € à 3 ou 4.",
    '- Minimum 2 nuits (3 pendant les fêtes). Draps et serviettes compris. Annulation : 90 % remboursés à plus de 7 jours, 40 % à 7 jours ou moins.', '');
  L.push('TOURNAGES (tarifs de départ, hors taxes)', '- Jour de tournage en extérieur : ' + eur0(T.jour) + '. Intérieur en plus : +' + T.int + ' %. Montage et démontage : ' + T.montage + ' % du prix d\'un jour.',
    '- Dépôt de garantie : ' + eur0(T.caution) + '. Pièces exigées : Kbis de moins de 3 mois, attestation RC aux dates du tournage, convention signée, acompte.',
    '- Monument historique : rien de fixé ; autorisation de l\'UDAP de l\'Aisne pour une structure de plus de 20 m² plus d\'un mois, ou pour creuser ou couper un arbre.', '');
  L.push('À SAVOIR', '- Pas de société pour l\'instant : la famille est propriétaire. Franchise de TVA : repère de ' + eur0(TVA_SEUIL) + ' de chiffre d\'affaires (à vérifier avec le comptable).', '');
  const nv = reqs().filter((r) => r.statut === 'nouvelle' || r.statut === 'en-cours');
  if (nv.length) { L.push('DEMANDES EN COURS'); nv.forEach((r) => L.push('- ' + KLAB[r.type] + ' · ' + r.noms + ' · ' + (premierJour(r) ? fmt(premierJour(r)) : 'dates à fixer') + (r.invites ? ' · ' + r.invites : '') + ' · ' + ST[r.statut])); L.push(''); }
  const tg = S.tg.filter((t) => !['termine', 'annule'].includes(t.statut) && !t.ex);
  if (tg.length) { L.push('TOURNAGES EN COURS'); tg.forEach((t) => { const j = joursTg(t); L.push('- ' + (t.prod || 'Production') + ' · ' + (TG_ST[t.statut] || '') + (j.length ? ' · du ' + fmt(j[0].d) + ' au ' + fmt(j[j.length - 1].d) : '') + (t.budget ? ' · budget : ' + t.budget : '') + (t.montant ? ' · montant convenu : ' + eur0(t.montant) : '')); }); L.push(''); }
  const fin = finances(new Date().getFullYear());
  L.push('CHIFFRE D\'AFFAIRES ' + new Date().getFullYear() + ' : ' + eur0(fin.ca) + ' (encaissé : ' + eur0(fin.encaisse) + ').');
  return L.join('\n');
}

// ---------- notifications sur cet appareil ----------
const deb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const PREFS = [['demandes', 'Nouvelle demande (mariage, séminaire, visite)'], ['logements', "Demande de séjour (maison, appartement)"], ['paiements', 'Séjour payé par carte'], ['tournages', 'Tournage ajouté ou confirmé'], ['taches', "Tâche qui m'est confiée"], ['avis', 'Avis client reçu'], ['rappels', "Rappel la veille d'une arrivée, d'un repérage ou d'une tâche"]];
const PUSH = {
  dispo: () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  apple: () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  installee: () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  async abo() { if (!PUSH.dispo()) return null; const r = await navigator.serviceWorker.getRegistration('/'); return r ? r.pushManager.getSubscription() : null; },
  prefsLocales() { try { return JSON.parse(sGet('localStorage', 'bove-prefs') || '{}'); } catch (e) { return {}; } },
  appareil() { const u = navigator.userAgent; return (/iPad/.test(u) || (PUSH.apple() && !/iPhone/.test(u)) ? 'iPad' : /iPhone/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'PC' : 'Appareil'); },
  async activer() {
    if (!CLOUD) throw new Error('Les notifications marchent seulement sur la vraie appli en ligne.');
    if (Notification.permission === 'denied') throw new Error("Les notifications sont refusées pour cette appli. Autorisez-les dans les réglages de l'appareil, puis réessayez.");
    const p = await Notification.requestPermission(); if (p !== 'granted') throw new Error('Notifications non autorisées.');
    const r = await fetch(FN('notifier'), { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.anonKey }, body: '{"action":"cle"}' });
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.cle) throw new Error("La fonction « notifier » n'est pas encore installée dans Supabase (voir le guide).");
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' }); await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deb64(j.cle) });
    const { error } = await SB.from('abonnements').upsert({ endpoint: sub.endpoint, email: S.moi, abo: sub.toJSON(), prefs: PUSH.prefsLocales(), appareil: PUSH.appareil() });
    if (error) throw new Error("L'abonnement n'a pas pu être enregistré (tools/supabase/ajout-appli.sql est-il installé ?).");
  },
  async desactiver() { const s = await PUSH.abo(); if (!s) return; if (CLOUD) await SB.from('abonnements').delete().eq('endpoint', s.endpoint); await s.unsubscribe(); },
  async prefs(p) { sSet('localStorage', 'bove-prefs', JSON.stringify(p)); const s = await PUSH.abo(); if (s && CLOUD) await SB.from('abonnements').update({ prefs: p }).eq('endpoint', s.endpoint); },
  async essai() { const r = await fetch(FN('notifier'), { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.anonKey, Authorization: 'Bearer ' + (await jeton()) }, body: '{"action":"test"}' }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erreur || 'Échec.'); return j.envoye || 0; },
};
let installer = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installer = e; if (vue === 'equipe') rendre(); });

// ---------- clics et saisies : une seule écoute pour toute l'appli ----------
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!$('pop').hidden && !e.target.closest('#pop,#bell')) { $('pop').hidden = true; $('bell').setAttribute('aria-expanded', 'false'); }
  if (plus && !e.target.closest('#morepop,[data-act=plus]')) { plus = false; dessinerMenu(); }
  if (!b || b.tagName === 'FORM') return;
  const f = ACT[b.dataset.act]; if (!f) return;
  e.preventDefault();
  try { await f(b, e); } catch (x) { console.error(x); toast(x.message || 'Erreur.'); }
});
document.addEventListener('change', async (e) => { const f = CHG[e.target.dataset.ch]; if (f) { try { await f(e.target, e); } catch (x) { console.error(x); toast(x.message || 'Erreur.'); } } });
document.addEventListener('input', (e) => { const f = INP[e.target.dataset.in]; if (f) f(e.target, e); });
document.addEventListener('submit', async (e) => { const f = ACT[e.target.dataset.act]; if (!f) return; e.preventDefault(); try { await f(e.target, e); } catch (x) { console.error(x); toast(x.message || 'Erreur.'); } });
ACT.aller = (b) => aller(b.dataset.v, b.dataset.id);
ACT.plus = () => { plus = !plus; dessinerMenu(); };
window.addEventListener('hashchange', () => { lireAdresse(); rendre(true); $('pop').hidden = true; });

// ---------- AUJOURD'HUI ----------
function agenda(a, b) {
  const L = [], dans = (k) => okDate(k) && k >= a && k <= b;
  reqs().filter((r) => r.statut === 'confirmee').forEach((r) => {
    if (isLodg(r.type)) {
      if (dans(r.date)) L.push({ d: r.date, k: r.type, t: 'Arrivée', s: r.noms + (r.invites ? ', ' + r.invites : ''), h: lienFiche('demandes', r.id), note: r.paiement && r.paiement.etat === 'payé' ? 'payé par carte' : '' });
      if (dans(r.depart)) L.push({ d: r.depart, k: r.type, t: 'Départ', s: r.noms, h: lienFiche('demandes', r.id) });
    } else runs(reqKeys(r)).forEach(([x]) => { if (dans(x)) L.push({ d: x, k: r.type, t: KLAB[r.type], s: r.noms + (r.invites ? ', ' + r.invites : ''), h: lienFiche('demandes', r.id) }); });
  });
  ['gite', 'appart'].forEach((p) => ((S.kv.airbnb || {})[p] || []).forEach((s) => {
    if (dans(s.a)) L.push({ d: s.a, k: p, t: 'Arrivée Airbnb', s: p === 'gite' ? 'Maison' : 'Appartement', h: '#calendrier' });
    if (dans(s.b)) L.push({ d: s.b, k: p, t: 'Départ Airbnb', s: p === 'gite' ? 'Maison' : 'Appartement', h: '#calendrier' });
  }));
  S.tg.filter((t) => t.statut !== 'annule').forEach((t) => {
    const parType = {}; joursTg(t).forEach((j) => { (parType[j.t] = parType[j.t] || []).push(j.d); });
    Object.entries(parType).forEach(([ty, ds]) => runs(ds).forEach(([x, y]) => { if (dans(x)) L.push({ d: x, k: 'tournage', t: TG_J[ty] + (y !== x ? ' (jusqu\'au ' + fmtC(y) + ')' : ''), s: t.prod || 'Production', h: lienFiche('tournages', t.id), note: TG_BLOQUE(t.statut) ? '' : TG_ST[t.statut] }); }));
  });
  S.tk.filter((t) => !t.fait && !t.masque && dans(t.date) && (t.pour === S.moi || t.cat === 'menage')).forEach((t) => L.push({ d: t.date, k: t.cat === 'menage' ? 'menage' : 'visite', t: t.cat === 'menage' ? 'Ménage' : 'Tâche', s: t.titre + (t.pour !== S.moi ? ' · ' + nomDe(t.pour) : ''), h: '#taches' }));
  return L.sort((x, y) => x.d.localeCompare(y.d));
}
function aFaire() {
  const L = [], t = auj();
  const nv = reqs().filter((r) => r.statut === 'nouvelle').length;
  if (nv) L.push(`<a href="#demandes">${nv} demande${nv > 1 ? 's' : ''} sans réponse</a>`);
  if (S.avis) { const n = S.avis.filter((a) => a.recu_le && !a.publie).length; if (n) L.push(`<a href="#avis">${n} avis à lire</a>`); }
  S.tk.filter((x) => !x.fait && !x.masque && x.pour === S.moi).sort((a, b) => (a.date || '9').localeCompare(b.date || '9')).slice(0, 6)
    .forEach((x) => L.push(`<a href="#taches">${esc(x.titre)}</a>${x.date ? ' · ' + (x.date < t ? '<span class="st st-nouvelle">en retard</span>' : fmtC(x.date)) : ''}`));
  S.tg.filter((x) => TG_BLOQUE(x.statut) && x.statut !== 'termine').forEach((x) => {
    const j = joursTg(x)[0]; if (!j || j.d > plusJ(t, 45)) return;
    const manque = PIECES.filter((_, i) => i < 9 && !(x.pieces || {})[i]).length;
    if (manque) L.push(`<a href="${lienFiche('tournages', x.id)}">${esc(x.prod || 'Tournage')} : ${manque} pièce${manque > 1 ? 's' : ''} à recevoir</a>`);
  });
  return L;
}
V.jour = () => {
  const t = auj(), ag = agenda(t, plusJ(t, 7)), af = aFaire(), y = new Date().getFullYear(), f = finances(y), fp = finances(y - 1);
  const nv = reqs().filter((r) => r.statut === 'nouvelle').length, tgc = S.tg.filter((x) => ['reperage', 'devis', 'confirme'].includes(x.statut)).length;
  const occ = ['gite', 'appart'].filter((p) => gMap(p).has(t)).map((p) => p === 'gite' ? 'maison occupée' : 'appartement occupé');
  const resume = [nv ? nv + ' demande' + (nv > 1 ? 's' : '') + ' à traiter' : 'aucune demande en attente', tgc ? tgc + ' tournage' + (tgc > 1 ? 's' : '') + ' en cours' : '', ...occ].filter(Boolean).join(' · ');
  return `<div class="hero" style="background-image:url(/appli-img/domaine.jpg)"><div><h3>${esc(maj1(longue(t)))}</h3><p>${esc(resume)}</p></div></div>
  <div class="cols"><section class="sec"><h3>Les 7 prochains jours</h3>${ag.length ? `<ul class="ag">${ag.map((x) => `<li><time class="num">${fmtC(x.d)}<small>${D(x.d).toLocaleDateString('fr-FR', { weekday: 'long' })}</small></time><div><a href="${x.h}"><b>${esc(x.t)}</b> · ${esc(x.s)}</a><br><span class="k k-${x.k}">${esc(KLAB[x.k] || (x.k === 'menage' ? 'Ménage' : 'Tâche'))}${x.note ? ' · ' + esc(x.note) : ''}</span></div></li>`).join('')}</ul>` : '<p class="ex">Rien de prévu dans les 7 prochains jours.</p>'}</section>
  <div class="pile"><section class="sec"><h3>À faire</h3>${af.length ? `<ul class="todo">${af.map((x) => `<li><span>${x}</span></li>`).join('')}</ul>` : '<p class="ex">Rien en attente. Bravo !</p>'}<button class="lk" type="button" data-act="aller" data-v="taches">Toutes les tâches</button></section>
  <a class="sec carte" href="#finances"><span class="ex">Chiffre d'affaires ${y}</span><span class="num big">${eur0(f.ca)}</span>${fp.ca ? `<span class="${f.ca >= fp.ca ? 'up' : 'down'}">${f.ca >= fp.ca ? '+' : ''}${Math.round((f.ca / fp.ca - 1) * 100)} % par rapport à ${y - 1}</span>` : `<span class="ex">encaissé : ${eur0(f.encaisse)}</span>`}</a></div></div>`;
};

// ---------- DEMANDES ----------
let dType = 'tous', dSt = 'actives';
const typeOk = (r) => dType === 'tous' || (dType === 'log' ? isLodg(r.type) : r.type === dType);
const stOk = (r) => dSt === 'toutes' || (dSt === 'actives' ? ['nouvelle', 'en-cours'].includes(r.statut) : r.statut === dSt);
function datesTxt(r) {
  if (isLodg(r.type)) { if (!r.date) return 'Non précisé'; const n = r.depart ? nights(r.date, r.depart).length : 0; return r.depart ? periode(r.date, r.depart) + ' · ' + n + ' nuit' + (n > 1 ? 's' : '') : fmt(r.date); }
  if (r.type === 'visite') return r.date ? fmt(r.date) : 'À fixer';
  const ks = reqKeys(r); if (!ks.length) return 'Dates flexibles';
  return runs(ks).map(([a, b]) => periode(a, b)).join(', ') + (ks.length > 1 ? ' · ' + ks.length + ' jours' : '');
}
V.demandes = () => {
  const L = reqs().filter((r) => typeOk(r) && stOk(r)).sort((a, b) => (a.statut === 'nouvelle' ? 0 : 1) - (b.statut === 'nouvelle' ? 0 : 1) || (premierJour(a) || '9').localeCompare(premierJour(b) || '9'));
  if (!SEL.demandes || !reqs().some((r) => r.id === SEL.demandes)) SEL.demandes = L[0] ? L[0].id : null;
  const r = reqs().find((x) => x.id === SEL.demandes);
  return `<div class="barre"><div class="filt">${[['tous', 'Toutes'], ['mariage', 'Mariages'], ['seminaire', 'Séminaires'], ['visite', 'Visites'], ['log', 'Logements']].map(([k, l]) => `<button type="button" data-act="dtype" data-k="${k}" aria-pressed="${dType === k}">${l}</button>`).join('')}</div>
  <div class="filt">${[['actives', 'À traiter'], ['confirmee', 'Confirmées'], ['toutes', 'Toutes']].map(([k, l]) => `<button type="button" data-act="dst" data-k="${k}" aria-pressed="${dSt === k}">${l}</button>`).join('')}</div></div>
  <div class="cols"><div>${L.length ? `<table class="tbl"><thead><tr><th>Client</th><th>Dates</th><th>Statut</th></tr></thead><tbody>${L.map((x) => `<tr data-act="dsel" data-id="${esc(x.id)}" data-ouvre="1" aria-selected="${x.id === SEL.demandes}"><td><b>${esc(x.noms)}</b><br><span class="k k-${x.type}">${KLAB[x.type]}${x.langue === 'en' ? ' · en anglais' : x.langue === 'es' ? ' · en espagnol' : ''}</span></td><td>${esc(isLodg(x.type) && x.date && x.depart ? fmtC(x.date) + ' → ' + fmt(x.depart) : x.type === 'visite' ? 'À fixer' : premierJour(x) ? fmt(premierJour(x)) : 'Flexibles')}</td><td><span class="st st-${x.statut}">${ST[x.statut] || x.statut}</span>${x.paiement && x.paiement.etat === 'payé' ? '<br><span class="ex">payé par carte</span>' : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="sec vide">Aucune demande ici.</div>'}</div>
  <div>${r ? ficheDemande(r) : '<div class="sec vide">Choisissez une demande.</div>'}</div></div>`;
};
function ficheDemande(r) {
  const ev = !isLodg(r.type) && r.type !== 'visite', p = r.paiement, mt = montantDemande(r), enc = encaisseDemande(r);
  const lignes = [['Dates', datesTxt(r)], [r.type === 'seminaire' ? 'Participants' : isLodg(r.type) ? 'Voyageurs' : 'Invités', r.invites], ['Formule', r.formule], ['Cérémonie', r.ceremonie], ['Projet', r.projet],
    ['E-mail', r.email ? `<a href="mailto:${esc(r.email)}">${esc(r.email)}</a>` : '', 1], ['Téléphone', r.tel ? `<a href="tel:${esc(r.tel.replace(/\s/g, ''))}">${esc(r.tel)}</a>` : 'Non renseigné', 1], ['Reçue le', fmt(r.recu)]].filter((x) => x[1]);
  return `<section class="sec"><span class="k k-${r.type}">${KLAB[r.type]}${r.langue === 'en' ? ' · répondre en anglais' : r.langue === 'es' ? ' · répondre en espagnol' : ''}</span>
  <h3 style="margin:8px 0 14px;font-size:28px">${esc(r.noms)}</h3>
  <dl>${lignes.map(([a, b, html]) => `<dt>${a}</dt><dd>${html ? b : esc(b)}</dd>`).join('')}</dl>
  ${r.msg ? `<p class="msg">« ${esc(r.msg)} »</p>` : ''}
  ${blocPaiement(r)}
  ${ev ? `<label class="ck" style="border:0"><input type="checkbox" data-ch="dvisite" ${r.visite ? 'checked' : ''} ${r.statut === 'confirmee' ? 'disabled' : ''}> Visite du site effectuée</label>` : ''}
  <label class="f">Statut<select data-ch="dstatut">${Object.entries(ST).map(([k, l]) => `<option value="${k}" ${k === r.statut ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <p class="err" id="d-err" hidden></p>
  <p class="ex" style="margin-top:8px">${ev ? (r.statut === 'confirmee' ? 'Jours bloqués dans le calendrier.' : 'La demande se confirme après la visite du site ; ses jours se bloquent alors tout seuls.') : isLodg(r.type) ? (r.statut === 'confirmee' ? 'Nuits bloquées dans le calendrier de ' + LOGT[r.type] + '.' : 'En la confirmant, les nuits se bloquent toutes seules.') : 'Une visite ne bloque aucune date.'}</p>
  ${r.type !== 'visite' ? `<div class="pay" style="margin-top:16px"><h3 class="h3" style="font-size:21px">Montant et paiements</h3>
   <label class="f">Montant convenu (€)${p && p.etat === 'payé' ? ' : payé par carte' : ''}<input class="in" inputmode="decimal" data-ch="dmontant" value="${r.montant != null && r.montant !== '' ? esc(r.montant) : ''}" placeholder="${p && p.montant ? esc(p.montant) : 'à saisir'}"></label>
   ${listePaiements(r.encaisse, 'dpaysuppr')}
   <form class="ajout" data-act="dpayajout" style="margin-top:8px"><label class="f">Reçu le<input type="date" name="le" value="${auj()}"></label><label class="f">Montant (€)<input name="m" inputmode="decimal" required></label><label class="f">Note<input name="n" placeholder="acompte, solde…"></label><button class="btn o" type="submit">Ajouter</button></form>
   <p class="ex" style="margin-top:6px">${mt ? 'Encaissé : ' + eur(enc) + ' sur ' + eur(mt) + (mt - enc > 0 ? ' · reste ' + eur(mt - enc) : ' · tout est réglé') : 'Le montant saisi ici compte dans Finances.'}</p></div>` : ''}
  <div class="btns" style="margin-top:16px">${r.email ? `<a class="btn o" href="mailto:${esc(r.email)}?subject=${encodeURIComponent('Château de la Bôve')}">Écrire au client</a>` : ''}<button class="btn o" type="button" data-act="dclaude">Copier et demander à Claude</button></div></section>`;
}
const listePaiements = (L, act) => (L && L.length) ? `<ul>${L.map((e) => `<li><span>${fmt(e.le)}${e.note ? ' · ' + esc(e.note) : ''}</span><span><b class="num" style="font-size:18px">${eur(e.montant)}</b> <button class="x" type="button" data-act="${act}" data-id="${esc(e.id)}" aria-label="Retirer ce paiement">×</button></span></li>`).join('')}</ul>` : '';
function blocPaiement(r) {
  const p = r.paiement; if (!p || !p.etat || p.etat === 'en attente') return '';
  if (p.etat === 'remboursé') return `<div class="encadre"><p><b>Paiement :</b> ${eur(p.montant)} payés par carte, puis remboursés le ${fmt(p.rembourse_le)}.</p><p>Remboursé : ${eur(p.rembourse)} (${Math.round(p.part * 100)} %). Vous gardez ${eur(p.garde)} (avant les frais Stripe).</p></div>`;
  const part = partRemb(r.date), rb = Math.round(p.montant * part * 100) / 100;
  return `<div class="encadre"><p><b>Payé par carte :</b> ${eur(p.montant)} le ${fmt(p.le)}.</p>${p.conflit ? '<p class="err">Attention : ces nuits étaient déjà prises au moment du paiement. Vérifiez le calendrier.</p>' : ''}
  <p class="ex">Si le client annule aujourd'hui : remboursement de ${eur(rb)} (${Math.round(part * 100)} %). Si c'est vous qui annulez, remboursez la totalité.</p>
  <div class="btns" style="margin-top:8px"><button class="btn o" type="button" data-act="rembourser">Annuler et rembourser ${Math.round(part * 100)} %</button><button class="btn o" type="button" data-act="rembourser" data-total="1">Rembourser en totalité</button></div></div>`;
}
const JOURS_LIMITE = 7, REMB_AVANT = 0.9, REMB_APRES = 0.4;
function partRemb(arr) { const a = D(arr), t = D(auj()); return Math.round((a - t) / 864e5) > JOURS_LIMITE ? REMB_AVANT : REMB_APRES; }
const dCur = () => reqs().find((x) => x.id === SEL.demandes);
const dErr = (t) => { const e = $('d-err'); if (e) { e.textContent = t; e.hidden = !t; } };
ACT.dtype = (b) => { dType = b.dataset.k; rendre(); };
ACT.dst = (b) => { dSt = b.dataset.k; rendre(); };
ACT.dsel = (b) => { SEL.demandes = b.dataset.id; history.replaceState(null, '', lienFiche('demandes', b.dataset.id)); rendre(); if (matchMedia('(max-width:1000px)').matches) document.querySelector('.cols>div:last-child').scrollIntoView({ block: 'start' }); };
CHG.dvisite = (i) => { const r = dCur(); r.visite = i.checked; DB.majDemande(r); rendre(); };
CHG.dmontant = (i) => { const r = dCur(); r.montant = i.value.trim() === '' ? '' : nombre(i.value); DB.majDemande(r); rendre(); };
ACT.dpayajout = (f) => { const r = dCur(), m = nombre(f.m.value); if (!m) return toast('Indiquez un montant.'); r.encaisse = [...(r.encaisse || []), { id: nid('e'), le: f.le.value || auj(), montant: m, note: f.n.value.trim().slice(0, 80) }]; DB.majDemande(r); rendre(); };
ACT.dpaysuppr = (b) => { if (!confirm('Retirer ce paiement ?')) return; const r = dCur(); r.encaisse = (r.encaisse || []).filter((e) => e.id !== b.dataset.id); DB.majDemande(r); rendre(); };
ACT.dclaude = () => { const r = dCur(); copierPourClaude(`Demande reçue au château de la Bôve (${KLAB[r.type]}) :\n- Client : ${r.noms}\n- Dates : ${datesTxt(r)}\n- Personnes : ${r.invites || ''}\n- Formule : ${r.formule || ''}\n- Statut : ${ST[r.statut]}\n- Message du client : ${r.msg || '(aucun)'}\n\nAide-moi à lui répondre.`); };
CHG.dstatut = (s) => {
  const r = dCur(), v = s.value; dErr('');
  const refuse = (t) => { s.value = r.statut; dErr(t); };
  if (r.paiement && r.paiement.etat === 'payé' && v !== 'confirmee') return refuse('Ce séjour est payé par carte : utilisez « Annuler et rembourser », qui libère aussi les nuits.');
  if (v === 'confirmee' && !isLodg(r.type) && r.type !== 'visite' && !r.visite) return refuse('Cochez « Visite du site effectuée » avant de confirmer et de bloquer ces dates.');
  if (v === 'confirmee' && r.type !== 'visite') {
    const G = isLodg(r.type), bm = G ? gMap(r.type) : blockedMap(), ks = reqKeys(r);
    const c = ks.map((k) => [k, bm.get(k)]).find(([, b]) => b && ((b.type === 'conf' && b.id !== r.id) || b.type === 'airbnb' || b.kind === 'tournage'));
    if (c) { const b = c[1]; return refuse('Le ' + longue(c[0]) + ' est déjà pris : ' + (b.type === 'airbnb' ? 'réservation Airbnb' : b.kind === 'tournage' ? 'tournage ' + b.label : b.label) + '.'); }
    if (G) DB.kvSet(r.type + '-bloques', blocs(r.type + '-bloques').filter((x) => !(x.days || []).some((k) => ks.includes(k))), false);
    else DB.kvSet('bloques', blocs('bloques').filter((x) => x.kind === 'tournage' || !(x.days || []).some((k) => ks.includes(k))), false);
    r.fin = dernierJour(r);
  }
  r.statut = v; DB.majDemande(r); rendre();
  if (v === 'confirmee') menageAuto();
};
ACT.rembourser = async (b) => {
  const r = dCur(), p = r.paiement, total = !!b.dataset.total, m = total ? p.montant : Math.round(p.montant * partRemb(r.date) * 100) / 100;
  if (!confirm('Annuler le séjour de ' + r.noms + ' et rembourser ' + eur(m) + ' sur sa carte ?\n\nLes nuits seront libérées. Cette action est définitive.')) return;
  b.disabled = true;
  const res = await fetch(FN('paiement'), { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.anonKey, Authorization: 'Bearer ' + (await jeton()) }, body: JSON.stringify({ action: 'rembourser', id: r.id, total }) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) { b.disabled = false; throw new Error(j.erreur || 'Le remboursement a échoué.'); }
  await DB.charger(); rendre(); toast('Remboursement effectué.');
};

// ---------- CALENDRIER : tout sur un seul calendrier ----------
const CAL = { mois: '', filtre: 'tout', jour: '', mode: '', ancre: '', msg: '' };
const BLOQ = { mariage: 'Mariage', seminaire: 'Séminaire', tournage: 'Tournage', gite: 'Maison', appart: 'Appartement' };
function entreesDuJour(k, bm, gm, ga) {
  const L = [], f = CAL.filtre, b = bm.get(k);
  if (b && (f === 'tout' || (f === 'ev' && b.kind !== 'tournage') || (f === 'tg' && b.kind === 'tournage'))) {
    if (b.kind === 'tournage' && b.tid) { const t = S.tg.find((x) => x.id === b.tid), j = t && (t.jours || []).find((x) => x.d === k); L.push({ c: 'tg', man: 0, txt: (j ? TG_J[j.t] : 'Tournage') + ' · ' + b.label, h: t ? lienFiche('tournages', t.id) : '', g: -1 }); }
    else if (b.kind === 'tournage') L.push({ c: 'tg', man: 1, txt: 'Tournage bloqué' + (b.label && b.label !== 'Tournage' ? ' · ' + b.label : ''), h: '', g: b.g, cle: 'bloques' });
    else L.push({ c: b.kind, man: b.type === 'man', txt: b.type === 'man' ? BLOQ[b.kind] + ' bloqué' : KLAB[b.kind] + ' · ' + b.label, h: b.id ? lienFiche('demandes', b.id) : '', g: b.type === 'man' ? b.g : -1, cle: 'bloques' });
  }
  if (f === 'tout' || f === 'tg') S.tg.filter((t) => t.statut !== 'annule').forEach((t) => (t.jours || []).forEach((j) => {
    if (j.d !== k || (TG_BLOQUE(t.statut) && j.t !== 'reperage')) return;
    L.push({ c: 'tg', rep: 1, txt: TG_J[j.t] + ' · ' + (t.prod || 'Production') + (TG_BLOQUE(t.statut) ? '' : ' (prévu)'), h: lienFiche('tournages', t.id), g: -1 });
  }));
  if (f === 'tout' || f === 'log') [['gite', gm], ['appart', ga]].forEach(([p, m]) => {
    const x = m.get(k); if (!x) return;
    L.push({ c: p, man: x.type === 'man', txt: (p === 'gite' ? 'Maison' : 'Appart.') + ' · ' + (x.type === 'man' ? 'bloquée' : x.type === 'airbnb' ? 'Airbnb' : x.label), h: x.id ? lienFiche('demandes', x.id) : '', g: x.type === 'man' ? x.g : -1, cle: p + '-bloques', airbnb: x.type === 'airbnb' });
  });
  if (f === 'tout' || f === 'log') S.tk.filter((t) => t.cat === 'menage' && t.date === k && !t.masque).forEach((t) => L.push({ c: 'menage', txt: 'Ménage · ' + (t.titre.includes('maison') ? 'maison' : 'appart.') + (t.fait ? ' ✓' : ''), h: '#taches', g: -1 }));
  return L;
}
const COUL = { mariage: '--mar', seminaire: '--sem', gite: '--lod', appart: '--lod', tg: '--tg', menage: '--men', visite: '--muted' };
V.calendrier = () => {
  if (!CAL.mois) CAL.mois = auj().slice(0, 8) + '01';
  const m0 = D(CAL.mois), y = m0.getFullYear(), mo = m0.getMonth(), bm = blockedMap(), gm = gMap('gite'), ga = gMap('appart'), t = auj();
  let g = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((x) => `<div class="h">${x}</div>`).join('');
  const lead = (m0.getDay() + 6) % 7, nb = new Date(y, mo + 1, 0).getDate();
  for (let i = 0; i < lead; i++) g += '<div class="c o" aria-hidden="true"></div>';
  const [ra, rb] = CAL.ancre && CAL.survol ? [CAL.ancre, CAL.survol].sort() : ['', ''];
  for (let i = 1; i <= nb; i++) {
    const k = iso(new Date(y, mo, i, 12)), E = entreesDuJour(k, bm, gm, ga);
    const cl = ['c', k === t ? 'auj' : '', k === CAL.jour ? 'sel' : '', k === CAL.ancre || (ra && k >= ra && k <= rb) ? 'rng' : ''].join(' ');
    g += `<button type="button" class="${cl}" data-act="cjour" data-k="${k}" aria-label="${esc(longue(k))}${E.length ? ' : ' + esc(E.map((e) => e.txt).join(', ')) : ''}"><b>${i}</b>${E.slice(0, 4).map((e) => `<span class="e${e.man ? ' man' : ''}${e.rep ? ' rep' : ''}" style="--c:var(${COUL[e.c] || '--muted'})">${esc(e.txt)}</span>`).join('')}${E.length > 4 ? `<span class="ex">+${E.length - 4}</span>` : ''}</button>`;
  }
  const fin = (lead + nb) % 7; if (fin) for (let i = fin; i < 7; i++) g += '<div class="c o" aria-hidden="true"></div>';
  const jour = CAL.jour ? entreesDuJour(CAL.jour, bm, gm, ga) : null;
  return `<div class="barre"><div class="filt">${[['tout', 'Tout'], ['ev', 'Mariages et séminaires'], ['log', 'Logements'], ['tg', 'Tournages']].map(([k, l]) => `<button type="button" data-act="cfiltre" data-k="${k}" aria-pressed="${CAL.filtre === k}">${l}</button>`).join('')}</div>
  <div class="outils">${CAL.mode ? `<span class="info">${esc(CAL.msg)}</span><button class="btn o" type="button" data-act="cmode" data-k="">Annuler</button>` : '<span class="ex">Bloquer :</span>' + Object.entries(BLOQ).map(([k, l]) => `<button class="btn o" type="button" data-act="cmode" data-k="${k}">${l}</button>`).join('') + '<button class="btn d" type="button" data-act="cmode" data-k="debloquer">Débloquer</button>'}</div></div>
  ${CAL.msg && !CAL.mode ? `<p class="${CAL.err ? 'err' : 'okm'}">${esc(CAL.msg)}</p>` : ''}
  <section class="sec"><div class="calh"><h3>${maj1(m0.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))}</h3><button class="ib" type="button" data-act="cmois" data-n="-1" aria-label="Mois précédent">‹</button><button class="btn o" type="button" data-act="cmois" data-n="0">Aujourd'hui</button><button class="ib" type="button" data-act="cmois" data-n="1" aria-label="Mois suivant">›</button></div>
  <div class="cal">${g}</div>
  <div class="leg"><span class="k k-mariage">Mariage</span><span class="k k-seminaire">Séminaire</span><span class="k k-gite">Maison, appartement, Airbnb</span><span class="k k-tournage">Tournage</span><span class="k k-menage">Ménage</span><span class="ex">Rayé : bloqué à la main (bouton « Débloquer » pour libérer). Pointillé : prévu, pas encore confirmé.</span></div>
  ${jour ? `<div class="jour"><h3 class="h3" style="font-size:21px">${esc(maj1(longue(CAL.jour)))}</h3>${jour.length ? `<ul>${jour.map((e) => `<li><span class="k" style="--c:var(${COUL[e.c] || '--muted'})">${e.h ? `<a href="${e.h}">${esc(e.txt)}</a>` : esc(e.txt)}${e.airbnb ? ' · à modifier sur Airbnb' : ''}</span>${e.g >= 0 ? `<button class="btn d" type="button" data-act="cdebloque" data-cle="${e.cle}" data-g="${e.g}">Débloquer</button>` : ''}</li>`).join('')}</ul>` : '<p class="ex">Rien ce jour-là.</p>'}</div>` : ''}
  <p class="ex" style="margin-top:12px">Les visiteurs du site voient seulement « Réservé ». ${(S.kv.airbnb || {}).maj ? 'Airbnb synchronisé le ' + new Date(S.kv.airbnb.maj).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '.' : 'Airbnb : à relier dans Équipe et réglages.'}</p></section>`;
};
ACT.cfiltre = (b) => { CAL.filtre = b.dataset.k; rendre(); };
ACT.cmois = (b) => { const n = +b.dataset.n, m = D(CAL.mois); CAL.mois = n ? iso(new Date(m.getFullYear(), m.getMonth() + n, 1, 12)) : auj().slice(0, 8) + '01'; rendre(); };
ACT.cmode = (b) => { CAL.mode = b.dataset.k; CAL.ancre = ''; CAL.survol = ''; CAL.err = 0; CAL.msg = !CAL.mode ? '' : CAL.mode === 'debloquer' ? 'Débloquer : touchez un jour bloqué (rayé). Toute la période bloquée avec lui sera libérée.' : 'Bloquer : ' + BLOQ[CAL.mode] + '. Touchez le premier jour, puis le dernier (deux fois le même jour pour un seul jour' + (CAL.mode === 'mariage' ? ', ou le week-end entier' : '') + ').'; rendre(); };
const voirJour = () => { const j = document.querySelector('.jour'); if (j) j.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
ACT.cjour = async (b) => {
  const k = b.dataset.k;
  if (CAL.mode === 'debloquer') {
    const E = entreesDuJour(k, blockedMap(), gMap('gite'), gMap('appart')).filter((e) => e.g >= 0);
    if (!E.length) { CAL.msg = 'Rien de bloqué à la main le ' + longue(k) + '. Une réservation confirmée se libère en changeant son statut, un tournage depuis sa fiche.'; CAL.err = 1; CAL.mode = ''; CAL.jour = k; rendre(); voirJour(); return; }
    CAL.mode = ''; CAL.jour = k;
    for (const e of E) { const L = blocs(e.cle).slice(), x = L[e.g]; if (!x) continue; const d = (x.days || []).slice().sort(); if (!confirm('Débloquer ' + e.txt.toLowerCase() + ', ' + periode(d[0], d[d.length - 1]).toLowerCase() + ' ?')) continue; L.splice(e.g, 1); await DB.kvSet(e.cle, L); }
    CAL.msg = 'Fait.'; CAL.err = 0; rendre(); return;
  }
  if (!CAL.mode) { CAL.jour = CAL.jour === k ? '' : k; CAL.msg = ''; rendre(); if (CAL.jour) voirJour(); return; }
  if (!CAL.ancre) { CAL.ancre = k; CAL.msg = 'Début : ' + longue(k) + '. Touchez le dernier jour.'; rendre(); return; }
  const [a, z] = [CAL.ancre, k].sort(), p = CAL.mode, lodg = isLodg(p);
  const want = a === z ? (p === 'mariage' ? weDays(a) : [a]) : rangeDays(a, z);
  const m = lodg ? gMap(p) : blockedMap(), c = want.find((x) => m.has(x));
  CAL.ancre = ''; CAL.mode = '';
  if (c) { const x = m.get(c); CAL.err = 1; CAL.msg = 'Impossible : le ' + longue(c) + ' est déjà pris (' + (x.type === 'airbnb' ? 'Airbnb' : x.label) + '). Rien n\'a été bloqué.'; rendre(); return; }
  let label = '';
  if (p === 'tournage') { label = (prompt('Nom de la production (facultatif) :', '') || '').trim().slice(0, 60); }
  if (lodg) DB.kvSet(p + '-bloques', [...blocs(p + '-bloques'), { days: want }]); else DB.kvSet('bloques', [...blocs('bloques'), p === 'tournage' ? { kind: p, days: want, label: label || 'Tournage' } : { kind: p, days: want }]);
  CAL.err = 0; CAL.msg = BLOQ[p] + ' : ' + periode(want[0], want[want.length - 1]).toLowerCase() + ' bloqué. Les visiteurs voient « Réservé ». Pour libérer ces dates : bouton « Débloquer ».'; CAL.jour = want[0]; rendre(); voirJour();
};
document.addEventListener('mouseover', (e) => { if (!CAL.ancre) return; const b = e.target.closest('[data-act=cjour]'); if (b && CAL.survol !== b.dataset.k) { CAL.survol = b.dataset.k; rendre(); } });
ACT.cdebloque = (b) => {
  const cle = b.dataset.cle, g = +b.dataset.g, L = blocs(cle).slice(), x = L[g]; if (!x) return;
  const d = (x.days || []).slice().sort(); if (!confirm('Débloquer ' + periode(d[0], d[d.length - 1]).toLowerCase() + ' ?')) return;
  L.splice(g, 1); DB.kvSet(cle, L); CAL.msg = 'Dates débloquées.'; CAL.err = 0; rendre();
};

// ---------- TÂCHES ----------
let tkF = 'afaire', tkV = 'liste';
const TK_CAT = { menage: 'Ménage et linge', accueil: 'Accueil', client: 'Clients', tournage: 'Tournage', entretien: 'Entretien', autre: 'Autre' };
V.taches = () => {
  if (!S.tkOK) return '<div class="sec"><h3>Tâches</h3><p class="err">Les tâches ne sont pas encore installées dans Supabase. Suivez le guide : tools/supabase/INSTALLATION-APPLI.md (étape 1).</p></div>';
  const F = { afaire: (x) => !x.fait, miennes: (x) => !x.fait && x.pour === S.moi, menage: (x) => !x.fait && x.cat === 'menage', faites: (x) => x.fait };
  const L = S.tk.filter((x) => !x.masque).filter(F[tkF]).sort((a, b) => tkF === 'faites' ? (b.date || '').localeCompare(a.date || '') : (a.date || '9999').localeCompare(b.date || '9999'));
  const t = auj(), qui = [...S.eq.map((e) => e.email)];
  const ligne = (x) => `<span class="${x.fait ? 'fait' : ''}">${esc(x.titre)}</span><br><span class="ex">${esc(TK_CAT[x.cat] || '')}${x.detail ? ' · ' + esc(x.detail) : ''}${x.auto ? ' · créée toute seule' : ''}${x.ex ? ' · exemple' : ''}</span>`;
  const quand = (x) => x.date ? (x.date < t && !x.fait ? `<span class="st st-nouvelle">${fmtC(x.date)}</span>` : fmtC(x.date)) : '';
  return `<div class="barre"><div class="filt">${[['afaire', 'À faire'], ['miennes', 'Les miennes'], ['menage', 'Ménage et linge'], ['faites', 'Faites']].map(([k, l]) => `<button type="button" data-act="tkf" data-k="${k}" aria-pressed="${tkF === k}">${l}</button>`).join('')}</div>
  <div class="filt">${[['liste', 'Liste'], ['qui', 'Par personne']].map(([k, l]) => `<button type="button" data-act="tkv" data-k="${k}" aria-pressed="${tkV === k}">${l}</button>`).join('')}</div></div>
  <form class="sec add" data-act="tkajout"><label class="f l">Nouvelle tâche<input name="titre" maxlength="140" placeholder="Ex. : tondre l'allée avant le mariage" required></label>
  <label class="f">Pour<select name="pour">${qui.map((e) => `<option value="${esc(e)}" ${e === S.moi ? 'selected' : ''}>${esc(nomDe(e))}</option>`).join('')}</select></label>
  <label class="f">Pour le<input type="date" name="date"></label>
  <label class="f">Type<select name="cat">${Object.entries(TK_CAT).filter(([k]) => k !== 'menage').map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}<option value="menage">Ménage et linge</option></select></label>
  <button class="btn" type="submit">Ajouter</button></form>
  ${tkV === 'liste' ? (L.length ? `<table class="tbl"><thead><tr><th style="width:44px"></th><th>Tâche</th><th>Pour</th><th>Date</th><th style="width:44px"></th></tr></thead><tbody>${L.map((x) => `<tr><td><input type="checkbox" data-ch="tkfait" data-id="${esc(x.id)}" ${x.fait ? 'checked' : ''} aria-label="Fait" style="width:20px;height:20px;accent-color:#2F4A35"></td><td>${ligne(x)}</td><td><select class="in" data-ch="tkpour" data-id="${esc(x.id)}" aria-label="Pour qui" style="padding:5px;min-width:90px">${qui.map((e) => `<option value="${esc(e)}" ${e === x.pour ? 'selected' : ''}>${esc(nomDe(e))}</option>`).join('')}</select></td><td style="white-space:nowrap">${quand(x)}</td><td><button class="x" type="button" data-act="tksuppr" data-id="${esc(x.id)}" aria-label="Supprimer">×</button></td></tr>`).join('')}</tbody></table>` : '<div class="sec vide">Rien ici.</div>')
   : `<div class="grille">${[...qui, ''].map((q) => { const M = L.filter((x) => (x.pour || '') === q); if (!q && !M.length) return ''; return `<section class="sec"><h3 style="font-size:21px">${esc(q ? nomDe(q) : 'Personne')}</h3>${M.map((x) => `<label class="ck"><input type="checkbox" data-ch="tkfait" data-id="${esc(x.id)}" ${x.fait ? 'checked' : ''}><span>${ligne(x)}${x.date ? '<br><span class="ex">' + quand(x) + '</span>' : ''}</span></label>`).join('') || '<p class="ex">Rien à faire.</p>'}</section>`; }).join('')}</div>`}
  <p class="ex" style="margin-top:12px">Après chaque départ de la maison ou de l'appartement (site ou Airbnb), la tâche « Ménage et linge » se crée toute seule pour la personne choisie dans Équipe et réglages${(appli().menage || {}).gite ? '' : ' (pour l\'instant : le propriétaire)'}.</p>`;
};
ACT.tkf = (b) => { tkF = b.dataset.k; rendre(); };
ACT.tkv = (b) => { tkV = b.dataset.k; rendre(); };
const tkCur = (id) => S.tk.find((x) => x.id === id);
ACT.tkajout = async (f) => {
  const titre = f.titre.value.trim(); if (!titre) return;
  const o = { id: nid('tk'), titre: titre.slice(0, 140), pour: f.pour.value, date: f.date.value || '', cat: f.cat.value, par: S.moi, cree: new Date().toISOString() };
  if (await DB.sauver('taches', o)) { if (o.pour !== S.moi) prevenir({ type: 'taches', pour: o.pour, titre: 'Nouvelle tâche pour toi', texte: o.titre + (o.date ? ' · ' + fmt(o.date) : ''), url: '/appli#taches', cle: 'tache-' + o.id }); toast('Tâche ajoutée.'); }
  rendre();
};
CHG.tkfait = async (i) => { const x = tkCur(i.dataset.id); x.fait = i.checked ? 1 : 0; x.fait_le = i.checked ? auj() : ''; x.fait_par = i.checked ? S.moi : ''; await DB.sauver('taches', x); rendre(); };
CHG.tkpour = async (s) => { const x = tkCur(s.dataset.id); x.pour = s.value; await DB.sauver('taches', x); if (x.pour !== S.moi) prevenir({ type: 'taches', pour: x.pour, titre: 'Tâche confiée', texte: x.titre, url: '/appli#taches', cle: 'tache-' + x.id + '-' + x.pour }); rendre(); };
ACT.tksuppr = async (b) => {
  const x = tkCur(b.dataset.id); if (!confirm('Supprimer la tâche « ' + x.titre + ' » ?')) return;
  if (x.auto) { x.masque = 1; await DB.sauver('taches', x); } else await DB.suppr('taches', x.id); // une tâche automatique ne doit pas revenir
  rendre();
};

// ---------- TOURNAGES ----------
let tgTab = 'fiche', tgType = 'tournage', tgMois = '', tgMsg = '', tgVoir = 'encours';
const tgCur = () => S.tg.find((x) => x.id === SEL.tournages);
function devisTg(t) {
  const T = tarifs(), d = t.devis || {}, J = joursTg(t), n = (ty) => J.filter((j) => j.t === ty).length;
  const v = { m: d.m ?? n('montage'), t: d.t ?? n('tournage'), dm: d.dm ?? n('demontage'), px: d.px ?? T.jour, int: d.int ?? (t.zones === 'int'), mn: d.mn ?? 0, mp: d.mp ?? 0, an: d.an ?? 0, ap: d.ap ?? 0, cau: d.cau ?? T.caution };
  const j = v.px * (v.int ? 1 + T.int / 100 : 1);
  const L = [['Tournage, ' + v.t + ' jour' + (v.t > 1 ? 's' : '') + (v.int ? ' (intérieur compris)' : ''), v.t * j], ['Montage et démontage, ' + (v.m + v.dm) + ' jour' + (v.m + v.dm > 1 ? 's' : '') + ' à ' + T.montage + ' %', (v.m + v.dm) * j * T.montage / 100]];
  if (v.mn && v.mp) L.push(['Maison, ' + v.mn + ' nuit' + (v.mn > 1 ? 's' : '') + ' × ' + v.mp + ' pers.', v.mn * v.mp * T.maison]);
  if (v.an && v.ap) L.push(['Appartement, ' + v.an + ' nuit' + (v.an > 1 ? 's' : '') + ' × ' + v.ap + ' pers.', v.an * v.ap * T.appart]);
  return { v, L, total: Math.round(somme(L.map((x) => x[1]))) };
}
const encaisseTg = (t) => somme((t.encaisse || []).map((e) => nombre(e.montant)));
V.tournages = () => {
  if (!S.tgOK) return '<div class="sec"><h3>Tournages</h3><p class="err">Les tournages ne sont pas encore installés dans Supabase. Suivez le guide : tools/supabase/INSTALLATION-APPLI.md (étape 1).</p></div>';
  const ordre = (t) => (joursTg(t)[0] || {}).d || '9999';
  const L = S.tg.filter((t) => tgVoir === 'tous' || (tgVoir === 'encours' ? !['termine', 'annule'].includes(t.statut) : ['termine', 'annule'].includes(t.statut))).sort((a, b) => ordre(a).localeCompare(ordre(b)));
  if (!SEL.tournages || !S.tg.some((t) => t.id === SEL.tournages)) SEL.tournages = L[0] ? L[0].id : null;
  const t = tgCur();
  return `<div class="barre"><div class="filt">${[['encours', 'En cours'], ['fini', 'Terminés et annulés'], ['tous', 'Tous']].map(([k, l]) => `<button type="button" data-act="tgvoir" data-k="${k}" aria-pressed="${tgVoir === k}">${l}</button>`).join('')}</div><button class="btn" type="button" data-act="tgnouveau">Nouvelle production</button></div>
  <div class="cols"><div>${L.length ? `<table class="tbl"><thead><tr><th>Production</th><th>Dates</th><th>Statut</th></tr></thead><tbody>${L.map((x) => { const j = joursTg(x); return `<tr data-act="tgsel" data-id="${esc(x.id)}" data-ouvre="1" aria-selected="${x.id === SEL.tournages}"><td><b>${esc(x.prod || 'Sans nom')}</b><br><span class="ex">${esc(x.projet || '')}${x.ex ? ' · exemple' : ''}</span></td><td>${j.length ? fmtC(j[0].d) + (j.length > 1 ? ' → ' + fmtC(j[j.length - 1].d) : '') : '<span class="ex">à fixer</span>'}</td><td><span class="st ${TG_BLOQUE(x.statut) ? 'st-ok' : ''}">${TG_ST[x.statut] || ''}</span></td></tr>`; }).join('')}</tbody></table>` : '<div class="sec vide">Aucune production ici. « Nouvelle production » pour en ajouter une.</div>'}</div>
  <div>${t ? `<section class="sec"><span class="k k-tournage">Tournage${t.ex ? ' · exemple' : ''}</span><h3 style="margin:8px 0 4px;font-size:28px">${esc(t.prod || 'Sans nom')}</h3>
  <div class="tabs" role="tablist">${[['fiche', 'Fiche'], ['dates', 'Dates'], ['check', 'Check-list'], ['pieces', 'Pièces'], ['devis', 'Devis et paiements']].map(([k, l]) => `<button type="button" role="tab" data-act="tgtab" data-k="${k}" aria-selected="${tgTab === k}">${l}</button>`).join('')}</div>
  ${tgMsg ? `<p class="err">${esc(tgMsg)}</p>` : ''}${TGV[tgTab](t)}</section>` : '<div class="sec vide">Choisissez une production.</div>'}</div></div>`;
};
const champ = (t, k, l, type = 'text', ph = '') => `<label class="f">${l}<input type="${type}" data-ch="tgchamp" data-k="${k}" value="${esc(t[k] || '')}" placeholder="${esc(ph)}"></label>`;
const TGV = {
  fiche: (t) => `<div class="ff">${champ(t, 'prod', 'Production (société)')}${champ(t, 'projet', 'Projet', 'text', 'titre, type de film')}
   <label class="f">Statut<select data-ch="tgstatut">${Object.entries(TG_ST).map(([k, l]) => `<option value="${k}" ${k === t.statut ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
   <label class="f">Zones<select data-ch="tgchamp" data-k="zones"><option value="ext" ${t.zones !== 'int' ? 'selected' : ''}>Extérieurs seulement</option><option value="int" ${t.zones === 'int' ? 'selected' : ''}>Intérieur et extérieurs</option></select></label>
   ${champ(t, 'contact', 'Contact', 'text', 'nom et fonction')}${champ(t, 'tel', 'Téléphone', 'tel')}${champ(t, 'email', 'E-mail', 'email')}${champ(t, 'budget', 'Budget annoncé', 'text', 'ex. : 15 000 €')}
   ${champ(t, 'siren', 'SIREN de la société')}<label class="f">Nom du château cité<select data-ch="tgchamp" data-k="cite"><option value="">À décider</option><option value="oui" ${t.cite === 'oui' ? 'selected' : ''}>Oui</option><option value="non" ${t.cite === 'non' ? 'selected' : ''}>Non, ne pas révéler le lieu</option></select></label>
   <label class="f full">Notes<textarea rows="4" data-ch="tgchamp" data-k="notes">${esc(t.notes || '')}</textarea></label></div>
   <p class="ex" style="margin-top:10px">${TG_BLOQUE(t.statut) ? 'Confirmé : les jours de montage, tournage et démontage sont bloqués (les visiteurs voient « Réservé »).' : 'Les jours se bloquent quand le statut passe à « Confirmé ».'}</p>
   <div class="btns" style="margin-top:12px">${t.email ? `<a class="btn o" href="mailto:${esc(t.email)}">Écrire à la production</a>` : ''}<button class="btn o" type="button" data-act="tgclaude">Copier et demander à Claude</button><button class="btn d" type="button" data-act="tgsuppr">Supprimer la fiche</button></div>`,
  dates: (t) => {
    if (!tgMois) tgMois = ((joursTg(t)[0] || {}).d || auj()).slice(0, 8) + '01';
    const m0 = D(tgMois), y = m0.getFullYear(), mo = m0.getMonth(), bm = blockedMap(), nb = new Date(y, mo + 1, 0).getDate(), lead = (m0.getDay() + 6) % 7;
    let g = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => `<div class="h">${x}</div>`).join(''); for (let i = 0; i < lead; i++) g += '<div class="c o"></div>';
    for (let i = 1; i <= nb; i++) {
      const k = iso(new Date(y, mo, i, 12)), j = (t.jours || []).find((x) => x.d === k), b = bm.get(k), autre = b && b.tid !== t.id;
      g += `<button type="button" class="c" data-act="tgjour" data-k="${k}" aria-pressed="${!!j}" aria-label="${esc(longue(k))}${j ? ' : ' + TG_J[j.t] : ''}${autre ? ' : déjà pris' : ''}"><b>${i}</b>${j ? `<span class="e" style="--c:var(--tg)">${TG_J[j.t]}</span>` : ''}${autre ? `<span class="e man" style="--c:var(${b.kind === 'tournage' ? '--tg' : b.kind === 'seminaire' ? '--sem' : '--mar'})">${esc(b.type === 'conf' ? KLAB[b.kind] : b.label)}</span>` : ''}</button>`;
    }
    const J = joursTg(t);
    return `<div class="filt">${Object.entries(TG_J).map(([k, l]) => `<button type="button" data-act="tgtype" data-k="${k}" aria-pressed="${tgType === k}">${l}</button>`).join('')}</div>
    <p class="ex" style="margin-bottom:8px">Choisissez le type, puis touchez les jours. Toucher un jour déjà choisi le retire.</p>
    <div class="calh"><h3 style="font-size:22px">${maj1(m0.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))}</h3><button class="ib" type="button" data-act="tgmois" data-n="-1" aria-label="Mois précédent">‹</button><button class="ib" type="button" data-act="tgmois" data-n="1" aria-label="Mois suivant">›</button></div>
    <div class="cal petit">${g}</div>
    <p class="ex" style="margin-top:10px">${J.length ? Object.keys(TG_J).map((ty) => { const ds = J.filter((x) => x.t === ty).map((x) => x.d); return ds.length ? TG_J[ty] + ' : ' + runs(ds).map(([a, b]) => a === b ? fmtC(a) : fmtC(a) + ' au ' + fmtC(b)).join(', ') : ''; }).filter(Boolean).join(' · ') : 'Aucun jour choisi.'}</p>`;
  },
  check: (t) => {
    let n = 0; const T = somme(CK.map((g) => g[1].length)), c = t.check || {}, f = Object.keys(c).filter((k) => c[k]).length;
    return `<div class="prog"><span class="num">${f}/${T}</span><span class="ex">étapes faites</span></div><div class="bar"><i style="width:${f / T * 100}%"></i></div>` + CK.map(([g, L]) => `<h3 style="font-size:20px;margin:16px 0 4px">${g}</h3>` + L.map((x) => { const i = n++; return `<label class="ck"><input type="checkbox" data-ch="tgcoche" data-g="check" data-i="${i}" ${c[i] ? 'checked' : ''}>${esc(x)}</label>`; }).join('')).join('');
  },
  pieces: (t) => {
    const c = t.pieces || {}, f = PIECES.filter((_, i) => c[i]).length;
    return `<div class="prog"><span class="num">${f}/${PIECES.length}</span><span class="ex">pièces reçues ; celles qui manquent remontent dans « Aujourd'hui » avant le tournage</span></div><div class="bar"><i style="width:${f / PIECES.length * 100}%"></i></div>` + PIECES.map((x, i) => `<label class="ck"><input type="checkbox" data-ch="tgcoche" data-g="pieces" data-i="${i}" ${c[i] ? 'checked' : ''}><span style="flex:1">${esc(x)}</span><span class="st ${c[i] ? 'st-ok' : 'st-manque'}">${c[i] ? 'reçue' : 'manque'}</span></label>`).join('');
  },
  devis: (t) => {
    const { v } = devisTg(t), mt = nombre(t.montant), enc = encaisseTg(t);
    const ch = (k, l) => `<label class="f">${l}<input inputmode="numeric" data-in="tgdevis" data-ch="tgdevisok" data-k="${k}" value="${esc(v[k])}"></label>`;
    return `<div class="ff">${ch('m', 'Jours de montage')}${ch('t', 'Jours de tournage')}${ch('dm', 'Jours de démontage')}${ch('px', "Prix d'un jour (€ HT)")}${ch('mn', 'Maison : nuits')}${ch('mp', 'Maison : personnes')}${ch('an', 'Appartement : nuits')}${ch('ap', 'Appartement : personnes')}${ch('cau', 'Dépôt de garantie (€)')}
    <label class="ck" style="border:0;align-items:center;padding-top:22px"><input type="checkbox" data-ch="tgdevisint" ${v.int ? 'checked' : ''}>Intérieur en plus (+${tarifs().int} %)</label></div>
    <div class="tot" id="tg-tot"></div>
    <div class="btns" style="margin-top:12px"><button class="btn o" type="button" data-act="tgmontant">Prendre ce total comme montant convenu</button><button class="btn o" type="button" data-act="tgcopiedevis">Copier le devis</button><button class="btn o" type="button" data-act="tgclaude" data-devis="1">Copier et demander à Claude</button></div>
    <p class="ex" style="margin-top:8px">Les jours viennent de l'onglet Dates. Prix de départ modifiables dans Équipe et réglages.</p>
    <div class="pay" style="margin-top:18px"><h3 class="h3" style="font-size:21px">Montant et paiements</h3>
    <label class="f">Montant convenu (€ HT)<input class="in" inputmode="decimal" data-ch="tgchampnum" data-k="montant" value="${t.montant ? esc(t.montant) : ''}" placeholder="à saisir"></label>
    ${listePaiements(t.encaisse, 'tgpaysuppr')}
    <form class="ajout" data-act="tgpayajout" style="margin-top:8px"><label class="f">Reçu le<input type="date" name="le" value="${auj()}"></label><label class="f">Montant (€)<input name="m" inputmode="decimal" required></label><label class="f">Note<input name="n" placeholder="acompte, solde…"></label><button class="btn o" type="submit">Ajouter</button></form>
    <p class="ex" style="margin-top:6px">${mt ? 'Encaissé : ' + eur(enc) + ' sur ' + eur(mt) + (mt - enc > 0 ? ' · reste ' + eur(mt - enc) : ' · tout est réglé') : 'Le montant convenu compte dans Finances quand le tournage est confirmé.'}</p></div>`;
  },
};
function dessinerDevis() {
  const t = tgCur(), o = $('tg-tot'); if (!t || !o) return;
  const { L, v, total } = devisTg(t);
  o.innerHTML = `<span>Total hors taxes</span><span class="num">${eur0(total)}</span><table>${L.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${eur0(b)}</td></tr>`).join('')}<tr><td>Dépôt de garantie, rendu après l'état des lieux</td><td>${eur0(v.cau)}</td></tr></table>`;
}
APRES.tournages = dessinerDevis;
let tgT = null;
function tgSauver(t, vite) { clearTimeout(tgT); const go = () => DB.sauver('tournages', t); if (vite) return go(); tgT = setTimeout(go, 400); }
ACT.tgvoir = (b) => { tgVoir = b.dataset.k; rendre(); };
ACT.tgsel = (b) => { SEL.tournages = b.dataset.id; tgMois = ''; tgMsg = ''; history.replaceState(null, '', lienFiche('tournages', b.dataset.id)); rendre(); if (matchMedia('(max-width:1000px)').matches) document.querySelector('.cols>div:last-child').scrollIntoView({ block: 'start' }); };
ACT.tgtab = (b) => { tgTab = b.dataset.k; tgMsg = ''; rendre(); };
ACT.tgnouveau = async () => {
  const t = { id: nid('tg'), prod: '', projet: '', statut: 'contact', zones: 'ext', jours: [], check: {}, pieces: {}, cree: new Date().toISOString(), par: S.moi };
  if (!(await DB.sauver('tournages', t))) return;
  SEL.tournages = t.id; tgTab = 'fiche'; tgVoir = 'encours'; tgMois = ''; rendre(); setTimeout(() => { const i = document.querySelector('[data-k=prod]'); if (i) i.focus(); }, 50);
};
CHG.tgchamp = async (i) => {
  const t = tgCur(), k = i.dataset.k; t[k] = i.value.trim().slice(0, k === 'notes' ? 4000 : 160);
  await tgSauver(t, true);
  if (k === 'prod' && t.prod && !t.annonce) { t.annonce = 1; tgSauver(t, true); prevenir({ type: 'tournages', titre: 'Nouveau tournage : ' + t.prod, texte: (t.projet || '') + ' · ajouté par ' + nomDe(S.moi), url: '/appli#tournages/' + t.id, cle: 'tg-new-' + t.id }); }
  if (k === 'prod' || k === 'zones') { if (TG_BLOQUE(t.statut)) await syncBlocsTournage(t); rendre(); }
};
CHG.tgchampnum = async (i) => { const t = tgCur(); t[i.dataset.k] = i.value.trim() === '' ? '' : nombre(i.value); await tgSauver(t, true); rendre(); };
CHG.tgstatut = async (s) => {
  const t = tgCur(), v = s.value; tgMsg = '';
  if (TG_BLOQUE(v) && !TG_BLOQUE(t.statut)) {
    const ds = joursBloquants(t);
    if (!ds.length) { s.value = t.statut; tgMsg = 'Choisissez d\'abord les jours de montage, tournage et démontage (onglet Dates).'; rendre(); return; }
    const c = conflitTournage(t, ds); if (c) { s.value = t.statut; tgMsg = 'Impossible de confirmer : le ' + longue(c.k) + ' est déjà pris (' + c.label + ').'; rendre(); return; }
  }
  const avant = t.statut; t.statut = v; await tgSauver(t, true); await syncBlocsTournage(t);
  if (v === 'confirme' && avant !== 'confirme') prevenir({ type: 'tournages', titre: 'Tournage confirmé : ' + (t.prod || 'production'), texte: (joursTg(t)[0] ? 'à partir du ' + fmt(joursTg(t)[0].d) : '') + ' · par ' + nomDe(S.moi), url: '/appli#tournages/' + t.id, cle: 'tg-conf-' + t.id });
  rendre();
};
ACT.tgtype = (b) => { tgType = b.dataset.k; rendre(); };
ACT.tgmois = (b) => { const m = D(tgMois); tgMois = iso(new Date(m.getFullYear(), m.getMonth() + +b.dataset.n, 1, 12)); rendre(); };
ACT.tgjour = async (b) => {
  const t = tgCur(), k = b.dataset.k, J = (t.jours || []).slice(), i = J.findIndex((x) => x.d === k); tgMsg = '';
  if (i >= 0 && J[i].t === tgType) J.splice(i, 1);
  else {
    if (tgType !== 'reperage' && TG_BLOQUE(t.statut)) { const c = conflitTournage(t, [k]); if (c) { tgMsg = 'Le ' + longue(k) + ' est déjà pris (' + c.label + ').'; rendre(); return; } }
    if (i >= 0) J[i] = { d: k, t: tgType }; else J.push({ d: k, t: tgType });
  }
  t.jours = J.sort((a, c) => a.d.localeCompare(c.d)); await tgSauver(t, true); await syncBlocsTournage(t); rendre();
};
CHG.tgcoche = async (i) => { const t = tgCur(), g = i.dataset.g; t[g] = { ...(t[g] || {}) }; if (i.checked) t[g][i.dataset.i] = 1; else delete t[g][i.dataset.i]; await tgSauver(t, true); rendre(); };
INP.tgdevis = (i) => { const t = tgCur(); t.devis = { ...(t.devis || {}), [i.dataset.k]: Math.max(0, nombre(i.value)) }; dessinerDevis(); };
CHG.tgdevisok = () => tgSauver(tgCur());
CHG.tgdevisint = async (i) => { const t = tgCur(); t.devis = { ...(t.devis || {}), int: i.checked }; await tgSauver(t, true); dessinerDevis(); };
ACT.tgmontant = async () => { const t = tgCur(); t.montant = devisTg(t).total; await tgSauver(t, true); toast('Montant convenu : ' + eur0(t.montant)); rendre(); };
const texteDevis = (t) => { const { L, v, total } = devisTg(t); return 'Devis : ' + (t.prod || 'tournage') + ' au château de la Bôve\n' + L.map(([a, b]) => '- ' + a + ' : ' + eur0(b)).join('\n') + '\nTotal hors taxes : ' + eur0(total) + '\nDépôt de garantie : ' + eur0(v.cau) + ', rendu après l\'état des lieux de sortie.'; };
ACT.tgcopiedevis = () => copier(texteDevis(tgCur()), 'Devis copié.');
ACT.tgclaude = (b) => { const t = tgCur(), j = joursTg(t); copierPourClaude((b.dataset.devis ? texteDevis(t) + '\n\nPeux-tu vérifier ce devis et me dire s\'il est cohérent ?' : `Tournage au château de la Bôve :\n- Production : ${t.prod || ''} (${t.projet || ''})\n- Statut : ${TG_ST[t.statut]}\n- Zones : ${t.zones === 'int' ? 'intérieur et extérieurs' : 'extérieurs seulement'}\n- Jours : ${j.map((x) => TG_J[x.t] + ' ' + fmtC(x.d)).join(', ') || 'à fixer'}\n- Budget annoncé : ${t.budget || 'inconnu'}\n- Notes : ${t.notes || ''}\n\nQue me conseilles-tu ?`)); };
ACT.tgsuppr = async () => { const t = tgCur(); if (!confirm('Supprimer la fiche « ' + (t.prod || 'sans nom') + ' » ? Ses jours seront débloqués. Cette action est définitive.')) return; await syncBlocsTournage(t, true); await DB.suppr('tournages', t.id); SEL.tournages = null; rendre(); };
ACT.tgpayajout = async (f) => { const t = tgCur(), m = nombre(f.m.value); if (!m) return toast('Indiquez un montant.'); t.encaisse = [...(t.encaisse || []), { id: nid('e'), le: f.le.value || auj(), montant: m, note: f.n.value.trim().slice(0, 80) }]; await tgSauver(t, true); rendre(); };
ACT.tgpaysuppr = async (b) => { if (!confirm('Retirer ce paiement ?')) return; const t = tgCur(); t.encaisse = (t.encaisse || []).filter((e) => e.id !== b.dataset.id); await tgSauver(t, true); rendre(); };

// ---------- FINANCES ----------
// Chiffre d'affaires : demandes confirmées (montant saisi, ou payé par carte), tournages confirmés (montant convenu, sinon devis), recettes ajoutées à la main.
const CATS = [['logements', 'Logements', '--lod'], ['mariage', 'Mariages', '--mar'], ['seminaire', 'Séminaires', '--sem'], ['tournage', 'Tournages', '--tg'], ['autre', 'Autres', '--muted']];
function montantDemande(r) {
  const p = r.paiement;
  if (r.montant !== undefined && r.montant !== '' && r.montant !== null) return nombre(r.montant);
  if (p && p.etat === 'payé') return nombre(p.montant);
  if (p && p.etat === 'remboursé') return nombre(p.garde);
  return 0;
}
function encaisseDemande(r) { const p = r.paiement; let n = somme((r.encaisse || []).map((e) => nombre(e.montant))); if (p && p.etat === 'payé') n += nombre(p.montant); if (p && p.etat === 'remboursé') n += nombre(p.garde); return n; }
function finances(an) {
  const items = [], mouv = [];
  reqs().forEach((r) => {
    const p = r.paiement, ok = r.statut === 'confirmee' || (p && p.etat === 'remboursé');
    if (!ok || !['mariage', 'seminaire', 'gite', 'appart'].includes(r.type)) return;
    const mt = montantDemande(r), d = premierJour(r) || r.recu || ''; if (!mt) return;
    items.push({ d, cat: isLodg(r.type) ? 'logements' : r.type, lib: KLAB[r.type] + ' · ' + r.noms, mt, enc: encaisseDemande(r), h: lienFiche('demandes', r.id) });
    (r.encaisse || []).forEach((e) => mouv.push({ d: e.le, lib: KLAB[r.type] + ' · ' + r.noms, note: e.note || 'Paiement', mt: nombre(e.montant), ok: 1 }));
    if (p && (p.etat === 'payé' || p.etat === 'remboursé')) mouv.push({ d: p.le || d, lib: KLAB[r.type] + ' · ' + r.noms, note: p.etat === 'payé' ? 'Payé par carte' : 'Gardé après remboursement', mt: p.etat === 'payé' ? nombre(p.montant) : nombre(p.garde), ok: 1 });
  });
  S.tg.filter((t) => TG_BLOQUE(t.statut)).forEach((t) => {
    const mt = nombre(t.montant) || devisTg(t).total, j = joursTg(t), d = (j.find((x) => x.t !== 'reperage') || j[0] || {}).d || (t.cree || '').slice(0, 10); if (!mt) return;
    items.push({ d, cat: 'tournage', lib: 'Tournage · ' + (t.prod || ''), mt, enc: encaisseTg(t), h: lienFiche('tournages', t.id) });
    (t.encaisse || []).forEach((e) => mouv.push({ d: e.le, lib: 'Tournage · ' + (t.prod || ''), note: e.note || 'Paiement', mt: nombre(e.montant), ok: 1 }));
  });
  (S.kv.recettes || []).forEach((x) => { items.push({ d: x.date, cat: x.cat, lib: x.lib, mt: nombre(x.montant), enc: nombre(x.montant), rid: x.id, ex: x.ex }); mouv.push({ d: x.date, lib: x.lib, note: 'Ajouté à la main', mt: nombre(x.montant), ok: 1, rid: x.id }); });
  items.forEach((x) => { if (x.mt - x.enc > 0.5) mouv.push({ d: x.d, lib: x.lib, note: 'Reste à encaisser', mt: x.mt - x.enc, ok: 0, h: x.h }); });
  const I = items.filter((x) => (x.d || '').startsWith(String(an)));
  const mois = CATS.map(() => Array(12).fill(0)); I.forEach((x) => { const c = CATS.findIndex((k) => k[0] === x.cat); mois[c < 0 ? 4 : c][+x.d.slice(5, 7) - 1] += x.mt; });
  return { ca: somme(I.map((x) => x.mt)), encaisse: somme(I.map((x) => Math.min(x.mt, x.enc))), mois, items: I, mouv: mouv.filter((m) => (m.d || '').startsWith(String(an))).sort((a, b) => (b.d || '').localeCompare(a.d || '')) };
}
// ---------- DÉPENSES : factures ponctuelles ou permanentes (wifi, impôts, assurance…) ----------
const DEP_CATS = [['energie', 'Électricité et chauffage'], ['eau', 'Eau'], ['internet', 'Internet, wifi, téléphone'], ['assurance', 'Assurances'], ['impots', 'Impôts et taxes'], ['entretien', 'Entretien et travaux'], ['menage', 'Ménage et linge'], ['fournitures', 'Fournitures et équipement'], ['honoraires', 'Comptable et honoraires'], ['commissions', 'Commissions (Airbnb, Stripe)'], ['autre', 'Autre']];
const DEP_LAB = Object.fromEntries(DEP_CATS);
const DEP_COUL = ['#B59A4C', '#7FA3B8', '#8C7BB0', '#5F7A96', '#9B3B2E', '#B98A6A', '#C6A660', '#7E9A80', '#A88F6A', '#6C8C8C', '#9AA39E'];
const REC = { non: 'Une seule fois', mois: 'Tous les mois', trimestre: 'Tous les trimestres', an: 'Tous les ans' };
const PAS = { mois: 1, trimestre: 3, an: 12 };
const depenses = () => Array.isArray(S.kv.depenses) ? S.kv.depenses : [];
const permanente = (x) => x.rec && x.rec !== 'non';
const active = (x) => permanente(x) && (!x.fin || x.fin >= auj());
function occurrences(x, an) {
  if (!okDate(x.date)) return [];
  if (!permanente(x)) return x.date.startsWith(String(an)) ? [x.date] : [];
  const out = [], d0 = D(x.date), j0 = d0.getDate();
  for (let i = 0; i < 1200; i++) {
    const m = d0.getMonth() + i * PAS[x.rec], y = d0.getFullYear() + Math.floor(m / 12), mm = ((m % 12) + 12) % 12;
    const k = iso(new Date(y, mm, Math.min(j0, new Date(y, mm + 1, 0).getDate()), 12));
    if ((x.fin && k > x.fin) || +k.slice(0, 4) > an) break;
    if (k.startsWith(String(an))) out.push(k);
  }
  return out;
}
function depensesAn(an) {
  const t = auj(), L = [];
  depenses().forEach((x) => occurrences(x, an).forEach((d) => L.push({ d, x, mt: nombre(x.montant), paye: permanente(x) ? d <= t : !!x.paye })));
  const mois = Array(12).fill(0), cats = {}; L.forEach((o) => { mois[+o.d.slice(5, 7) - 1] += o.mt; cats[o.x.cat] = (cats[o.x.cat] || 0) + o.mt; });
  return { L: L.sort((a, b) => b.d.localeCompare(a.d)), total: somme(L.map((o) => o.mt)), mois, cats, aPayer: somme(L.filter((o) => !o.paye).map((o) => o.mt)) };
}
const parMois = (x) => nombre(x.montant) / PAS[x.rec];
const prochaine = (x) => { const t = auj(); for (const an of [+t.slice(0, 4), +t.slice(0, 4) + 1]) { const k = occurrences(x, an).find((d) => d > t); if (k) return k; } return ''; };

// ---------- FINANCES ----------
let finAn = new Date().getFullYear(), finMois = new Date().getMonth(), depF = 'toutes', depRec = 'non';
V.finances = () => {
  const f = finances(finAn), fp = finances(finAn - 1), dp = depensesAn(finAn), dpp = depensesAn(finAn - 1);
  const res = f.ca - dp.total, resP = fp.ca - dpp.total, reste = f.ca - f.encaisse;
  const tm = Array.from({ length: 12 }, (_, i) => somme(f.mois.map((c) => c[i]))), mx = Math.max(1, ...tm, ...dp.mois);
  const ans = [...new Set([new Date().getFullYear(), new Date().getFullYear() - 1, finAn])].sort((a, b) => b - a);
  const perm = depenses().filter(active), permMois = somme(perm.map(parMois));
  const evo = (a, b) => b ? `<small class="${a >= b ? 'fh-up' : 'fh-down'}">${a >= b ? '▲' : '▼'} ${Math.abs(Math.round((a / b - 1) * 100))} % par rapport à ${finAn - 1}</small>` : `<small>rien en ${finAn - 1} pour comparer</small>`;
  const grad = [0.25, 0.5, 0.75, 1].map((p) => `<span style="bottom:${p * 100}%"><em>${eur0(mx * p)}</em></span>`).join('');
  const lignesMois = [...f.items.filter((x) => +x.d.slice(5, 7) - 1 === finMois).map((x) => ({ lib: x.lib, mt: x.mt, s: 1 })), ...dp.L.filter((o) => +o.d.slice(5, 7) - 1 === finMois).map((o) => ({ lib: o.x.lib, mt: o.mt, s: -1 }))];
  const repart = (paires, tot) => paires.length ? paires.sort((a, b) => b[1] - a[1]).map(([l, v, c]) => `<div class="rep"><span>${esc(l)}</span><span class="tr"><i style="--c:${c};width:${tot ? v / tot * 100 : 0}%"></i></span><span class="r num">${eur0(v)}</span></div>`).join('') : '<p class="ex">Rien pour cette année.</p>';
  const DL = dp.L.filter((o) => depF === 'toutes' || (depF === 'apayer' ? !o.paye : false));
  return `<section class="fin-hero"><div class="fh-tete"><h3>Finances ${finAn}</h3><div class="fh-ans">${ans.map((y) => `<button type="button" data-act="finan" data-y="${y}" aria-pressed="${finAn === y}">${y}</button>`).join('')}</div></div>
  <div class="fh-k"><div><span>Chiffre d'affaires</span><b class="num">${eur0(f.ca)}</b>${evo(f.ca, fp.ca)}</div>
  <div><span>Dépenses</span><b class="num">${eur0(dp.total)}</b><small>dont ${eur0(permMois)} de charges permanentes par mois</small></div>
  <div class="fh-ben"><span>Bénéfice</span><b class="num">${eur0(res)}</b>${f.ca ? `<small>${Math.round(res / f.ca * 100)} % du chiffre d'affaires</small>` : evo(res, resP)}</div></div>
  <div class="fh-s"><span>Encaissé <b>${eur0(f.encaisse)}</b></span><span>À encaisser <b>${eur0(reste)}</b></span><span>Factures à payer <b>${eur0(dp.aPayer)}</b></span><span>TVA : ${Math.round(f.ca / TVA_SEUIL * 100)} % du seuil de ${eur0(TVA_SEUIL)}</span></div></section>

  <div class="cols fin2"><section class="sec"><div class="calh"><h3>Mois par mois</h3><span class="k" style="--c:var(--buis)">Recettes</span><span class="k" style="--c:var(--gold-l)">Dépenses</span></div>
   <div class="ch2"><div class="ch2-g">${grad}</div>${tm.map((v, i) => `<button type="button" data-act="finmois" data-m="${i}" aria-pressed="${finMois === i}" aria-label="${MOIS[i]} : recettes ${eur0(v)}, dépenses ${eur0(dp.mois[i])}"><i class="rec" style="height:${v / mx * 100}%"></i><i class="dep" style="height:${dp.mois[i] / mx * 100}%"></i></button>`).join('')}</div>
   <div class="months">${MOIS.map((m, i) => `<span class="${finMois === i ? 'on' : ''}">${m}</span>`).join('')}</div></section>
  <section class="sec fin-mois"><h3>${maj1(D(finAn + '-' + String(finMois + 1).padStart(2, '0') + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))}</h3>
   <div class="fm-k"><div><span>Recettes</span><b class="num">${eur0(tm[finMois])}</b></div><div><span>Dépenses</span><b class="num">${eur0(dp.mois[finMois])}</b></div><div><span>Résultat</span><b class="num ${tm[finMois] - dp.mois[finMois] < 0 ? 'neg' : ''}">${eur0(tm[finMois] - dp.mois[finMois])}</b></div></div>
   ${lignesMois.length ? `<ul class="fm-l">${lignesMois.slice(0, 10).map((l) => `<li><span>${esc(l.lib)}</span><b class="${l.s < 0 ? 'neg' : 'pos'}">${l.s < 0 ? '−' : '+'} ${eur(l.mt)}</b></li>`).join('')}</ul>` : '<p class="ex">Rien ce mois-ci.</p>'}
   <p class="ex" style="margin-top:8px">Touchez un mois du graphique.</p></section></div>

  <div class="cols" style="margin-top:20px"><section class="sec"><h3>Recettes par activité</h3>${repart(CATS.map(([, l, c], ci) => [l, somme(f.mois[ci]), 'var(' + c + ')']).filter((x) => x[1]), f.ca)}</section>
  <section class="sec"><h3>Dépenses par catégorie</h3>${repart(DEP_CATS.map(([k, l], i) => [l, dp.cats[k] || 0, DEP_COUL[i]]).filter((x) => x[1]), dp.total)}</section></div>

  <section class="sec" id="fact" style="margin-top:20px"><div class="barre"><h3>Factures et dépenses</h3><div class="filt">${[['toutes', 'Toutes ' + finAn], ['perm', 'Charges permanentes'], ['apayer', 'À payer']].map(([k, l]) => `<button type="button" data-act="depf" data-k="${k}" aria-pressed="${depF === k}">${l}</button>`).join('')}</div></div>
   <form class="dep-f" data-act="depajout"><label class="f l">Facture<input name="lib" maxlength="100" placeholder="Ex. : abonnement wifi, taxe foncière, plombier" required></label>
    <label class="f">Catégorie<select name="cat">${DEP_CATS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
    <label class="f">Montant (€)<input name="m" inputmode="decimal" required></label>
    <label class="f">${depRec === 'non' ? 'Date' : 'Premier paiement'}<input type="date" name="d" value="${auj()}"></label>
    <label class="f">Permanente ?<select name="rec" data-ch="deprec">${Object.entries(REC).map(([k, l]) => `<option value="${k}" ${k === depRec ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${depRec === 'non' ? '<label class="ck dep-ck"><input type="checkbox" name="paye" checked> Déjà payée</label>' : '<label class="f">Jusqu\'au (facultatif)<input type="date" name="fin"></label>'}
    <label class="f l">Pièce jointe (photo ou PDF, facultatif)<input type="file" name="fichier" accept="image/*,application/pdf"></label>
    <button class="btn" type="submit">Ajouter la facture</button></form>
   ${depF === 'perm' ? (depenses().filter(permanente).length ? `<table class="tbl" style="margin-top:14px"><thead><tr><th>Charge</th><th>Montant</th><th>Prochaine</th><th></th></tr></thead><tbody>${depenses().filter(permanente).map((x) => `<tr><td><b>${esc(x.lib)}</b><br><span class="ex">${esc(DEP_LAB[x.cat] || '')} · ${REC[x.rec].toLowerCase()} depuis le ${fmt(x.date)}${x.fin ? ' · jusqu\'au ' + fmt(x.fin) : ''}</span></td><td class="r"><span class="num" style="font-size:19px">${eur(nombre(x.montant))}</span><br><span class="ex">${eur(parMois(x))} / mois</span></td><td>${active(x) ? fmtC(prochaine(x)) : '<span class="ex">arrêtée</span>'}</td><td class="r">${x.fichier ? `<button class="lk" type="button" data-act="depvoir" data-id="${esc(x.id)}">Pièce</button> ` : ''}${active(x) ? `<button class="lk" type="button" data-act="depstop" data-id="${esc(x.id)}">Arrêter</button>` : ''}<button class="x" type="button" data-act="depsuppr" data-id="${esc(x.id)}" aria-label="Supprimer">×</button></td></tr>`).join('')}</tbody></table><p class="ex" style="margin-top:8px">Total : ${eur(permMois)} par mois, soit ${eur0(permMois * 12)} par an.</p>` : '<p class="vide">Aucune charge permanente. Choisissez « Tous les mois » ou « Tous les ans » en ajoutant une facture (wifi, assurance, impôts…).</p>')
   : DL.length ? `<table class="tbl" style="margin-top:14px"><thead><tr><th>Date</th><th>Facture</th><th class="r">Montant</th><th>Payée</th><th></th></tr></thead><tbody>${DL.slice(0, 80).map((o) => `<tr><td style="white-space:nowrap">${fmtC(o.d)}</td><td><b>${esc(o.x.lib)}</b><br><span class="ex">${esc(DEP_LAB[o.x.cat] || '')}${permanente(o.x) ? ' · ' + REC[o.x.rec].toLowerCase() : ''}${o.x.ex ? ' · exemple' : ''}</span></td><td class="r num" style="font-size:19px">${eur(o.mt)}</td><td>${permanente(o.x) ? `<span class="st ${o.paye ? 'st-ok' : ''}">${o.paye ? 'payée' : 'à venir'}</span>` : `<input type="checkbox" data-ch="deppaye" data-id="${esc(o.x.id)}" ${o.paye ? 'checked' : ''} aria-label="Payée" style="width:20px;height:20px;accent-color:#2F4A35">`}</td><td class="r">${o.x.fichier ? `<button class="lk" type="button" data-act="depvoir" data-id="${esc(o.x.id)}">Pièce</button>` : ''}${permanente(o.x) ? '' : `<button class="x" type="button" data-act="depsuppr" data-id="${esc(o.x.id)}" aria-label="Supprimer">×</button>`}</td></tr>`).join('')}</tbody></table>` : '<p class="vide">Aucune facture ici.</p>'}
   <div class="btns" style="margin-top:14px"><button class="btn o" type="button" data-act="comptable">Copier le tableau pour le comptable</button></div>
   <p class="ex" style="margin-top:8px">Une charge permanente compte toute seule chaque mois, trimestre ou année. « Arrêter » la termine sans effacer le passé.</p></section>

  <section class="sec" style="margin-top:20px"><h3>Recettes ${finAn}</h3>${f.mouv.length ? `<table class="tbl" style="border:0"><tbody>${f.mouv.slice(0, 40).map((m) => `<tr><td style="white-space:nowrap">${fmtC(m.d)}</td><td>${m.h ? `<a href="${m.h}" style="color:inherit">${esc(m.lib)}</a>` : esc(m.lib)}<br><span class="ex">${esc(m.note)}</span></td><td class="r num" style="font-size:19px">${eur(m.mt)}</td><td class="r"><span class="st ${m.ok ? 'st-ok' : 'st-nouvelle'}">${m.ok ? 'Reçu' : 'À encaisser'}</span>${m.rid ? ` <button class="x" type="button" data-act="recsuppr" data-id="${esc(m.rid)}" aria-label="Supprimer cette recette">×</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="ex">Aucune recette cette année.</p>'}
  <form class="ajout rec" id="rec-f" data-act="recajout" style="margin-top:16px"><label class="f">Date<input type="date" name="d" value="${auj()}"></label><label class="f">Libellé<input name="lib" maxlength="100" placeholder="Ex. : versement Airbnb de novembre" required></label><label class="f">Activité<select name="cat">${CATS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label><label class="f">Montant (€)<input name="m" inputmode="decimal" required></label><button class="btn" type="submit">Ajouter</button></form>
  <p class="ex" style="margin-top:8px">Les séjours payés par carte s'ajoutent seuls. Mariages, séminaires et tournages : montant et paiements reçus dans la demande ou la fiche. Versements Airbnb : ici.</p></section>`;
};
ACT.finan = (b) => { finAn = +b.dataset.y; rendre(); };
ACT.finmois = (b) => { finMois = +b.dataset.m; rendre(); };
ACT.depf = (b) => { depF = b.dataset.k; rendre(); };
CHG.deprec = (s) => { depRec = s.value; const f = s.form, keep = { lib: f.lib.value, cat: f.cat.value, m: f.m.value, d: f.d.value }; rendre(); const g = document.querySelector('.dep-f'); if (g) Object.entries(keep).forEach(([k, v]) => { g[k].value = v; }); };
const depCur = (id) => depenses().find((x) => x.id === id);
ACT.depajout = async (f) => {
  const m = nombre(f.m.value), lib = f.lib.value.trim(); if (!m || !lib) return toast('Indiquez la facture et son montant.');
  const x = { id: nid('f'), lib: lib.slice(0, 100), cat: f.cat.value, montant: m, date: f.d.value || auj(), rec: f.rec.value, par: S.moi, cree: new Date().toISOString() };
  if (x.rec === 'non') x.paye = f.paye && f.paye.checked; else if (f.fin && f.fin.value) x.fin = f.fin.value;
  const file = f.fichier.files && f.fichier.files[0];
  if (file) {
    if (file.size > 10 * 1024 * 1024) return toast('La pièce jointe dépasse 10 Mo.');
    if (!CLOUD) toast('Mode démonstration : la pièce jointe n\'est pas gardée.');
    else {
      const chemin = x.date.slice(0, 4) + '/' + x.id + '-' + file.name.normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-60);
      const { error } = await SB.storage.from('factures').upload(chemin, file, { contentType: file.type || 'application/octet-stream', upsert: false });
      if (error) toast("La pièce jointe n'a pas pu être enregistrée (rangement des factures pas encore installé : tools/supabase/ajout-factures.sql). La facture est gardée sans pièce.");
      else x.fichier = chemin;
    }
  }
  await DB.kvSet('depenses', [...depenses(), x]); finAn = +x.date.slice(0, 4); depRec = 'non'; toast('Facture ajoutée.'); rendre();
};
CHG.deppaye = async (i) => { const x = depCur(i.dataset.id); x.paye = i.checked; await DB.kvSet('depenses', depenses().slice()); rendre(); };
ACT.depstop = async (b) => { const x = depCur(b.dataset.id); if (!confirm('Arrêter « ' + x.lib + ' » à partir d\'aujourd\'hui ? Les paiements passés restent comptés.')) return; x.fin = auj(); await DB.kvSet('depenses', depenses().slice()); rendre(); };
ACT.depsuppr = async (b) => {
  const x = depCur(b.dataset.id); if (!confirm('Supprimer « ' + x.lib + ' »' + (permanente(x) ? ' et tous ses paiements, passés compris' : '') + ' ? Cette action est définitive.')) return;
  if (x.fichier && CLOUD) await SB.storage.from('factures').remove([x.fichier]);
  await DB.kvSet('depenses', depenses().filter((y) => y.id !== x.id)); rendre();
};
ACT.depvoir = async (b) => {
  const x = depCur(b.dataset.id); if (!x || !x.fichier || !CLOUD) return;
  const w = window.open('', '_blank');
  const { data, error } = await SB.storage.from('factures').createSignedUrl(x.fichier, 300);
  if (error || !data) { if (w) w.close(); return toast("La pièce n'a pas pu être ouverte."); }
  if (w) w.location = data.signedUrl; else location.href = data.signedUrl;
};
ACT.comptable = () => {
  const f = finances(finAn), dp = depensesAn(finAn), L = ['Date\tType\tLibellé\tCatégorie\tMontant (€)\tÉtat'];
  f.items.forEach((x) => L.push([x.d, 'Recette', x.lib, (CATS.find((c) => c[0] === x.cat) || [, 'Autre'])[1], String(x.mt).replace('.', ','), x.enc >= x.mt ? 'encaissé' : 'à encaisser'].join('\t')));
  dp.L.slice().reverse().forEach((o) => L.push([o.d, 'Dépense', o.x.lib, DEP_LAB[o.x.cat] || '', String(o.mt).replace('.', ','), o.paye ? 'payé' : 'à payer'].join('\t')));
  copier(L.join('\n'), 'Tableau ' + finAn + ' copié : collez-le dans un tableur ou un e-mail au comptable.');
};
ACT.recvoir = () => { const f = $('rec-f'); if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); f.lib.focus({ preventScroll: true }); } };
ACT.recajout = async (f) => { const m = nombre(f.m.value); if (!m || !f.lib.value.trim()) return toast('Indiquez un libellé et un montant.'); await DB.kvSet('recettes', [...(S.kv.recettes || []), { id: nid('r'), date: f.d.value || auj(), lib: f.lib.value.trim().slice(0, 100), cat: f.cat.value, montant: m, par: S.moi }]); finAn = +(f.d.value || auj()).slice(0, 4); toast('Recette ajoutée.'); rendre(); };
ACT.recsuppr = async (b) => { if (!confirm('Supprimer cette recette ?')) return; await DB.kvSet('recettes', (S.kv.recettes || []).filter((x) => x.id !== b.dataset.id)); rendre(); };

// ---------- MESSAGERIE : la boîte du château, par le script Google du compte du château ----------
// Trois colonnes (dossiers · liste · lecture) sur grand écran ; dossiers en bandeau sur tablette ; une colonne à la fois sur téléphone.
let cleEq = null, mailErr = '', mailDossier = 'boite', mailQ = '', mailFil = null, mailRep = false, mailNouveau = null, mailPlus = false, mailCpt = {}, mailOcc = false;
async function cleEquipe() { if (cleEq) return cleEq; const { data } = await SB.rpc('cle_equipe'); cleEq = data || ''; return cleEq; }
const urlScript = () => appli().mailUrl || '';
const scriptValide = (u) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u || '');
const DOSS = [['boite', 'Boîte de réception', 'inbox'], ['suivis', 'Suivis', 'star'], ['envoyes', 'Envoyés', 'send'], ['brouillons', 'Brouillons', 'draft'],
  ['indesirables', 'Indésirables', 'spam'], ['corbeille', 'Corbeille', 'trash'], ['tous', 'Tous les e-mails', 'all']];
const MICO = {
  inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5.5 5h13L21 13v6H3v-6z"/>', star: '<path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z"/>',
  send: '<path d="M3 11.5L21 4l-7.5 18-2.5-8z"/><path d="M11 14l10-10"/>', draft: '<path d="M5 3h10l4 4v14H5z"/><path d="M9 13l6-6 2 2-6 6H9z"/>',
  spam: '<path d="M8 3h8l5 5v8l-5 5H8l-5-5V8z"/><path d="M12 7.5v6M12 16.5v.5"/>', trash: '<path d="M4 6h16M9 6V4h6v2M6 6l1 15h10l1-15"/>',
  all: '<rect x="3" y="5" width="18" height="14"/><path d="M3 6l9 7 9-7"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>', archive: '<path d="M3 4h18v4H3z"/><path d="M5 8v12h14V8M10 12h4"/>',
  unread: '<rect x="3" y="5" width="18" height="14"/><path d="M3 6l9 7 9-7"/><circle cx="19" cy="5" r="3" fill="currentColor"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>', reply: '<path d="M10 7L4 12l6 5"/><path d="M4 12h10a6 6 0 0 1 6 6v1"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>', clip: '<path d="M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L14 7"/>',
  inboxin: '<path d="M12 3v10M8 9l4 4 4-4"/><path d="M3 14h5l1.5 3h5L16 14h5v6H3z"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>'
};
const mico = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${MICO[k]}</svg>`;

// Démonstration : une petite boîte d'exemple, pour voir l'interface sans le script Google.
let MDEMO = null;
function mailDemo(action, x) {
  if (!MDEMO) {
    const h = (j, hh) => new Date(Date.now() - j * 864e5 - (hh || 0) * 36e5).toISOString();
    const m = (id, dos, de, sujet, texte, j, o = {}) => ({ id, dos, de, a: 'chateaudelabove@gmail.com', sujet, texte, date: h(j, o.h), nonLu: !!o.nl, etoile: !!o.et, pj: o.pj || [] });
    MDEMO = [
      m('d1', 'boite', 'Camille Martin <camille.martin@exemple.fr>', 'Mariage en septembre 2027', 'Bonjour,\n\nNous cherchons un lieu pour notre mariage le samedi 11 septembre 2027, environ 140 invités.\nLe parc serait-il disponible ? Pourrions-nous venir le visiter un week-end ?\n\nMerci beaucoup,\nCamille', 0, { h: 2, nl: 1, et: 1 }),
      m('d2', 'boite', 'Studio Lumière <prod@studiolumiere.fr>', 'Repérage pour un tournage', 'Bonjour,\n\nNous préparons une publicité et le château correspond à ce que nous cherchons.\nSerait-il possible d\'organiser un repérage samedi 12 décembre ?\n\nCordialement,\nL\'équipe de production', 0, { h: 6, nl: 1, pj: ['note-intention.pdf'] }),
      m('d3', 'boite', 'Airbnb <automated@airbnb.com>', 'Réservation confirmée : Maison de la Bôve', 'Nouvelle réservation pour la Maison de la Bôve, du 18 au 21 décembre, 8 voyageurs.', 1),
      m('d4', 'boite', 'Google <no-reply@accounts.google.com>', 'Alerte de sécurité', 'Une application a reçu l\'accès à votre compte Google.', 2),
      m('d5', 'envoyes', 'Château de la Bôve <chateaudelabove@gmail.com>', 'Re: Séminaire au printemps', 'Bonjour,\n\nMerci pour votre message. Le domaine est libre le jeudi 15 avril.\n\nBien cordialement,\nChâteau de la Bôve', 3),
      m('d6', 'brouillons', 'Château de la Bôve <chateaudelabove@gmail.com>', 'Tarifs 2027', 'Bonjour,\n\nVoici nos tarifs pour 2027…', 4),
      m('d7', 'indesirables', 'Offre exceptionnelle <promo@exemple.com>', 'Vous avez gagné !', 'Cliquez ici pour recevoir votre cadeau.', 5, { nl: 1 })
    ];
  }
  const L = MDEMO, gar = (f) => f.dos !== 'indesirables' && f.dos !== 'corbeille';
  const res = (f) => ({ id: f.id, sujet: f.sujet, de: f.de, a: f.a, date: f.date, extrait: f.texte.replace(/\s+/g, ' ').slice(0, 140), nonLu: f.nonLu, n: 1, etoile: f.etoile, pj: f.pj.length > 0 });
  const cpt = () => ({ boite: L.filter((f) => f.dos === 'boite' && f.nonLu).length, indesirables: L.filter((f) => f.dos === 'indesirables' && f.nonLu).length, brouillons: L.filter((f) => f.dos === 'brouillons').length });
  if (action === 'boite') {
    const q = (x.q || '').toLowerCase(), d = x.dossier;
    const sel = L.filter((f) => q ? gar(f) && (f.sujet + f.de + f.texte).toLowerCase().includes(q) : d === 'tous' ? gar(f) : d === 'suivis' ? f.etoile && gar(f) : f.dos === d);
    return { fils: sel.map(res), compteurs: cpt(), plus: false };
  }
  const f = L.find((y) => y.id === x.id);
  if (action === 'fil') { f.nonLu = false; return { sujet: f.sujet, etoile: f.etoile, dossier: f.dos, messages: [{ de: f.de, a: f.a, date: f.date, texte: f.texte, html: '', pj: f.pj, brouillon: f.dos === 'brouillons' }] }; }
  if (action === 'agir') {
    const o = x.op;
    if (o === 'archiver') f.dos = 'tous'; else if (o === 'corbeille') f.dos = 'corbeille'; else if (o === 'indesirable') f.dos = 'indesirables';
    else if (o === 'boite') f.dos = 'boite'; else if (o === 'nonlu') f.nonLu = true; else if (o === 'etoile') f.etoile = true; else if (o === 'sansetoile') f.etoile = false;
    return { ok: true };
  }
  if (action === 'envoyer' || action === 'repondre') return { ok: true };
  return { erreur: 'Action inconnue.' };
}
async function mail(action, extra = {}) {
  if (!CLOUD) { await new Promise((r) => setTimeout(r, 120)); const j = mailDemo(action, extra); if (j.erreur) throw new Error(j.erreur); return j; }
  if (!scriptValide(urlScript())) throw new Error('pas-installe');
  const cle = await cleEquipe(); if (!cle) throw new Error('La clé de la messagerie est introuvable (tools/supabase/ajout-appli.sql installé ?).');
  const r = await fetch(urlScript(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, cle, ...extra }) });
  const j = await r.json().catch(() => ({ erreur: 'Réponse illisible du script Google. Il faut peut-être publier la nouvelle version du script.' }));
  if (j.erreur) throw new Error(j.erreur === 'Clé invalide.' ? 'Le script Google n\'a pas la bonne clé : collez la clé (Équipe et réglages › Messagerie) dans la ligne CLE_AVIS du script.' : j.erreur);
  return j;
}
const mailPret = () => !CLOUD || scriptValide(urlScript());
async function chargerBoite(suite) {
  if (!mailPret()) { S.boite = null; return; }
  mailOcc = true;
  try {
    const j = await mail('boite', { dossier: mailQ ? 'recherche' : mailDossier, q: mailQ, debut: suite ? (S.boite || []).length : 0 });
    S.boite = suite ? (S.boite || []).concat(j.fils || []) : (j.fils || []); mailPlus = !!j.plus; if (j.compteurs) mailCpt = j.compteurs; mailErr = '';
  } catch (e) { if (!suite) S.boite = null; mailErr = e.message; }
  mailOcc = false;
  if (vue === 'messagerie' || vue === 'jour') rendre(); else dessinerMenu();
}
const adresseChateau = () => (S.kv.public || {}).email || 'chateaudelabove@gmail.com';
const mxNom = (de) => (String(de || '').replace(/<.*>/, '').replace(/"/g, '').trim() || String(de || '').replace(/[<>]/g, '')) || '—';
const mxAdr = (de) => { const m = String(de || '').match(/<([^>]+)>/); return m ? m[1] : String(de || '').trim(); };
const TEINTES = ['#2F4A35', '#8A6B2F', '#5F7A96', '#9B5B45', '#6B7F4E', '#7A5C7E'];
const pastille = (de) => { const n = mxNom(de), c = TEINTES[[...mxAdr(de)].reduce((s, ch) => s + ch.charCodeAt(0), 0) % TEINTES.length]; return `<span class="mx-av" style="background:${c}">${esc((n.match(/[A-Za-zÀ-ÿ0-9]/) || ['?'])[0].toUpperCase())}</span>`; };
function dateCourte(iso) {
  const d = new Date(iso), n = new Date();
  if (d.toDateString() === n.toDateString()) return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('fr-FR', d.getFullYear() === n.getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
}
const dateLongue = (iso) => new Date(iso).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const nomDossier = () => mailQ ? 'Résultats pour « ' + mailQ + ' »' : (DOSS.find((d) => d[0] === mailDossier) || DOSS[0])[1];

V.messagerie = () => {
  if (!mailPret()) return `<section class="sec mx-relier"><h3>Relier la boîte du château</h3><p>La messagerie passe par le script Google du compte ${esc(adresseChateau())}. Une fois installé (guide : <a href="/tools/supabase/INSTALLATION-APPLI.md" target="_blank" rel="noopener">étape 4</a>), collez ici son adresse, qui se termine par <code>/exec</code>.</p><form class="adr-r" data-act="mailurl"><input class="in" name="u" placeholder="https://script.google.com/macros/s/…/exec" required><button class="btn" type="submit">Enregistrer</button></form></section>`;
  const L = S.boite, f = mailFil, lit = !!(f || mailNouveau);
  const dossiers = `<nav class="mx-dos" aria-label="Dossiers">
    <button class="mx-new" type="button" data-act="mailnouveau">${mico('pen')}<span>Nouveau message</span></button>
    ${DOSS.map(([k, l, i]) => { const n = mailCpt[k]; return `<button type="button" data-act="maildossier" data-k="${k}" aria-current="${!mailQ && mailDossier === k}">${mico(i)}<span>${l}</span>${n ? `<b>${n}</b>` : ''}</button>`; }).join('')}
    <p class="mx-adr">${esc(adresseChateau())}${CLOUD ? '' : '<br>Démonstration : boîte d\'exemple.'}</p></nav>`;
  const ligne = (x) => `<li><button type="button" data-act="mailfil" data-id="${esc(x.id)}" class="${x.nonLu ? 'nl' : ''}" aria-current="${!!(f && f.id === x.id)}">
      ${pastille(mailDossier === 'envoyes' || mailDossier === 'brouillons' ? (x.a || x.de) : x.de)}
      <span class="mx-l1"><span class="mx-qui">${esc(mailDossier === 'envoyes' || mailDossier === 'brouillons' ? 'À : ' + mxNom(x.a || x.de) : mxNom(x.de))}${x.n > 1 ? ` <i>${x.n}</i>` : ''}</span><time>${dateCourte(x.date)}</time></span>
      <span class="mx-suj">${esc(x.sujet)}</span>
      <span class="mx-ext">${esc(x.extrait)}</span>
      <span class="mx-ic">${x.etoile ? `<span class="et">${mico('star')}</span>` : ''}${x.pj ? mico('clip') : ''}</span></button></li>`;
  const liste = `<div class="mx-liste">
    <form class="mx-cherche" data-act="mailcherche" role="search">${mico('search')}<input name="q" type="search" value="${esc(mailQ)}" placeholder="Rechercher un e-mail, un nom, un mot…" aria-label="Rechercher dans les e-mails" enterkeyhint="search">${mailQ ? `<button type="button" class="mx-ib" data-act="maileffacer" aria-label="Effacer la recherche">${mico('x')}</button>` : ''}</form>
    <div class="mx-tete"><h3>${esc(nomDossier())}</h3><button type="button" class="mx-ib${mailOcc ? ' tourne' : ''}" data-act="mailmaj" aria-label="Actualiser" title="Actualiser">${mico('refresh')}</button></div>
    ${mailErr ? `<p class="err mx-err">${esc(mailErr)}</p>` : ''}
    ${L == null ? '<div class="mx-vide"><span class="mx-sp"></span>Chargement…</div>' : L.length ? `<ul>${L.map(ligne).join('')}</ul>${mailPlus ? `<button type="button" class="mx-plus" data-act="mailsuite">${mailOcc ? 'Chargement…' : 'Afficher les e-mails plus anciens'}</button>` : ''}`
      : `<div class="mx-vide">${mico(mailQ ? 'search' : 'inbox')}${mailQ ? 'Aucun e-mail ne correspond.' : 'Ce dossier est vide.'}</div>`}
  </div>`;
  let lecture;
  if (mailNouveau) {
    const n = mailNouveau;
    lecture = `<form class="mx-lec mx-comp" data-act="mailenvoyer"><div class="mx-barre"><button type="button" class="mx-ib mx-retour" data-act="mailfermer" aria-label="Retour">${mico('back')}</button><h3>Nouveau message</h3><button type="button" class="mx-ib" data-act="mailfermer" aria-label="Fermer">${mico('x')}</button></div>
      <label class="mx-ch"><span>De</span><input value="${esc(adresseChateau())}" disabled></label>
      <label class="mx-ch"><span>À</span><input name="a" type="email" multiple required value="${esc(n.a || '')}" placeholder="adresse@exemple.fr" autocomplete="email"></label>
      <label class="mx-ch"><span>Objet</span><input name="s" required maxlength="200" value="${esc(n.s || '')}"></label>
      <textarea name="t" required rows="14" aria-label="Message">${esc(n.t || 'Bonjour,\n\n\n\nBien cordialement,\nChâteau de la Bôve')}</textarea>
      <div class="mx-actions"><button class="btn" type="submit">${mico('send')}Envoyer</button><button class="btn o" type="button" data-act="mailfermer">Annuler</button></div></form>`;
  } else if (f) {
    const dos = f.dossier || mailDossier, spam = dos === 'indesirables', corb = dos === 'corbeille', ici = dos === 'boite';
    const bouton = (op, ic, l) => `<button type="button" class="mx-ib" data-act="mailagir" data-op="${op}" aria-label="${l}" title="${l}">${mico(ic)}</button>`;
    lecture = `<article class="mx-lec"><div class="mx-barre"><button type="button" class="mx-ib mx-retour" data-act="mailfermer" aria-label="Retour à la liste">${mico('back')}</button>
      <div class="mx-outils">${ici ? bouton('archiver', 'archive', 'Archiver') : ''}${spam || corb ? bouton('boite', 'inboxin', spam ? 'Pas indésirable : remettre dans la boîte' : 'Remettre dans la boîte') : bouton('indesirable', 'spam', 'Signaler comme indésirable')}${corb ? '' : bouton('corbeille', 'trash', 'Mettre à la corbeille')}${bouton('nonlu', 'unread', 'Marquer comme non lu')}
      <button type="button" class="mx-ib${f.etoile ? ' on' : ''}" data-act="mailagir" data-op="${f.etoile ? 'sansetoile' : 'etoile'}" aria-label="${f.etoile ? 'Retirer des suivis' : 'Suivre'}" title="${f.etoile ? 'Retirer des suivis' : 'Suivre'}" aria-pressed="${!!f.etoile}">${mico('star')}</button></div>
      <a class="mx-ib" href="https://mail.google.com/mail/u/?authuser=${encodeURIComponent(adresseChateau())}#all/${esc(f.id)}" target="_blank" rel="noopener" aria-label="Ouvrir dans Gmail" title="Ouvrir dans Gmail">${mico('ext')}</a></div>
      <h2 class="mx-titre">${esc(f.sujet || '(sans objet)')}</h2>
      ${f.charge ? '<div class="mx-vide"><span class="mx-sp"></span>Chargement…</div>' : (f.messages || []).map((m, i, A) => `<section class="mx-msg${i < A.length - 1 && A.length > 2 ? ' replie' : ''}">
        <header data-act="mailplier">${pastille(m.de)}<div><b>${esc(mxNom(m.de))}</b> <span class="ex">${esc(mxAdr(m.de))}</span>${m.brouillon ? ' <span class="mx-tag">Brouillon</span>' : ''}<br><span class="ex">à ${esc(m.a || '')}</span></div><time class="ex">${dateLongue(m.date)}</time></header>
        ${m.html ? `<iframe class="mx-html" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" title="Contenu de l'e-mail" data-i="${i}"></iframe>` : `<div class="mx-txt">${esc(m.texte).replace(/\n/g, '<br>')}</div>`}
        ${(m.pj || []).length ? `<div class="mx-pj">${m.pj.map((p) => `<span>${mico('clip')}${esc(p)}</span>`).join('')}</div>` : ''}</section>`).join('')}
      ${f.charge ? '' : mailRep ? `<form class="mx-rep" data-act="mailenvoi"><p class="ex">Réponse à ${esc(mxNom(((f.messages || []).filter((m) => !m.brouillon).slice(-1)[0] || {}).de))}, envoyée depuis ${esc(adresseChateau())}</p><textarea name="t" rows="8" required>Bonjour,\n\n\n\nBien cordialement,\nChâteau de la Bôve</textarea><div class="mx-actions"><button class="btn" type="submit">${mico('send')}Envoyer</button><button class="btn o" type="button" data-act="mailrep">Annuler</button></div></form>`
        : `<div class="mx-actions"><button class="btn" type="button" data-act="mailrep">${mico('reply')}Répondre</button><button class="btn o" type="button" data-act="mailclaude">Copier et demander à Claude</button></div>`}
    </article>`;
  } else lecture = `<div class="mx-lec mx-rien">${mico('all')}<p>Choisissez un e-mail à lire.</p></div>`;
  return `<div class="mx${lit ? ' lit' : ''}">${dossiers}${liste}${lecture}</div>`;
};
APRES.messagerie = () => {
  if (mailPret() && S.boite == null && !mailErr && !mailOcc) chargerBoite();
  // e-mails mis en forme : affichés dans un cadre isolé (sans script), à la bonne hauteur
  document.querySelectorAll('.mx-html').forEach((fr) => {
    const m = mailFil && (mailFil.messages || [])[+fr.dataset.i]; if (!m) return;
    fr.srcdoc = '<!doctype html><meta charset="utf-8"><base target="_blank"><style>body{margin:0;font:15px/1.55 -apple-system,"Segoe UI",sans-serif;color:#1E2622;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}a{color:#2F4A35}blockquote{margin:0 0 0 8px;padding-left:10px;border-left:2px solid #DAD6CA;color:#5F6963}</style>' + m.html;
    const ajuster = () => { try { fr.style.height = (fr.contentDocument.documentElement.scrollHeight + 4) + 'px'; } catch (e) {} };
    fr.addEventListener('load', () => { ajuster(); setTimeout(ajuster, 400); setTimeout(ajuster, 1500); });
  });
};
ACT.adrok = async (f) => { const a = f.a.value.trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a)) return toast('Adresse e-mail non valable.'); await DB.kvSet('public', { ...(S.kv.public || {}), email: a }, false); toast('Adresse enregistrée : le site l\'affiche maintenant.'); rendre(); };
ACT.mailurl = async (f) => { const u = f.u.value.trim(); if (!scriptValide(u)) return toast("Ce n'est pas une adresse de script Google (elle doit se terminer par /exec)."); await majAppli({ mailUrl: u }); S.boite = null; mailErr = ''; rendre(); };
ACT.maildossier = (b) => { mailDossier = b.dataset.k; mailQ = ''; S.boite = null; mailFil = null; mailNouveau = null; mailErr = ''; rendre(true); };
ACT.mailcherche = (f) => { mailQ = f.q.value.trim().slice(0, 200); S.boite = null; mailFil = null; mailErr = ''; rendre(); };
ACT.maileffacer = () => { mailQ = ''; S.boite = null; mailErr = ''; rendre(); };
ACT.mailmaj = () => { if (mailOcc) return; mailErr = ''; chargerBoite(); rendre(); };
ACT.mailsuite = () => { if (!mailOcc) { chargerBoite(true); rendre(); } };
ACT.mailfermer = () => { mailFil = null; mailNouveau = null; mailRep = false; rendre(); };
ACT.mailnouveau = () => { mailNouveau = {}; mailFil = null; mailRep = false; rendre(); const a = document.querySelector('.mx-comp [name=a]'); if (a) a.focus(); };
ACT.mailfil = async (b) => {
  const id = b.dataset.id, x = (S.boite || []).find((y) => y.id === id);
  mailFil = { id, sujet: x ? x.sujet : '', etoile: x && x.etoile, charge: 1 }; mailRep = false; mailNouveau = null; rendre();
  try {
    const j = await mail('fil', { id });
    if (mailFil && mailFil.id === id) mailFil = { id, ...j };
    if (x && x.nonLu) { x.nonLu = false; if (mailDossier === 'boite' && mailCpt.boite) mailCpt.boite--; }
  } catch (e) { mailFil = null; mailErr = e.message; }
  rendre();
};
ACT.mailagir = async (b) => {
  const op = b.dataset.op, f = mailFil; if (!f) return;
  if (op === 'indesirable' && !confirm('Signaler cet e-mail comme indésirable ? Les prochains e-mails de cet expéditeur iront dans « Indésirables ».')) return;
  b.disabled = true;
  await mail('agir', { id: f.id, op });
  const x = (S.boite || []).find((y) => y.id === f.id);
  if (op === 'etoile' || op === 'sansetoile') { f.etoile = op === 'etoile'; if (x) x.etoile = f.etoile; if (mailDossier === 'suivis' && !f.etoile && !mailQ) S.boite = S.boite.filter((y) => y.id !== f.id); rendre(); return; }
  const msg = { archiver: 'E-mail archivé (il reste dans « Tous les e-mails »).', corbeille: 'E-mail mis à la corbeille.', indesirable: 'E-mail signalé comme indésirable.', boite: 'E-mail remis dans la boîte de réception.', nonlu: 'Marqué comme non lu.' }[op];
  if (op === 'nonlu') { if (x) x.nonLu = true; } else if (S.boite) S.boite = S.boite.filter((y) => y.id !== f.id);
  mailFil = null; toast(msg); rendre(); chargerBoite();
};
ACT.mailplier = (b) => { const m = b.closest('.mx-msg'); if (m.classList.contains('replie') || m.nextElementSibling && m.nextElementSibling.classList.contains('mx-msg')) m.classList.toggle('replie'); };
ACT.mailrep = () => { mailRep = !mailRep; rendre(); if (mailRep) { const t = document.querySelector('.mx-rep textarea'); if (t) { t.focus(); t.setSelectionRange(9, 9); t.scrollIntoView({ block: 'center' }); } } };
ACT.mailenvoi = async (f) => {
  const t = f.t.value.trim(), m = (mailFil.messages || []).filter((y) => !y.brouillon).slice(-1)[0];
  if (!t || !confirm('Envoyer cette réponse à ' + (m ? m.de : 'ce correspondant') + ' depuis ' + adresseChateau() + ' ?')) return;
  await mail('repondre', { id: mailFil.id, texte: t }); mailRep = false; toast('Réponse envoyée.'); ACT.mailfil({ dataset: { id: mailFil.id } });
};
ACT.mailenvoyer = async (f) => {
  const a = f.a.value.trim(), s = f.s.value.trim(), t = f.t.value.trim();
  mailNouveau = { a, s, t };
  if (!a || !s || !t) return toast('Remplissez le destinataire, l\'objet et le message.');
  if (!confirm('Envoyer ce message à ' + a + ' depuis ' + adresseChateau() + ' ?')) return;
  await mail('envoyer', { a, sujet: s, texte: t }); mailNouveau = null; toast('Message envoyé.'); rendre();
  if (mailDossier === 'envoyes') chargerBoite();
};
ACT.mailclaude = () => { const f = mailFil; copierPourClaude('E-mail reçu au château de la Bôve : « ' + (f.sujet || '') + ' »\n\n' + (f.messages || []).map((m) => 'De : ' + m.de + '\n' + (m.texte || '').slice(0, 3000)).join('\n\n---\n\n') + '\n\nAide-moi à répondre.'); };

// ---------- AVIS (mêmes règles que l'espace propriétaire : rien n'est publié sans clic et sans accord du client) ----------
let avF = 'lire';
const AVT = { gite: 'Maison', appart: 'Appartement', mariage: 'Mariage', seminaire: 'Séminaire' };
async function chargerAvis() {
  if (!CLOUD) { try { const v = JSON.parse(localStorage.getItem('bove-avis')); S.avis = Array.isArray(v) ? v : []; } catch (e) { S.avis = []; } return; }
  const { data, error } = await SB.from('avis').select('*').order('cree', { ascending: false }); S.avis = error ? null : data || [];
}
async function avMaj(id, p) { if (!CLOUD) { const x = S.avis.find((a) => a.id === id); Object.assign(x, p); localStorage.setItem('bove-avis', JSON.stringify(S.avis)); return; } const { error } = await SB.from('avis').update(p).eq('id', id); if (error) throw new Error("L'avis n'a pas pu être modifié."); }
async function avSuppr(id) { if (!CLOUD) { S.avis = S.avis.filter((a) => a.id !== id); localStorage.setItem('bove-avis', JSON.stringify(S.avis)); return; } const { error } = await SB.from('avis').delete().eq('id', id); if (error) throw new Error("L'avis n'a pas pu être supprimé."); }
V.avis = () => {
  if (S.avis === null) return '<div class="sec"><p class="err">Les avis n\'ont pas pu être chargés. La partie « Avis » est-elle installée dans Supabase (tools/supabase/ajout-avis.sql) ?</p></div>';
  const L = S.avis || [], G = { lire: (a) => a.recu_le && !a.publie, pub: (a) => a.publie, att: (a) => !a.recu_le && a.envoye_le, prep: (a) => !a.recu_le && !a.envoye_le };
  const M = L.filter(G[avF]), et = (n) => '★'.repeat(n || 0) + '☆'.repeat(5 - (n || 0));
  return `<div class="kp4">${[['lire', 'À lire'], ['pub', 'Publiés sur le site'], ['att', 'En attente du client'], ['prep', 'E-mail à envoyer']].map(([k, l]) => `<button type="button" data-act="avf" data-k="${k}" aria-pressed="${avF === k}"><b>${L.filter(G[k]).length}</b><span>${l}</span></button>`).join('')}</div>
  <section class="sec">${M.length ? M.map((a) => { const meta = [AVT[a.type] || '', a.fin ? 'fin le ' + fmt(a.fin) : '', a.recu_le ? 'avis du ' + fmt(a.recu_le.slice(0, 10)) : a.envoye_le ? 'e-mail envoyé le ' + fmt(a.envoye_le.slice(0, 10)) : 'e-mail prévu le lendemain matin'].filter(Boolean).join(' · ');
    if (!a.recu_le) return `<div class="av"><div><span class="who2">${esc(a.nom || 'Client')}</span><br><span class="ex">${esc(meta)}</span></div><div class="btns">${a.envoye_le ? `<button class="btn o" type="button" data-act="avact" data-id="${esc(a.id)}" data-a="renvoyer">Renvoyer demain matin</button>` : ''}<button class="btn d" type="button" data-act="avact" data-id="${esc(a.id)}" data-a="suppr" data-q="Ne pas demander d'avis à ce client ?">Ne pas envoyer</button></div></div>`;
    return `<div class="av"><div><span class="who2">${esc(a.auteur || a.nom || 'Client')}</span> <span class="etoiles">${et(a.note)}</span> <span class="st ${a.publie ? 'st-ok' : 'st-nouvelle'}">${a.publie ? 'Publié' : 'À lire'}</span><br><span class="ex">${esc(meta)}${a.accord ? '' : ' · le client ne souhaite pas que son avis soit publié'}</span></div>
    <div class="btns">${a.publie ? `<button class="btn o" type="button" data-act="avact" data-id="${esc(a.id)}" data-a="retirer">Retirer du site</button>` : `<button class="btn" type="button" data-act="avact" data-id="${esc(a.id)}" data-a="publier" ${a.accord ? '' : 'disabled'}>Publier sur le site</button>`}<button class="btn d" type="button" data-act="avact" data-id="${esc(a.id)}" data-a="suppr" data-q="Supprimer définitivement cet avis ?">Supprimer</button></div>
    <blockquote>« ${esc(a.texte)} »</blockquote></div>`; }).join('') : `<p class="ex">${{ lire: 'Aucun avis à lire pour le moment.', pub: 'Aucun avis publié : la partie « Avis » du site reste invisible.', att: 'Aucun client en attente.', prep: 'Aucun e-mail en préparation.' }[avF]}</p>`}</section>
  <p class="ex" style="margin-top:12px">Le lendemain de la fin d'un séjour, d'un séminaire ou d'un mariage confirmé, le client reçoit un lien pour laisser son avis. Rien n'est publié sans votre clic.</p>`;
};
ACT.avf = (b) => { avF = b.dataset.k; rendre(); };
ACT.avact = async (b) => {
  const id = b.dataset.id, a = b.dataset.a; if (b.dataset.q && !confirm(b.dataset.q)) return;
  if (a === 'suppr') await avSuppr(id); else await avMaj(id, a === 'publier' ? { publie: true } : a === 'retirer' ? { publie: false } : { envoye_le: null });
  await chargerAvis(); rendre();
};

// ---------- VUES DU SITE ----------
const VIS_SRC = { google: 'Google', airbnb: 'Airbnb', reseaux: 'Réseaux sociaux', direct: 'Lien direct ou favori', autre: 'Autres sites' }, VIS_LANG = { fr: 'Français', en: 'Anglais', es: 'Espagnol' };
let VIS = undefined;
async function chargerVues() {
  if (!CLOUD) { VIS = []; return; }
  const all = []; for (let a = 0; ; a += 1000) { const { data, error } = await SB.from('visites').select('jour,langue,source,n').order('jour').range(a, a + 999); if (error) { VIS = null; return; } all.push(...data); if (data.length < 1000) break; }
  VIS = all;
}
V.vues = () => {
  if (VIS === undefined) return '<div class="sec vide">Chargement…</div>';
  if (VIS === null) return '<div class="sec"><p class="err">Les vues n\'ont pas pu être chargées (tools/supabase/ajout-visites.sql installé ?).</p></div>';
  const t = auj(), J = new Map(); VIS.forEach((r) => J.set(r.jour, (J.get(r.jour) || 0) + r.n));
  const s = (k) => { let n = 0; for (let i = 0; i < k; i++) n += J.get(plusJ(t, -i)) || 0; return n; }, tot = somme(VIS.map((r) => r.n)), nb = (n) => n.toLocaleString('fr-FR');
  const days = [...Array(30)].map((_, i) => plusJ(t, i - 29)), vals = days.map((d) => J.get(d) || 0), mx = Math.max(1, ...vals);
  const R = VIS.filter((r) => r.jour >= days[0]), n30 = somme(R.map((r) => r.n)) || 1;
  const bars = (lab, key) => { const m = {}; R.forEach((r) => { m[r[key]] = (m[r[key]] || 0) + r.n; }); return Object.keys(lab).map((k) => [k, m[k] || 0]).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<li style="--p:${Math.round(n / n30 * 100)}%"><span>${lab[k]}</span><span>${nb(n)} · ${Math.round(n / n30 * 100)} %</span><i></i></li>`).join(''); };
  return `<div class="kp4">${[[s(1), "Aujourd'hui"], [s(7), '7 derniers jours'], [s(30), '30 derniers jours'], [tot, 'Depuis le début']].map(([n, l]) => `<div><b>${nb(n)}</b><span>${l}</span></div>`).join('')}</div>
  <div class="cols"><section class="sec"><h3>30 derniers jours</h3><div class="vis">${vals.map((v, i) => `<i class="${D(days[i]).getDay() % 6 === 0 ? 'we' : ''}" style="height:${v / mx * 100}%" title="${esc(fmtC(days[i]))} : ${v}"></i>`).join('')}</div><div class="vis-ax"><span>${fmtC(days[0])}</span><span>${fmtC(days[15])}</span><span>${fmtC(days[29])}</span></div><p class="ex" style="margin-top:8px">En doré : samedis et dimanches. Une vue = une ouverture du site, sans cookie ni nom.</p></section>
  <div class="pile"><section class="sec"><h3>Provenance</h3><ul class="lst">${bars(VIS_SRC, 'source')}</ul></section><section class="sec"><h3>Langue</h3><ul class="lst">${bars(VIS_LANG, 'langue')}</ul></section></div></div>`;
};
APRES.vues = () => { if (VIS === undefined) chargerVues().then(() => { if (vue === 'vues') rendre(); }); };

// ---------- ÉQUIPE ET RÉGLAGES ----------
let pushEtat = '', icalCle = '', eqMsg = '';
V.equipe = () => {
  const a = appli(), T = tarifs(), own = S.role === 'owner', ab = (S.kv.airbnb || {}), pr = { ...Object.fromEntries(PREFS.map(([k]) => [k, true])), ...PUSH.prefsLocales() };
  const exn = nbExemples();
  const notif = !PUSH.dispo() ? (PUSH.apple() && !PUSH.installee() ? "Sur iPhone et iPad, les notifications marchent seulement une fois l'appli ajoutée à l'écran d'accueil (Safari › Partager › « Sur l'écran d'accueil »), puis ouverte depuis son icône." : "Ce navigateur ne permet pas les notifications.")
    : pushEtat === 'actif' ? 'Activées sur cet appareil.' : pushEtat === 'refuse' ? "Refusées sur cet appareil : autorisez-les dans les réglages de l'appareil, pour cette appli." : 'Pas encore activées sur cet appareil.';
  return `<div class="grid3">
  <section class="sec"><h3>Équipe</h3>${S.eq.map((e) => `<div class="sw"><span>${esc(e.nom || e.email.split('@')[0])}<br><span class="ex">${esc(e.email)}</span></span><span class="ex">${e.role === 'owner' ? 'propriétaire' : 'voit et modifie tout'}${own && e.role !== 'owner' ? ` <button class="lk" type="button" data-act="eqretirer" data-e="${esc(e.email)}">Retirer</button>` : ''}</span></div>`).join('')}
   <form class="adr-r" data-act="eqnom" style="margin-top:12px"><input class="in" name="n" maxlength="40" value="${esc((S.eq.find((e) => e.email === S.moi) || {}).nom || '')}" placeholder="Mon prénom (affiché dans les tâches)" aria-label="Mon prénom"><button class="btn o" type="submit">Enregistrer</button></form>
   ${own ? `<h3 class="h3" style="margin-top:20px;font-size:21px">Ajouter une personne</h3><form data-act="eqajout" class="ff"><label class="f full">E-mail<input name="e" type="email" autocomplete="off" required></label><label class="f">Mot de passe<input name="p" type="password" autocomplete="new-password" placeholder="8 caractères minimum" required></label><label class="f">Confirmer<input name="p2" type="password" autocomplete="new-password" required></label><button class="btn full" type="submit">Créer l'accès</button></form><p class="ex" style="margin-top:6px">Donnez le mot de passe de vive voix, jamais par e-mail.</p>` : '<p class="ex" style="margin-top:10px">Seul le propriétaire peut ajouter ou retirer une personne.</p>'}
   ${eqMsg ? `<p class="okm">${esc(eqMsg)}</p>` : ''}</section>

  <section class="sec"><h3>Notifications</h3><p class="ex" style="margin-bottom:8px">${esc(notif)}</p>
   ${PUSH.dispo() ? `<div class="btns" style="margin-bottom:10px">${pushEtat === 'actif' ? '<button class="btn o" type="button" data-act="pushessai">Envoyer un essai</button><button class="btn o" type="button" data-act="pushoff">Désactiver ici</button>' : '<button class="btn" type="button" data-act="pushon">Activer sur cet appareil</button>'}</div>` : ''}
   ${PREFS.map(([k, l]) => `<label class="sw"><span>${l}</span><input type="checkbox" data-ch="pref" data-k="${k}" ${pr[k] ? 'checked' : ''}></label>`).join('')}
   <p class="ex" style="margin-top:8px">Chacun choisit sur chacun de ses appareils.</p></section>

  <section class="sec"><h3>Installer l'appli</h3>${installer ? '<button class="btn" type="button" data-act="installer" style="margin-bottom:12px">Installer sur cet appareil</button>' : ''}
   <dl><dt>iPad, iPhone</dt><dd>Safari › Partager › « Sur l'écran d'accueil »</dd><dt>PC</dt><dd>Chrome ou Edge › bouton « Installer » dans la barre d'adresse</dd><dt>Mac</dt><dd>Safari › Fichier › « Ajouter au Dock »</dd><dt>Android</dt><dd>Chrome › ⋮ › « Installer l'application »</dd></dl>
   <h3 class="h3" style="font-size:21px">Mon Claude</h3><form class="adr-r" data-act="claudelien"><input class="in" name="u" value="${esc(lienClaude())}" aria-label="Lien ouvert par Demander à Claude"><button class="btn o" type="submit">Enregistrer</button></form>
   <p class="ex" style="margin:6px 0 10px">Le lien ouvert par « Demander à Claude » sur cet appareil : collez celui de votre projet Claude si vous en avez un.</p>
   <button class="btn o" type="button" data-act="fiche">Copier la fiche du château pour Claude</button><p class="ex" style="margin-top:6px">À coller une fois dans votre Claude (ou dans les instructions de votre projet) : il connaîtra les tarifs, les règles, les demandes et les tournages en cours. À recopier de temps en temps.</p></section>

  <section class="sec"><h3>Airbnb</h3><form data-act="airbnbliens" class="ff"><label class="f full">Lien calendrier Airbnb de la maison<input name="gite" value="${esc((a.airbnb || {}).gite || '')}" placeholder="https://www.airbnb.fr/calendar/ical/….ics?s=…"></label><label class="f full">Lien calendrier Airbnb de l'appartement<input name="appart" value="${esc((a.airbnb || {}).appart || '')}" placeholder="https://www.airbnb.fr/calendar/ical/….ics?s=…"></label><div class="btns full"><button class="btn o" type="submit">Enregistrer</button><button class="btn o" type="button" data-act="airbnbsync">Synchroniser maintenant</button></div></form>
   <p class="ex" style="margin:8px 0">À copier dans Airbnb › Agenda › Disponibilités › « Synchroniser les agendas » › « Exporter l'agenda ». ${ab.maj ? 'Dernière synchronisation : ' + new Date(ab.maj).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' (' + ((ab.gite || []).length + (ab.appart || []).length) + ' réservation(s)).' : ''}</p>
   ${Object.entries(ab.erreurs || {}).map(([p, e]) => `<p class="err">${p === 'gite' ? 'Maison' : 'Appartement'} : ${esc(e)}</p>`).join('')}
   <p style="font-size:14px;margin:10px 0 6px">Et dans l'autre sens, à coller dans Airbnb › « Importer un agenda » :</p>
   ${icalCle ? ['gite', 'appart'].map((p) => `<div class="adr-r" style="margin-bottom:6px"><input class="in" readonly value="${esc(FN('airbnb') + '?logement=' + p + '&cle=' + icalCle)}" aria-label="Lien ${p === 'gite' ? 'maison' : 'appartement'}"><button class="btn o" type="button" data-act="copie" data-t="${esc(FN('airbnb') + '?logement=' + p + '&cle=' + icalCle)}">${p === 'gite' ? 'Maison' : 'Appart.'}</button></div>`).join('') : '<p class="ex">Liens disponibles une fois l\'appli installée dans Supabase.</p>'}</section>

  <section class="sec"><h3>Ménage et linge</h3>${['gite', 'appart'].map((p) => `<label class="f" style="margin-bottom:10px">${p === 'gite' ? 'Maison' : 'Appartement'} : par défaut<select data-ch="menage" data-k="${p}">${S.eq.map((e) => `<option value="${esc(e.email)}" ${((a.menage || {})[p] || proprio()) === e.email ? 'selected' : ''}>${esc(nomDe(e.email))}</option>`).join('')}</select></label>`).join('')}<p class="ex">La tâche se crée toute seule après chaque départ, et la personne reçoit une notification.</p>
   <h3 class="h3" style="margin-top:18px;font-size:21px">Prix de départ des tournages</h3><form data-act="tarifs" class="ff">${[['jour', "Jour de tournage (€ HT)"], ['int', 'Intérieur en plus (%)'], ['montage', 'Montage et démontage (% du jour)'], ['caution', 'Dépôt de garantie (€)'], ['maison', 'Maison (€ / nuit / pers.)'], ['appart', 'Appartement (€ / nuit / pers.)']].map(([k, l]) => `<label class="f">${l}<input name="${k}" inputmode="decimal" value="${esc(T[k])}"></label>`).join('')}<button class="btn o full" type="submit">Enregistrer les prix</button></form></section>

  <section class="sec"><h3>Messagerie</h3><p class="ex">Adresse e-mail du château (affichée sur le site : contact, mentions légales). Les demandes du site arrivent à l\'adresse réglée dans config.js : si vous la changez, prévenez Claude.</p><form class="adr-r" data-act="adrok" style="margin:8px 0 14px"><input class="in" name="a" type="email" value="${esc(adresseChateau())}" aria-label="Adresse e-mail du château" required><button class="btn o" type="submit">Enregistrer</button></form><p class="ex">Lien du script Google du château${scriptValide(urlScript()) ? ' : enregistré.' : ' : pas encore relié.'}</p><form class="adr-r" data-act="mailurl" style="margin:8px 0"><input class="in" name="u" value="${esc(urlScript())}" placeholder="https://script.google.com/macros/s/…/exec"><button class="btn o" type="submit">Enregistrer</button></form>
   ${own ? '<button class="btn o" type="button" data-act="clescript">Copier la clé à coller dans le script (ligne CLE_AVIS)</button><p class="ex" style="margin-top:6px">Ne la donnez à personne d\'autre.</p>' : ''}
   <h3 class="h3" style="margin-top:18px;font-size:21px">Lien avec le site</h3><ul class="todo"><li>Les demandes du site arrivent dans l'appli.</li><li>Ce qui est bloqué ici s'affiche « Réservé » sur le site.</li><li>Les avis publiés ici apparaissent sur le site.</li></ul></section>

  <section class="sec"><h3>Exemples</h3><p>${exn ? 'L\'appli contient ' + exn + ' élément' + (exn > 1 ? 's' : '') + ' d\'exemple (une production, quelques tâches, une recette), pour la découvrir.' : 'Aucun exemple dans l\'appli.'}</p>
   ${exn ? '<button class="btn d" type="button" data-act="exemples">Retirer tous les exemples</button><p class="ex" style="margin-top:6px">Les vraies demandes, tâches et productions ne sont pas touchées.</p>' : ''}
   <h3 class="h3" style="margin-top:18px;font-size:21px">Ancienne version</h3><p class="ex">L'ancien espace propriétaire reste disponible : <a href="/#admin">chateau-bove.pages.dev/#admin</a>.</p></section>
  </div>`;
};
APRES.equipe = async () => {
  const s = await PUSH.abo().catch(() => null), e = s ? 'actif' : (PUSH.dispo() && Notification.permission === 'denied' ? 'refuse' : 'inactif');
  if (CLOUD && !icalCle) { const { data } = await SB.rpc('cle_ical'); if (data) { icalCle = data; if (vue === 'equipe') return rendre(); } }
  if (e !== pushEtat) { pushEtat = e; if (vue === 'equipe') rendre(); }
};
ACT.copie = (b) => copier(b.dataset.t, 'Lien copié.');
ACT.fiche = () => copier(ficheClaude(), 'Fiche copiée : collez-la dans Claude.');
ACT.claudelien = (f) => { const u = f.u.value.trim(); if (!/^https:\/\/claude\.ai\//.test(u)) return toast('Le lien doit commencer par https://claude.ai/'); sSet('localStorage', 'bove-claude', u); toast('Lien enregistré sur cet appareil.'); };
ACT.installer = async () => { if (!installer) return; installer.prompt(); await installer.userChoice; installer = null; rendre(); };
ACT.pushon = async () => { await PUSH.activer(); pushEtat = 'actif'; toast('Notifications activées sur cet appareil.'); rendre(); };
ACT.pushoff = async () => { await PUSH.desactiver(); pushEtat = 'inactif'; rendre(); };
ACT.pushessai = async () => { const n = await PUSH.essai(); toast(n ? 'Essai envoyé : la notification arrive.' : "Aucun appareil n'a reçu l'essai."); };
CHG.pref = async (i) => { const p = { ...Object.fromEntries(PREFS.map(([k]) => [k, true])), ...PUSH.prefsLocales(), [i.dataset.k]: i.checked }; await PUSH.prefs(p); };
CHG.menage = async (s) => { await majAppli({ menage: { ...(appli().menage || {}), [s.dataset.k]: s.value } }); toast('Enregistré.'); };
ACT.tarifs = async (f) => { const t = {}; Object.keys(TARIFS).forEach((k) => { t[k] = Math.max(0, nombre(f[k].value)); }); await majAppli({ tarifs: t }); toast('Prix enregistrés.'); rendre(); };
ACT.airbnbliens = async (f) => {
  const ok = (u) => !u || /^https:\/\/(www\.)?airbnb\.[a-z.]{2,8}\/calendar\/ical\/[\w-]+\.ics(\?[\w=&%.-]*)?$/.test(u);
  const g = f.gite.value.trim(), ap = f.appart.value.trim(); if (!ok(g) || !ok(ap)) return toast("Ce n'est pas un lien de calendrier Airbnb (il se termine par .ics?s=…).");
  await majAppli({ airbnb: { gite: g, appart: ap } }); toast('Liens enregistrés.'); await ACT.airbnbsync();
};
ACT.airbnbsync = async () => {
  if (!CLOUD) return toast('Disponible sur la vraie appli en ligne.');
  const r = await fetch(FN('airbnb'), { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.anonKey, Authorization: 'Bearer ' + (await jeton()) }, body: '{"action":"importer"}' });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erreur || "La fonction « airbnb » n'est pas encore installée dans Supabase.");
  await DB.charger(); await menageAuto(); toast('Airbnb synchronisé : ' + (j.gite + j.appart) + ' réservation(s).'); rendre();
};
ACT.clescript = async () => { const { data } = await SB.rpc('cle_script'); if (!data) return toast('Clé introuvable.'); copier(data, 'Clé copiée : collez-la dans le script Google, ligne CLE_AVIS.'); };
ACT.exemples = async () => { if (!confirm('Retirer tous les exemples ? Les vraies données ne sont pas touchées.')) return; await retirerExemples(); toast('Exemples retirés.'); rendre(); };
ACT.eqnom = async (f) => {
  const n = f.n.value.trim().slice(0, 40), me = S.eq.find((e) => e.email === S.moi); if (me) me.nom = n;
  if (CLOUD) { const { error } = await SB.from('equipe').update({ nom: n }).eq('email', S.moi); if (error) throw new Error("Le prénom n'a pas pu être enregistré (tools/supabase/ajout-appli.sql installé ?)."); } else demoSave();
  toast('Prénom enregistré.'); rendre();
};
ACT.eqretirer = async (b) => {
  const em = b.dataset.e; if (!confirm('Retirer l\'accès de ' + em + ' ? Cette personne ne pourra plus ouvrir l\'appli.')) return;
  if (CLOUD) { const { error } = await SB.from('equipe').delete().eq('email', em); if (error) throw new Error("L'accès n'a pas pu être retiré."); }
  S.eq = S.eq.filter((e) => e.email !== em); if (!CLOUD) { DEMO.eq = S.eq; demoSave(); } eqMsg = 'Accès retiré.'; rendre();
};
ACT.eqajout = async (f) => {
  const em = f.e.value.replace(/\s+/g, '').toLowerCase(), pw = f.p.value; eqMsg = '';
  if (!/^\S+@\S+\.\S+$/.test(em)) return toast('Adresse e-mail non valable.');
  if (pw.length < 8) return toast('Le mot de passe doit faire au moins 8 caractères.');
  if (pw !== f.p2.value) return toast('Les deux mots de passe ne sont pas identiques.');
  if (!CLOUD) { S.eq.push({ email: em, role: 'acces', nom: '' }); demoSave(); eqMsg = 'Accès créé (démonstration).'; return rendre(); }
  const ins = await SB.from('equipe').insert({ email: em, role: 'acces' }); if (ins.error && ins.error.code !== '23505') throw new Error("L'accès n'a pas pu être créé (" + ins.error.message + ').');
  const tmp = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'bove-tmp' } });
  const { data, error } = await tmp.auth.signUp({ email: em, password: pw });
  if (error) { if (!ins.error) await SB.from('equipe').delete().eq('email', em); throw new Error("L'accès n'a pas pu être créé (" + error.message + ').'); }
  const existait = data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0;
  eqMsg = existait ? 'Accès ouvert pour ' + em + ' : ce compte existait déjà, la personne garde son mot de passe.' : 'Accès créé pour ' + em + (data.session ? '.' : ". La personne doit d'abord ouvrir le lien de confirmation reçu par e-mail.");
  await DB.charger(); rendre();
};

// ---------- connexion et démarrage ----------
async function roleDe(user) { const em = (user && user.email || '').toLowerCase(); if (!em) return ''; const { data } = await SB.from('equipe').select('role').eq('email', em).maybeSingle(); return data ? data.role : ''; }
function montrerConnexion() {
  $('app').hidden = true; $('login').hidden = false;
  const em = sGet('localStorage', 'bove-email'); if (em) $('l-email').value = em;
  setTimeout(() => (em ? $('l-pass') : $('l-email')).focus(), 50);
}
$('l-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const err = $('l-err'), btn = $('l-btn');
  const em = $('l-email').value.replace(/\s+/g, '').toLowerCase(), pw = $('l-pass').value;
  if (!em || !pw) { err.textContent = 'Saisissez votre e-mail et votre mot de passe.'; err.hidden = false; return; }
  btn.disabled = true; btn.textContent = 'Vérification…'; err.hidden = true;
  const { data, error } = await SB.auth.signInWithPassword({ email: em, password: pw });
  let r = ''; if (!error) r = await roleDe(data.user).catch(() => '');
  btn.disabled = false; btn.textContent = 'Se connecter';
  if (error || !r) { if (!error) await SB.auth.signOut(); err.textContent = error ? (/confirm/i.test(error.message) ? "Confirmez d'abord votre adresse e-mail avec le lien reçu." : 'E-mail ou mot de passe incorrect. Attention aux majuscules.') : "Ce compte n'a pas accès à l'appli."; err.hidden = false; return; }
  const rem = $('l-rem').checked; sSet('localStorage', 'bove-noremember', rem ? null : '1'); sSet('sessionStorage', 'bove-live', '1'); sSet('localStorage', 'bove-email', rem ? em : null); sSet('localStorage', 'bove-pas-compter', '1');
  $('l-pass').value = ''; S.moi = em; S.role = r; demarrer();
});
$('logout').addEventListener('click', async () => { if (!confirm('Se déconnecter de l\'appli sur cet appareil ?')) return; if (CLOUD) await SB.auth.signOut(); S.moi = ''; S.role = ''; montrerConnexion(); });
$('bell').addEventListener('click', () => { const p = $('pop'); if (p.hidden) dessinerPop(); p.hidden = !p.hidden; $('bell').setAttribute('aria-expanded', String(!p.hidden)); });
$('ask').addEventListener('click', ouvrirClaude);
let pret = false;
async function rafraichir() {
  if (!pret || document.hidden) return;
  const a = document.activeElement; if (a && a.closest && a.closest('#view') && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return; // ne pas effacer une saisie en cours
  if (await DB.charger()) { await menageAuto(); rendre(); }
  chargerAvis().then(() => dessinerMenu()); chargerBoite();
}
async function demarrer() {
  $('login').hidden = true; $('app').hidden = false;
  $('view').innerHTML = '<div class="sec vide">Chargement…</div>';
  if (!(await DB.charger())) { $('view').innerHTML = '<div class="sec"><p class="err">Les données n\'ont pas pu être chargées. Vérifiez la connexion internet puis rechargez l\'appli.</p></div>'; return; }
  pret = true; lireAdresse(); rendre(true);
  await semerExemples(); await menageAuto(); rendre();
  chargerAvis().then(() => { dessinerMenu(); if (vue === 'avis') rendre(); }); chargerBoite();
  if ('serviceWorker' in navigator && CLOUD) navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.aller) location.href = e.data.aller; });
  document.addEventListener('visibilitychange', rafraichir); setInterval(rafraichir, 120000);
}
(async () => {
  if (!CLOUD) { S.moi = 'moi@exemple.fr'; S.role = 'owner'; return demarrer(); }
  try {
    // ouverte depuis l'icône de l'espace propriétaire du site : même connexion, même si « se souvenir » n'est pas coché
    const pont = +(sGet('localStorage', 'bove-pont') || 0); if (pont && Date.now() - pont < 60000) sSet('sessionStorage', 'bove-live', '1'); sSet('localStorage', 'bove-pont', null);
    let { data: { session } } = await SB.auth.getSession();
    if (session && sGet('localStorage', 'bove-noremember') === '1' && !sGet('sessionStorage', 'bove-live')) { await SB.auth.signOut(); session = null; }
    if (session) { const r = await roleDe(session.user).catch(() => ''); if (r) { S.moi = session.user.email.toLowerCase(); S.role = r; return demarrer(); } await SB.auth.signOut(); }
  } catch (e) {}
  montrerConnexion();
})();
})();
