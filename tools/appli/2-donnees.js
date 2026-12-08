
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
