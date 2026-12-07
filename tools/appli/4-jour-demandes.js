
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
