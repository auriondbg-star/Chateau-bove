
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
