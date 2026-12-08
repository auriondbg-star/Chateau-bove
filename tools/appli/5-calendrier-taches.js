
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
