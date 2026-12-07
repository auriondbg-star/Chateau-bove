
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
let finAn = new Date().getFullYear(), finMois = new Date().getMonth();
V.finances = () => {
  const f = finances(finAn), fp = finances(finAn - 1), reste = f.ca - f.encaisse, tm = Array.from({ length: 12 }, (_, i) => somme(f.mois.map((c) => c[i]))), mx = Math.max(1, ...tm);
  const ans = [...new Set([new Date().getFullYear(), new Date().getFullYear() - 1, finAn])].sort((a, b) => b - a);
  return `<div class="barre"><div class="filt">${ans.map((y) => `<button type="button" data-act="finan" data-y="${y}" aria-pressed="${finAn === y}">${y}</button>`).join('')}</div><button class="btn o" type="button" data-act="recvoir">Ajouter une recette</button></div>
  <div class="fin-top"><div><span class="lab">Chiffre d'affaires ${finAn}</span><span class="num">${eur0(f.ca)}</span>${fp.ca ? `<span class="${f.ca >= fp.ca ? 'up' : 'down'}">${f.ca >= fp.ca ? '+' : ''}${Math.round((f.ca / fp.ca - 1) * 100)} % par rapport à ${finAn - 1} (${eur0(fp.ca)})</span>` : '<span class="ex">rien en ' + (finAn - 1) + ' pour comparer</span>'}</div>
  <div><span class="lab">Encaissé</span><span class="num m">${eur0(f.encaisse)}</span><span class="ex">sur le compte</span></div>
  <div><span class="lab">À encaisser</span><span class="num m">${eur0(reste)}</span><span class="ex">soldes et séjours à venir</span></div></div>
  <div class="cols"><section class="sec"><h3>Mois par mois</h3>
   <div class="chart">${tm.map((v, i) => `<button type="button" data-act="finmois" data-m="${i}" aria-label="${MOIS[i]} : ${eur0(v)}" aria-pressed="${finMois === i}" data-v="${eur0(v)}" style="--h:${v / mx * 100}%">${CATS.map(([, , c], ci) => ci).reverse().map((ci) => f.mois[ci][i] ? `<i style="--c:var(${CATS[ci][2]});height:${f.mois[ci][i] / mx * 100}%"></i>` : '').join('')}</button>`).join('')}</div>
   <div class="months">${MOIS.map((m) => `<span>${m}</span>`).join('')}</div>
   <div class="leg">${CATS.map(([k, l, c]) => `<span class="k" style="--c:var(${c})">${l}</span>`).join('')}</div>
   <p class="ex" style="margin-top:10px">${maj1(D(finAn + '-' + String(finMois + 1).padStart(2, '0') + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))} : ${eur0(tm[finMois])}. Touchez un mois pour voir son total. Chaque montant compte le mois de l'événement ou de l'arrivée.</p></section>
  <section class="sec"><h3>Par activité</h3>${CATS.map(([k, l, c], ci) => { const v = somme(f.mois[ci]); return v || k !== 'autre' ? `<div class="rep"><span>${l}</span><span class="tr"><i style="--c:var(${c});width:${f.ca ? v / f.ca * 100 : 0}%"></i></span><span class="r num">${eur0(v)}</span></div>` : ''; }).join('')}
   <div class="tva" style="margin-top:20px"><div style="display:flex;justify-content:space-between;font-size:14px;margin-bottom:6px"><span>Seuil de franchise de TVA</span><span class="num" style="font-size:18px">${Math.round(f.ca / TVA_SEUIL * 100)} %</span></div><div class="tr"><i style="width:${Math.min(100, f.ca / TVA_SEUIL * 100)}%"></i></div><p class="ex" style="margin-top:6px">Repère de ${eur0(TVA_SEUIL)} tiré de l'étude juridique, à vérifier avec le comptable.</p></div></section></div>
  <section class="sec" style="margin-top:20px"><h3>Mouvements ${finAn}</h3>${f.mouv.length ? `<table class="tbl" style="border:0"><tbody>${f.mouv.slice(0, 40).map((m) => `<tr><td style="white-space:nowrap">${fmtC(m.d)}</td><td>${m.h ? `<a href="${m.h}" style="color:inherit">${esc(m.lib)}</a>` : esc(m.lib)}<br><span class="ex">${esc(m.note)}</span></td><td class="r num" style="font-size:19px">${eur(m.mt)}</td><td class="r"><span class="st ${m.ok ? 'st-ok' : 'st-nouvelle'}">${m.ok ? 'Reçu' : 'À encaisser'}</span>${m.rid ? ` <button class="x" type="button" data-act="recsuppr" data-id="${esc(m.rid)}" aria-label="Supprimer cette recette">×</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="ex">Aucun mouvement cette année.</p>'}
  <form class="ajout rec" id="rec-f" data-act="recajout" style="margin-top:16px"><label class="f">Date<input type="date" name="d" value="${auj()}"></label><label class="f">Libellé<input name="lib" maxlength="100" placeholder="Ex. : versement Airbnb de novembre" required></label><label class="f">Activité<select name="cat">${CATS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label><label class="f">Montant (€)<input name="m" inputmode="decimal" required></label><button class="btn" type="submit">Ajouter</button></form>
  <p class="ex" style="margin-top:8px">Les séjours payés par carte s'ajoutent seuls. Pour les mariages, séminaires et tournages : saisissez le montant et les paiements reçus dans la demande ou la fiche. Les versements Airbnb s'ajoutent ici.</p></section>`;
};
ACT.recvoir = () => { const f = $('rec-f'); if (f) { f.scrollIntoView({ behavior: 'smooth', block: 'center' }); f.lib.focus({ preventScroll: true }); } };
ACT.finan = (b) => { finAn = +b.dataset.y; rendre(); };
ACT.finmois = (b) => { finMois = +b.dataset.m; rendre(); };
ACT.recajout = async (f) => { const m = nombre(f.m.value); if (!m || !f.lib.value.trim()) return toast('Indiquez un libellé et un montant.'); await DB.kvSet('recettes', [...(S.kv.recettes || []), { id: nid('r'), date: f.d.value || auj(), lib: f.lib.value.trim().slice(0, 100), cat: f.cat.value, montant: m, par: S.moi }]); finAn = +(f.d.value || auj()).slice(0, 4); toast('Recette ajoutée.'); rendre(); };
ACT.recsuppr = async (b) => { if (!confirm('Supprimer cette recette ?')) return; await DB.kvSet('recettes', (S.kv.recettes || []).filter((x) => x.id !== b.dataset.id)); rendre(); };

// ---------- MESSAGERIE : la boîte du château, par le script Google du compte du château ----------
let cleEq = null, mailFil = null, mailRep = false, mailErr = '', mailDossier = 'boite';
async function cleEquipe() { if (cleEq) return cleEq; const { data } = await SB.rpc('cle_equipe'); cleEq = data || ''; return cleEq; }
const urlScript = () => appli().mailUrl || '';
const scriptValide = (u) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u || '');
async function mail(action, extra = {}) {
  if (!CLOUD) throw new Error('démo');
  if (!scriptValide(urlScript())) throw new Error('pas-installe');
  const cle = await cleEquipe(); if (!cle) throw new Error('La clé de la messagerie est introuvable (tools/supabase/ajout-appli.sql installé ?).');
  const r = await fetch(urlScript(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, cle, ...extra }) });
  const j = await r.json().catch(() => ({ erreur: 'Réponse illisible du script Google.' }));
  if (j.erreur) throw new Error(j.erreur === 'Clé invalide.' ? 'Le script Google n\'a pas la bonne clé : collez la clé (Équipe et réglages › Messagerie) dans la ligne CLE_AVIS du script.' : j.erreur);
  return j;
}
async function chargerBoite() {
  if (!CLOUD || !scriptValide(urlScript())) { S.boite = null; return; }
  try { const j = await mail('boite', { dossier: mailDossier === 'envoyes' ? 'envoyes' : '' }); S.boite = j.fils || []; mailErr = ''; } catch (e) { S.boite = null; mailErr = e.message; }
  if (vue === 'messagerie' || vue === 'jour') rendre(); else dessinerMenu();
}
const adresseChateau = () => (S.kv.public || {}).email || 'chateaudelabove@gmail.com';
V.messagerie = () => {
  const adr = `<section class="sec adr"><div><span class="ex">Adresse e-mail du château</span><form class="adr-r" data-act="adrok"><input class="in" name="a" type="email" value="${esc(adresseChateau())}" aria-label="Adresse e-mail du château" required><button class="btn" type="submit">Enregistrer</button></form></div><p class="ex">C'est l'adresse affichée sur le site (contact, mentions légales). Les demandes du site arrivent à l'adresse réglée dans config.js : si vous changez d'adresse, prévenez Claude pour la changer aussi là-bas.</p></section>`;
  if (!CLOUD) return adr + '<div class="sec vide">Mode démonstration : la messagerie affiche la boîte du château une fois l\'appli en ligne et le script Google installé.</div>';
  if (!scriptValide(urlScript())) return adr + `<section class="sec"><h3>Relier la boîte du château</h3><p>La messagerie passe par le script Google du compte ${esc(adresseChateau())}. Une fois installé (guide : <a href="/tools/supabase/INSTALLATION-APPLI.md" target="_blank" rel="noopener">étape 4</a>), collez ici son adresse, qui se termine par <code>/exec</code>.</p><form class="adr-r" data-act="mailurl"><input class="in" name="u" placeholder="https://script.google.com/macros/s/…/exec" required><button class="btn" type="submit">Enregistrer</button></form></section>`;
  const L = S.boite, f = mailFil;
  return adr + `<div class="barre"><div class="filt">${[['boite', 'Boîte de réception'], ['envoyes', 'Envoyés']].map(([k, l]) => `<button type="button" data-act="maildossier" data-k="${k}" aria-pressed="${mailDossier === k}">${l}</button>`).join('')}</div><button class="btn o" type="button" data-act="mailmaj">Actualiser</button></div>
  ${mailErr ? `<p class="err">${esc(mailErr)}</p>` : ''}
  <div class="cols r"><div>${L == null ? '<div class="sec vide">Chargement…</div>' : L.length ? `<table class="tbl"><tbody>${L.map((x) => `<tr data-act="mailfil" data-id="${esc(x.id)}" data-ouvre="1" aria-selected="${f && f.id === x.id}"><td><div style="display:flex;justify-content:space-between;gap:10px"><span style="font-weight:${x.nonLu ? 600 : 400}">${esc(x.de.replace(/<.*>/, '').replace(/"/g, '').trim() || x.de)}</span><span class="ex" style="white-space:nowrap">${new Date(x.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span></div><div style="font-weight:${x.nonLu ? 500 : 400}">${esc(x.sujet)}${x.n > 1 ? ' <span class="ex">(' + x.n + ')</span>' : ''}</div><span class="ex">${esc(x.extrait)}</span></td></tr>`).join('')}</tbody></table>` : '<div class="sec vide">Aucun e-mail.</div>'}</div>
  <div>${f ? `<section class="sec"><h3 style="font-size:26px;margin-bottom:12px">${esc(f.sujet || '')}</h3>${f.charge ? '<p class="ex">Chargement…</p>' : (f.messages || []).map((m) => `<div class="fil"><div class="de">${esc(m.de)} · ${new Date(m.date).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div><pre>${esc(m.texte)}</pre>${(m.pj || []).map((p) => `<span class="pj">Pièce jointe : ${esc(p)}</span>`).join('')}</div>`).join('')}
   ${mailRep ? `<form data-act="mailenvoi" style="margin-top:14px"><label class="f">Votre réponse<textarea name="t" rows="7" required>Bonjour,\n\n\n\nBien cordialement,\nChâteau de la Bôve</textarea></label><div class="btns" style="margin-top:10px"><button class="btn" type="submit">Envoyer depuis ${esc(adresseChateau())}</button><button class="btn o" type="button" data-act="mailrep">Annuler</button></div></form>`
   : `<div class="btns" style="margin-top:14px"><button class="btn" type="button" data-act="mailrep">Répondre</button><button class="btn o" type="button" data-act="mailclaude">Copier et demander à Claude</button><a class="btn o" href="https://mail.google.com/mail/u/?authuser=${encodeURIComponent(adresseChateau())}#all/${esc(f.id)}" target="_blank" rel="noopener">Ouvrir dans Gmail</a></div>`}</section>` : '<div class="sec vide">Choisissez un e-mail.</div>'}</div></div>`;
};
APRES.messagerie = () => { if (CLOUD && scriptValide(urlScript()) && S.boite == null && !mailErr) chargerBoite(); };
ACT.adrok = async (f) => { const a = f.a.value.trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a)) return toast('Adresse e-mail non valable.'); await DB.kvSet('public', { ...(S.kv.public || {}), email: a }, false); toast('Adresse enregistrée : le site l\'affiche maintenant.'); rendre(); };
ACT.mailurl = async (f) => { const u = f.u.value.trim(); if (!scriptValide(u)) return toast("Ce n'est pas une adresse de script Google (elle doit se terminer par /exec)."); await majAppli({ mailUrl: u }); S.boite = null; mailErr = ''; rendre(); };
ACT.maildossier = (b) => { mailDossier = b.dataset.k; S.boite = null; mailFil = null; rendre(); chargerBoite(); };
ACT.mailmaj = () => { S.boite = null; rendre(); chargerBoite(); };
ACT.mailfil = async (b) => {
  const x = (S.boite || []).find((y) => y.id === b.dataset.id); mailFil = { id: b.dataset.id, sujet: x ? x.sujet : '', charge: 1 }; mailRep = false; rendre();
  if (matchMedia('(max-width:1000px)').matches) document.querySelector('.cols>div:last-child').scrollIntoView({ block: 'start' });
  try { const j = await mail('fil', { id: b.dataset.id }); mailFil = { id: b.dataset.id, ...j }; if (x) x.nonLu = false; } catch (e) { mailFil = null; mailErr = e.message; }
  rendre();
};
ACT.mailrep = () => { mailRep = !mailRep; rendre(); };
ACT.mailenvoi = async (f) => {
  const t = f.t.value.trim(), m = (mailFil.messages || []).slice(-1)[0];
  if (!t || !confirm('Envoyer cette réponse à ' + (m ? m.de : 'ce correspondant') + ' depuis ' + adresseChateau() + ' ?')) return;
  await mail('repondre', { id: mailFil.id, texte: t }); mailRep = false; toast('Réponse envoyée.'); ACT.mailfil({ dataset: { id: mailFil.id } });
};
ACT.mailclaude = () => { const f = mailFil; copierPourClaude('E-mail reçu au château de la Bôve : « ' + (f.sujet || '') + ' »\n\n' + (f.messages || []).map((m) => 'De : ' + m.de + '\n' + m.texte.slice(0, 3000)).join('\n\n---\n\n') + '\n\nAide-moi à répondre.'); };
