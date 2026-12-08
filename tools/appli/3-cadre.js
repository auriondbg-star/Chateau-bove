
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
