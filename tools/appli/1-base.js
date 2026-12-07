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
