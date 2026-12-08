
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
