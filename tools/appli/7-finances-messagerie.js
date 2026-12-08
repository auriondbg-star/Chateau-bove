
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
