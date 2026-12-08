# Règles pour modifier ce site

## Versions anglaise et espagnole : à mettre à jour à chaque modification
Le site existe en français, en anglais (https://chateau-bove.pages.dev/?lang=en) et en espagnol (https://chateau-bove.pages.dev/?lang=es).
Les traductions sont dans `en.js` (anglais) et `es.js` (espagnol) : chaque ligne associe un texte français exact à sa traduction.

À chaque modification d'un texte visible du site public (`index.html`, hors espace propriétaire `#admin`) :
1. Modifier le texte français dans `index.html`.
2. Dans `en.js` et `es.js`, remplacer l'ancienne clé française par la nouvelle et mettre à jour la traduction. Ajouter une ligne pour tout nouveau texte.
3. Les textes créés par le JavaScript passent par `tr('…')` (ou une condition `ES ? … : EN ? … : …`) et ont aussi leur ligne dans `en.js` et `es.js`.
4. Avant de publier, lancer `python3 tools/verifier-anglais.py`. Il doit afficher « Tout le site public a sa traduction anglaise. » et « … espagnole. »
5. Vérifier aussi la page avec `?lang=en` et `?lang=es`.

Les valeurs enregistrées dans les demandes (options des listes, formules) restent en français : dans les listes, la valeur reste française et seul le texte affiché est traduit.
L'espace propriétaire, les e-mails reçus, les mentions légales et la brochure restent en français.

## Paiement par carte des logements (Stripe)
- Code serveur : `tools/supabase/paiement.ts` (fonction Supabase « paiement »). Installation : `tools/supabase/INSTALLATION.md`.
- Activé seulement si `paiementCarte: true` dans `config.js`.
- Les prix, le séjour minimum et les conditions d'annulation (90 % remboursés à plus de 7 jours, 40 % à 7 jours ou moins) existent à trois endroits : `index.html`, `tools/supabase/paiement.ts` et `mentions-legales.html`. Toujours modifier les trois ensemble ; le propriétaire doit ensuite recopier la fonction dans Supabase.

## Animations
- Bloc CSS « animations » (après la règle prefers-reduced-motion) et dernier <script> de `index.html` : apparition au défilement (.rv / .rvi), compteurs des chiffres, barre de progression dorée, léger zoom du fond.
- 2e série : titres h2 mot à mot (.wsplit), partie verte (photo en fond qui glisse, halo doré, trait sous le titre, losanges dorés), onglets à fond glissant (.seg-ind), vague du calendrier au changement de mois, reflet doré des boutons.
- 3e série : grain léger sur les fonds clairs, dessin du château au trait doré qui se trace (.trace, dans Séminaires et en bas de page), traits dorés autour des petits titres centrés (.orn), passe-partout blanc et zoom lent sur les photos enveloppées dans .ph.
- 4e série : façade qui passe du dessin d'architecte doré (facade-trait.png, tiré de la photo) puis moitié dessin, moitié photo, en animation automatique quand la photo est à l'écran : frontière en fondu qui glisse lentement, reflet sur les traits dorés (.rev, .rev-s), frise de l'histoire dont la ligne dorée se remplit avec une tête lumineuse et dont les dates se « décodent » (.chrono li.on, .ch-head).
- Histoire : plus de carte (essais animés puis satellite refusés par le propriétaire).
- Histoire : livre fermé (couverture verte et or) qui s'ouvre au clic et se feuillette (boutons, clic sur la page, glissement du doigt, flèches). Construit par le script « histoire : le livre » à partir de la liste .chrono (cachée quand le livre est prêt). 8 chapitres (liste .chrono, textes tirés de l'Inventaire général Hauts-de-France). Seul propriétaire nommé après la Révolution : Henri Rillart de Verneuil (1893–1917), à la demande du propriétaire ; aucun autre. Images, dans l'ordre (tableau IM du script) : histoire-laon.jpg (gravure de Merian), histoire-origines.jpg (carte de Cassini), histoire-mesdames.jpg, histoire-1814.jpg (Théodore Jung), histoire-1900.jpg (carte postale, Elakle, CC BY-SA 4.0 : garder la mention dans la légende), histoire-1917.jpg, facade.jpg, aerien-domaine-v2.jpg. À côté du livre, un sommaire cliquable (.lv-toc) qui ouvre le bon chapitre. Images anciennes du domaine public (Wikimedia Commons).
- Le domaine : motif « patte d'oie » en fond (SVG .dom-pt : allées en rayons depuis un rond-point et cercles), tracé au compas en doré léger, qui se dessine à l'arrivée (classe .lit en observant la section).
- Sans bibliothèque externe. Désactivées si l'appareil demande moins d'animations. Un nouvel élément s'anime s'il correspond aux sélecteurs TXT / IMG du script.

## Menu
- Au-dessus de 1300 px : liens dans la barre (#menu). En dessous : bouton ☰ (3 traits qui deviennent une croix) qui ouvre le panneau blanc, vert et or #drw (« option 2B ») : titre, liens avec petite phrase, partie en cours marquée d'un losange doré, motif patte d'oie, bouton « Demander une date », e-mail, langues. Fermeture : croix, fond sombre, Échap ou un lien.

## Photos et performances
- Chaque photo `x.jpg` a une version légère `m/x.jpg` (1000 px maximum) : vignettes de la galerie et des logements, `srcset` des images, fonds pâles (`m/fond-*.jpg`). La visionneuse et les grands écrans gardent l'original. Pour une nouvelle photo : créer aussi sa version `m/`.
- Images sous le premier écran en `loading="lazy"` ; images du livre chargées à l'approche de la partie Histoire.
- Petits textes dorés : `var(--gilt-ink)` (lisible sur la pierre) ; `--gilt` reste pour les traits et décors.

## Logements
- Le grand logement est **La Maison de la Bôve** (14 voyageurs, 7 chambres, 3 salles de bain ; annonce Airbnb 1634763567542704563). Elle remplace l'ancien « Gîte de la Bôve » (11 pers.) sur le site, à la demande du propriétaire. La clé interne reste `gite` (données, calendriers, Supabase, paiement) : ne pas la renommer.
- Photos `maison-1` à `maison-10` (reprises de l'annonce Airbnb) en plus des anciennes `gite-*` (même maison).

## Avis des clients
- Table `avis` + fonctions `avis_*` / `cle_script` (fin de `supabase-schema.sql`, aussi seules dans `tools/supabase/ajout-avis.sql`, à coller une fois dans Supabase).
- Chaque matin (10 h, Paris), le script Google `tools/gmail/Code.gs` (`envoyerDemandesAvis`, installé par `installerEnvoiQuotidien`) appelle `avis_a_envoyer` avec la clé `CLE_AVIS` : il crée les avis des demandes **confirmées** terminées la veille (jusqu'à 10 jours), envoie l'e-mail FR/EN/ES avec le lien `?avis=<jeton>`, puis `avis_envoye`. Le dernier jour est enregistré dans `fin` à la confirmation (sinon déduit).
- Le client dépose son avis dans la fenêtre `#avd` (une seule fois, `avis_deposer`). Rien n'est publié sans clic du propriétaire (espace propriétaire › Avis) et sans accord du client.
- Partie publique `#avc` « Ils ont séjourné au domaine » : **cachée tant qu'aucun avis n'est publié** (demande du propriétaire). Ne pas la confondre avec `#avis`, le bloc des avis Airbnb des logements.
- Démonstration : `?avis=demo`.

## Nombre de vues du site
- Onglet « Vues » de l'espace propriétaire (#vis-sec, renderVisites) : aujourd'hui, 7 j, 30 j, total, graphique 30 jours, provenance et langue.
- Table `visites` (jour, langue, source, n) + fonction `visite_compter` (fin de `supabase-schema.sql`, aussi seule dans `tools/supabase/ajout-visites.sql`, à coller une fois dans Supabase).
- Chaque ouverture du site compte une vue, sans cookie ni IP. Pas compté : #admin, lien d'avis, navigateurs automatisés, appareils où le propriétaire s'est connecté (localStorage `bove-pas-compter`). Démonstration : chiffres d'exemple.

## Appli La Bôve (/appli) : gestion du domaine pour l'équipe
- Adresse : https://chateau-bove.pages.dev/appli (appli.html). Installable sur iPad, téléphone et ordinateur (appli.webmanifest, sw.js, icônes dans appli-img/). Pas indexée (noindex). En français seulement (pas de traduction à faire).
- Code : appli.css et appli.js. **appli.js est fabriqué** par `tools/appli/fabriquer.sh` à partir des morceaux `tools/appli/1-base.js` … `8-avis-equipe-demarrage.js` : modifier les morceaux, puis relancer le script.
- Onglets : Aujourd'hui, Demandes, Calendrier (tout sur un seul calendrier, blocages dont « Tournage » à la main, mode « Débloquer »), Tâches (liste ou par personne), Tournages (fiche, dates, check-list, pièces, devis), Finances (chiffre d'affaires, dépenses, bénéfice, graphique recettes/dépenses, factures ponctuelles ou permanentes dans etat.depenses {lib, cat, montant, date, rec: non|mois|trimestre|an, fin, paye, fichier}, pièces jointes dans le rangement privé « factures » : `tools/supabase/ajout-factures.sql`, copie pour le comptable), Messagerie, Avis, Vues du site, Équipe et réglages.
- Mêmes données et mêmes règles que l'espace propriétaire (#admin, toujours disponible) : demandes, etat (bloques, gite-bloques, appart-bloques, occupation publique), avis, visites. L'occupation publique est recalculée de la même façon (pushOcc).
- Un tournage confirmé (ou terminé) ajoute ses jours de montage, tournage et démontage dans etat.bloques ({kind:'tournage', tid, label}) : ils bloquent mariages et séminaires et s'affichent « Réservé » sur le site. Le repérage ne bloque rien.
- Réservations Airbnb : etat.airbnb ({gite:[{a,b,uid}], appart:[…]}), écrit par la fonction « airbnb » ; prises en compte par l'appli et l'espace propriétaire (gMap) et par l'occupation publique (type 'airbnb').
- Montants : `montant` et `encaisse` [{id, le, montant, note}] dans chaque demande et chaque tournage ; recettes ajoutées à la main dans etat.recettes ; réglages de l'appli dans etat.appli (tarifs, airbnb, menage, mailUrl, exemples) ; adresse du château dans etat.public.email (lue par le site, qui remplace l'adresse affichée).
- Tâches « Ménage et linge » créées toutes seules après chaque départ confirmé (site ou Airbnb), id `menage-…` ; supprimées = masquées (pour ne pas revenir).
- Exemples (une production, trois tâches, une recette, marqués `ex: 1`) créés au premier lancement, retirés par « Retirer tous les exemples » (Équipe et réglages).
- Claude : bouton « Demander à Claude » = fenêtre claude.ai à droite (compte Claude de chacun, lien réglable par appareil). « Copier la fiche du château pour Claude » et « Copier et demander à Claude » copient le contexte. Pas de clé API.
- Supabase : `tools/supabase/ajout-appli.sql` (tables tournages, taches, abonnements, notifs_envoyees, colonne equipe.nom, fonctions cle_equipe et cle_ical), `ajout-automatique.sql` (facultatif : synchro Airbnb toutes les heures, rappels du soir). Fonctions `tools/supabase/notifier.ts` (notifications Web Push, clés créées toutes seules) et `tools/supabase/airbnb.ts`. Guide : `tools/supabase/INSTALLATION-APPLI.md`.
- Le site appelle « notifier » à chaque nouvelle demande et à chaque avis déposé (notifAppli) : sans effet tant que la fonction n'est pas installée.
- Messagerie : script Google `tools/gmail/Code.gs` (fonction messagerie : boite avec dossier ou recherche Gmail, fil, agir (archiver, corbeille, indésirable, boîte, non lu, suivi), repondre, envoyer), protégé par la clé CLE_AVIS (= reglages.cle_script, lue par l'équipe avec cle_equipe). Page en 3 colonnes (dossiers, liste avec recherche, lecture ; e-mails mis en forme dans un cadre isolé sans script), dossiers en bandeau sous 1250 px, une colonne à la fois sous 860 px. En démonstration : boîte d'exemple (mailDemo). Après une modification de Code.gs, le recopier dans le projet Apps Script en gardant la ligne CLE_AVIS, puis publier une nouvelle version du déploiement. L'adresse e-mail du château se règle dans Équipe et réglages › Messagerie.

## Référencement Google
- `robots.txt` et `sitemap.xml` (pages FR/EN/ES et mentions légales) pour Google.
- `google6bb959c04d5654b2.html` : preuve de propriété pour Google Search Console (compte du château). **Ne jamais supprimer.**

## Tests
- `python3 tools/tester-site.py` (serveur local sur le port 8765) : galerie, livre, menu, formulaires, 3 langues, 3 tailles d'écran, sans rien envoyer. Doit finir par « 0 échec(s) ».
- `python3 tools/tests/tester-appli.py` (même serveur) : l'appli en mode démonstration, 3 tailles d'écran. Doit finir par « 0 échec(s) ».
- `node --experimental-strip-types tools/tests/tester-notifier.mjs` et `tester-airbnb.mjs` : les deux fonctions Supabase, sans réseau.

## Sécurité
- `_headers` : protections du navigateur (pas d'affichage du site dans un autre site, HTTPS obligatoire, etc.).
- Formulaires : piège à robots (champ invisible .hp « site_web » et envoi en moins de 3 secondes) vérifié dans saveReq : la demande n'est pas enregistrée, mais le robot voit « Merci ».
- Base Supabase : les visiteurs peuvent seulement envoyer une demande et lire l'occupation sans nom (vérifié le 19/11).
- Une demande envoyée par un visiteur ne peut pas contenir de partie « paiement » (règle `demandes_envoyer` de `supabase-schema.sql`) : seule la fonction « paiement » l’écrit.

## Autres règles (voir la passation du projet)
- Répondre au propriétaire en français, phrases simples, sans estimation de temps.
- Le nom du propriétaire n'apparaît jamais sur le site (ce fichier est lui aussi public : n'y mettre aucun nom).
- Aucun siècle mentionné ; « duchesse de Narbonne » sans « -Lara ».
- Chaque envoi sur `main` est publié automatiquement par Cloudflare Pages.

## Brochure (dépliant PDF)
- `brochure-chateau-de-la-bove.pdf` est fabriquée depuis `tools/brochure/depliant.html` (A4 paysage, 2 pages de 3 volets, polices Inter et TeX Gyre Pagella), imprimée en PDF avec Chromium (Playwright, `page.pdf`, fond imprimé).
- Pas d'orangerie (elle n'existe pas encore) ni de cérémonie religieuse : demande du propriétaire (01/12/2026).
