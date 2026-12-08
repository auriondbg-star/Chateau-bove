/**
 * Château de la Bôve : script Google du compte chateaudelabove@gmail.com. Deux rôles :
 * 1. doPost : envoie un e-mail en français à chaque demande du site (si déployé en « Application Web »,
 *    Exécuter en tant que : moi ; Accès : tout le monde ; l'adresse /exec va dans config.js, ligne notifyUrl).
 * 3. messagerie : l'onglet « Messagerie » de l'appli La Bôve lit la boîte de réception et envoie les réponses
 *    (seulement avec la clé CLE_AVIS, que seule l'équipe connectée à l'appli connaît).
 * 2. envoyerDemandesAvis : chaque matin, envoie aux clients dont le séjour, le séminaire ou le mariage
 *    confirmé s'est terminé la veille un e-mail avec leur lien personnel pour laisser un avis.
 *    Installation : coller la clé de l'onglet « Avis » de l'espace propriétaire dans CLE_AVIS ci-dessous,
 *    enregistrer, puis lancer une fois la fonction « installerEnvoiQuotidien » (et accepter les autorisations).
 */
var SITE = 'https://chateau-bove.pages.dev';
var SUPABASE_URL = 'https://ytqmuoutvtpopzuymbhb.supabase.co';
var SUPABASE_CLE_PUBLIQUE = 'sb_publishable_TlXrjpLgcVZ3XHaCQxWb2Q_JxNliAs6'; // clé publique du site (config.js)
var CLE_AVIS = ''; // à coller depuis l'espace propriétaire › Avis › « Envoi automatique des e-mails »

var MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
var JOURS = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
var COUL = {
  demande:  {fond:'#2f5d50', texte:'#ffffff', nom:'Dates demandées'},
  conflit:  {fond:'#b3261e', texte:'#ffffff', nom:'Demandé mais déjà pris'},
  mariage:  {fond:'#e8c9c4', texte:'#3a2a27', nom:'Mariage déjà réservé'},
  seminaire:{fond:'#ead9a8', texte:'#3a2f12', nom:'Séminaire déjà réservé'},
  sejour:   {fond:'#cfd8e3', texte:'#1f2b38', nom:'Déjà réservé'}
};

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    if (d && d.action) return messagerie(d);
    if (!d || !d.sujet) return out('ignoré');
    MailApp.sendEmail({
      to: Session.getEffectiveUser().getEmail(),
      subject: String(d.sujet).slice(0, 200),
      htmlBody: corps(d),
      name: 'Site Château de la Bôve',
      replyTo: /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(d.email || '') ? d.email : undefined
    });
    return out('ok');
  } catch (err) {
    return out('erreur');
  }
}
function doGet() { return out('Le service d’envoi des demandes fonctionne.'); }
function out(t) { return ContentService.createTextOutput(t); }

function esc(s) {
  return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/\n/g,'<br>');
}
function okDate(k) { return /^\d{4}-\d{2}-\d{2}$/.test(k); }

function corps(d) {
  var h = '<div style="font-family:Georgia,serif;color:#2b2622;max-width:640px">';
  h += '<h2 style="font-weight:normal;margin:0 0 4px">' + esc(d.titre || 'Nouvelle demande') + '</h2>';
  h += '<p style="margin:0 0 18px;color:#776d63;font-family:Arial,sans-serif;font-size:13px">Reçue via le site du Château de la Bôve. Pour répondre au client, utilisez simplement « Répondre ».</p>';
  h += '<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;font-family:Arial,sans-serif;font-size:14px">';
  (d.champs || []).forEach(function (c) {
    if (!c || c[1] === '' || c[1] == null) return;
    h += '<tr><td style="padding:8px 12px 8px 0;border-bottom:1px solid #e6dfd6;color:#776d63;vertical-align:top;white-space:nowrap">' + esc(c[0]) +
         '</td><td style="padding:8px 0;border-bottom:1px solid #e6dfd6">' +
         (/^https:\/\/[^\s"<>]+$/.test(c[1]) ? '<a href="' + esc(c[1]) + '" style="color:#2f5d50">Ouvrir dans l’espace propriétaire</a>' : esc(c[1])) + '</td></tr>';
  });
  h += '</table>';
  h += calendriers(d);
  h += '</div>';
  return h;
}

function calendriers(d) {
  var dem = (d.demandees || []).filter(okDate), occ = {};
  (d.occupes || []).forEach(function (o) { if (o && okDate(o[0])) occ[o[0]] = o[1]; });
  var mois = {};
  dem.forEach(function (k) { mois[k.slice(0, 7)] = 1; });
  var liste = Object.keys(mois).sort().slice(0, 3);
  if (!liste.length) return '';
  var demSet = {}; dem.forEach(function (k) { demSet[k] = 1; });
  var vus = {}, h = '<h3 style="font-weight:normal;margin:26px 0 8px">Calendrier</h3>';
  liste.forEach(function (m) { h += unMois(m, demSet, occ, vus); });
  h += '<table cellpadding="0" cellspacing="0" style="font-family:Arial,sans-serif;font-size:12px;margin-top:6px">';
  Object.keys(COUL).forEach(function (c) {
    if (!vus[c]) return;
    h += '<tr><td style="padding:3px 8px 3px 0"><span style="display:inline-block;width:14px;height:14px;background:' + COUL[c].fond +
         ';border-radius:3px;vertical-align:middle"></span></td><td style="padding:3px 0">' + COUL[c].nom + '</td></tr>';
  });
  h += '</table>';
  return h;
}

function unMois(m, demSet, occ, vus) {
  var an = +m.slice(0, 4), mo = +m.slice(5, 7) - 1;
  var premier = new Date(an, mo, 1), nb = new Date(an, mo + 1, 0).getDate();
  var decal = (premier.getDay() + 6) % 7; // lundi en premier
  var h = '<table cellpadding="0" cellspacing="3" style="border-collapse:separate;font-family:Arial,sans-serif;font-size:13px;text-align:center;margin:0 0 14px">';
  h += '<tr><td colspan="7" style="text-align:left;font-family:Georgia,serif;font-size:16px;padding:0 0 4px">' + MOIS[mo].charAt(0).toUpperCase() + MOIS[mo].slice(1) + ' ' + an + '</td></tr><tr>';
  ['L','M','M','J','V','S','D'].forEach(function (j) { h += '<td style="width:38px;color:#776d63;font-size:11px">' + j + '</td>'; });
  h += '</tr><tr>';
  for (var i = 0; i < decal; i++) h += '<td></td>';
  for (var j = 1; j <= nb; j++) {
    var k = m + '-' + (j < 10 ? '0' : '') + j, c = null;
    if (demSet[k]) c = occ[k] ? 'conflit' : 'demande';
    else if (occ[k]) c = COUL[occ[k]] ? occ[k] : 'sejour';
    var st = 'height:30px;border-radius:4px;';
    if (c) { vus[c] = 1; st += 'background:' + COUL[c].fond + ';color:' + COUL[c].texte + ';font-weight:bold;'; }
    else st += 'background:#f4f0ea;color:#2b2622;';
    h += '<td style="' + st + '">' + j + '</td>';
    if ((decal + j) % 7 === 0 && j < nb) h += '</tr><tr>';
  }
  h += '</tr></table>';
  return h;
}

/* ===================== Avis des clients ===================== */

/** À lancer une seule fois : programme l'envoi tous les matins vers 10 h (heure de Paris). */
function installerEnvoiQuotidien() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'envoyerDemandesAvis') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('envoyerDemandesAvis').timeBased().everyDays(1).atHour(10).inTimezone('Europe/Paris').create();
  envoyerDemandesAvis(); // premier passage tout de suite
}

/** Lancé chaque matin : prépare et envoie les e-mails d'avis du lendemain. */
function envoyerDemandesAvis() {
  if (!CLE_AVIS) throw new Error('Collez d’abord la clé CLE_AVIS (espace propriétaire › Avis).');
  var liste = rpc('avis_a_envoyer', {p_cle: CLE_AVIS}) || [];
  liste.forEach(function (a) {
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(a.email || '')) return;
    var t = textesAvis(a);
    MailApp.sendEmail({to: a.email, subject: t.sujet, htmlBody: mailAvis(t), name: 'Château de la Bôve'});
    rpc('avis_envoye', {p_cle: CLE_AVIS, p_id: a.id});
  });
}

function rpc(nom, corpsJson) {
  var r = UrlFetchApp.fetch(SUPABASE_URL + '/rest/v1/rpc/' + nom, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: {apikey: SUPABASE_CLE_PUBLIQUE, Authorization: 'Bearer ' + SUPABASE_CLE_PUBLIQUE},
    payload: JSON.stringify(corpsJson)
  });
  if (r.getResponseCode() >= 300) throw new Error(nom + ' : ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 300));
  var txt = r.getContentText();
  return txt ? JSON.parse(txt) : null;
}

function textesAvis(a) {
  var l = a.langue === 'en' || a.langue === 'es' ? a.langue : 'fr';
  var lien = SITE + '/?avis=' + encodeURIComponent(a.jeton) + (l !== 'fr' ? '&lang=' + l : '');
  var nom = (a.nom || '').trim();
  var quoi = {
    fr: {gite: 'votre séjour à la Maison de la Bôve', appart: 'votre séjour à l’appartement de la Bôve', mariage: 'votre mariage au Château de la Bôve', seminaire: 'votre séminaire au Château de la Bôve'},
    en: {gite: 'your stay at the Maison de la Bôve', appart: 'your stay at the Bôve apartment', mariage: 'your wedding at the Château de la Bôve', seminaire: 'your seminar at the Château de la Bôve'},
    es: {gite: 'su estancia en la Maison de la Bôve', appart: 'su estancia en el apartamento de la Bôve', mariage: 'su boda en el Château de la Bôve', seminaire: 'su seminario en el Château de la Bôve'}
  }[l][a.type] || {fr: 'votre venue au Château de la Bôve', en: 'your visit to the Château de la Bôve', es: 'su visita al Château de la Bôve'}[l];
  if (l === 'en') return {lien: lien, sujet: 'Thank you for ' + quoi, titre: 'Thank you' + (nom ? ', ' + nom : ''),
    p1: 'We hope you enjoyed ' + quoi + '.', p2: 'Would you have a minute to leave us a review? It will help others discover us.',
    bouton: 'Leave my review', perso: 'This link is personal to you and can only be used once.', pied: 'You receive this email only once, after your booking.'};
  if (l === 'es') return {lien: lien, sujet: 'Gracias por ' + quoi, titre: 'Gracias' + (nom ? ', ' + nom : ''),
    p1: 'Esperamos que haya disfrutado de ' + quoi + '.', p2: '¿Tendría un minuto para dejarnos su opinión? Ayudará a otras personas a descubrirnos.',
    bouton: 'Dejar mi opinión', perso: 'Este enlace es personal y solo puede usarse una vez.', pied: 'Recibe este correo una sola vez, después de su reserva.'};
  return {lien: lien, sujet: 'Merci pour ' + quoi, titre: 'Merci' + (nom ? ', ' + nom : ''),
    p1: 'Nous espérons que vous avez apprécié ' + quoi + '.', p2: 'Auriez-vous une minute pour nous laisser votre avis ? Il aidera d’autres personnes à nous découvrir.',
    bouton: 'Laisser mon avis', perso: 'Ce lien vous est personnel et ne sert qu’une fois.', pied: 'Vous recevez cet e-mail une seule fois, après votre réservation.'};
}

function mailAvis(t) {
  var b = '<a href="' + esc(t.lien) + '" style="';
  return '<div style="font-family:Georgia,serif;color:#2b2622;max-width:560px;margin:0 auto;padding:28px 8px">' +
    '<div style="font-family:Arial,sans-serif;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#7D622B">Château de la Bôve</div>' +
    '<h2 style="font-weight:normal;font-size:24px;margin:8px 0 16px">' + esc(t.titre) + '</h2>' +
    '<p style="font-size:16px;line-height:1.5;margin:0 0 12px">' + esc(t.p1) + '</p>' +
    '<p style="font-size:16px;line-height:1.5;margin:0 0 18px">' + esc(t.p2) + '</p>' +
    '<p style="margin:0 0 6px">' + b + 'font-size:30px;letter-spacing:6px;color:#9A7B3F;text-decoration:none">★★★★★</a></p>' +
    '<p style="margin:0 0 18px">' + b + 'display:inline-block;background:#2F4A35;color:#F7F2E4;font-family:Arial,sans-serif;font-size:12px;letter-spacing:2px;text-transform:uppercase;text-decoration:none;padding:14px 22px">' + esc(t.bouton) + '</a></p>' +
    '<p style="font-size:13px;color:#776d63;margin:0">' + esc(t.perso) + '</p>' +
    '<p style="font-family:Arial,sans-serif;font-size:12px;color:#8a8077;border-top:1px solid #e6dfd6;margin-top:26px;padding-top:12px">' +
    'Château de la Bôve · 02860 Bouconville-Vauclair · <a href="' + SITE + '" style="color:#8a8077">chateau-bove.pages.dev</a><br>' + esc(t.pied) + '</p></div>';
}

// ---------- 3. Messagerie de l'appli La Bôve ----------
// Appelée par l'appli avec {action, cle, …}. Sans la bonne clé, rien n'est lu ni envoyé.
// Actions : boite (dossier ou recherche), fil (lire), agir (archiver, corbeille, indésirable…), repondre, envoyer.
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
var DOSSIERS = { boite: 'in:inbox', suivis: 'is:starred', envoyes: 'in:sent', brouillons: 'in:drafts', indesirables: 'in:spam', corbeille: 'in:trash', tous: '-in:spam -in:trash' };
var ADRESSE = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
function resumeFil(f) {
  var m = f.getMessages(), der = m[m.length - 1];
  return { id: f.getId(), sujet: f.getFirstMessageSubject() || '(sans objet)', de: der.getFrom(), a: der.getTo(), date: f.getLastMessageDate().toISOString(),
           extrait: der.getPlainBody().replace(/\s+/g, ' ').slice(0, 160), nonLu: f.isUnread(), n: m.length, etoile: f.hasStarredMessages() };
}
function dossierDe(f) { return f.isInSpam() ? 'indesirables' : f.isInTrash() ? 'corbeille' : f.isInInbox() ? 'boite' : 'tous'; }
function messagerie(d) {
  if (!CLE_AVIS || d.cle !== CLE_AVIS) return json({ erreur: 'Clé invalide.' });
  try {
    if (d.action === 'boite') {
      var debut = Math.max(0, Math.min(1000, Number(d.debut) || 0)), q = String(d.q || '').slice(0, 200).trim();
      var requete = d.dossier === 'recherche' ? q : (DOSSIERS[d.dossier] || DOSSIERS.boite) + (q ? ' ' + q : '');
      var fils = GmailApp.search(requete || DOSSIERS.tous, debut, 26);
      var compteurs = debut ? null : { boite: GmailApp.getInboxUnreadCount(), indesirables: GmailApp.getSpamUnreadCount(), brouillons: GmailApp.getDrafts().length };
      return json({ adresse: Session.getEffectiveUser().getEmail(), fils: fils.slice(0, 25).map(resumeFil), plus: fils.length > 25, compteurs: compteurs });
    }
    if (d.action === 'fil') {
      var f = GmailApp.getThreadById(String(d.id));
      if (!f) return json({ erreur: 'Message introuvable.' });
      var msgs = f.getMessages().map(function (m) {
        return { de: m.getFrom(), a: m.getTo(), date: m.getDate().toISOString(), texte: m.getPlainBody().slice(0, 20000),
                 html: m.getBody().slice(0, 150000), brouillon: m.isDraft(),
                 pj: m.getAttachments().map(function (a) { return a.getName(); }) };
      });
      f.markRead();
      return json({ sujet: f.getFirstMessageSubject(), etoile: f.hasStarredMessages(), dossier: dossierDe(f), messages: msgs });
    }
    if (d.action === 'agir') {
      var g = GmailApp.getThreadById(String(d.id));
      if (!g) return json({ erreur: 'Message introuvable.' });
      var op = d.op;
      if (op === 'archiver') g.moveToArchive();
      else if (op === 'corbeille') g.moveToTrash();
      else if (op === 'indesirable') g.moveToSpam();
      else if (op === 'boite') g.moveToInbox();
      else if (op === 'nonlu') g.markUnread();
      else if (op === 'etoile') { var ms = g.getMessages(); ms[ms.length - 1].star(); }
      else if (op === 'sansetoile') g.getMessages().forEach(function (m) { if (m.isStarred()) m.unstar(); });
      else return json({ erreur: 'Action inconnue.' });
      return json({ ok: true });
    }
    if (d.action === 'repondre') {
      var r = GmailApp.getThreadById(String(d.id)), t = String(d.texte || '').trim();
      if (!r || !t) return json({ erreur: 'Réponse vide ou message introuvable.' });
      r.reply(t.slice(0, 20000), { name: 'Château de la Bôve' });
      return json({ ok: true });
    }
    if (d.action === 'envoyer') {
      var a = String(d.a || '').split(/[,;]/).map(function (x) { return x.trim(); }).filter(String);
      var sujet = String(d.sujet || '').trim().slice(0, 200), texte = String(d.texte || '').trim().slice(0, 20000);
      if (!a.length || a.length > 10 || !a.every(function (x) { return ADRESSE.test(x); })) return json({ erreur: 'Adresse du destinataire non valable.' });
      if (!sujet || !texte) return json({ erreur: 'Objet ou message vide.' });
      GmailApp.sendEmail(a.join(','), sujet, texte, { name: 'Château de la Bôve' });
      return json({ ok: true });
    }
    return json({ erreur: 'Action inconnue.' });
  } catch (err) {
    return json({ erreur: String(err && err.message || err) });
  }
}
