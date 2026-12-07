# Mise en place de l'appli La Bôve

Adresse de l'appli : **https://chateau-bove.pages.dev/appli**

Tout se fait dans un navigateur. Aucune clé ni aucun mot de passe ne doit être envoyé à qui que ce soit : tout se colle directement dans Supabase ou dans le script Google.

L'appli marche dès l'étape 1. Les étapes 2 à 5 ajoutent les notifications, Airbnb et la messagerie : on peut les faire plus tard, dans n'importe quel ordre.

## Étape 1 : la base de données (obligatoire)
1. Ouvrir https://chateau-bove.pages.dev/tools/supabase/ajout-appli.sql, tout sélectionner et copier.
2. Dans Supabase (projet ytqmuoutvtpopzuymbhb) : SQL Editor › New query. Coller, puis Run. Le message doit être « Success ».
3. Ouvrir https://chateau-bove.pages.dev/appli et se connecter avec le même e-mail et le même mot de passe que l'espace propriétaire.

Cela ajoute : les tournages, les tâches, les prénoms de l'équipe, l'adresse e-mail du château et les notifications. Rien n'est supprimé.

## Étape 2 : les notifications
1. Ouvrir https://chateau-bove.pages.dev/tools/supabase/notifier.ts, tout sélectionner et copier.
2. Supabase › Edge Functions › Deploy a new function › Via Editor. Nom : `notifier` (exactement). Remplacer tout le texte par celui copié, puis Deploy.
3. Dans la fonction › Details (ou Settings) : désactiver « Enforce JWT verification » (Verify JWT), puis enregistrer.
4. Dans l'appli : Équipe et réglages › Notifications › « Activer sur cet appareil », puis « Envoyer un essai ».

Sur iPad et iPhone, il faut d'abord ajouter l'appli à l'écran d'accueil (Safari › Partager › « Sur l'écran d'accueil »), l'ouvrir depuis son icône, puis activer les notifications.

## Étape 3 : la synchronisation Airbnb
1. Ouvrir https://chateau-bove.pages.dev/tools/supabase/airbnb.ts, tout copier.
2. Supabase › Edge Functions › Deploy a new function › Via Editor. Nom : `airbnb`. Coller, Deploy, puis désactiver « Verify JWT » comme à l'étape 2.
3. Sur Airbnb, pour la maison puis pour l'appartement : Agenda › Disponibilités › « Synchroniser les agendas » › « Exporter l'agenda ». Copier le lien (il se termine par `.ics?s=…`).
4. Dans l'appli : Équipe et réglages › Airbnb. Coller les deux liens, puis Enregistrer. Les réservations Airbnb apparaissent dans le calendrier, et le site affiche « Réservé » sur ces nuits.
5. Dans l'autre sens : dans l'appli, copier le lien « Maison », puis sur Airbnb (annonce de la maison) › « Importer un agenda », le coller. Même chose pour l'appartement. Airbnb bloquera alors les nuits réservées par le site.

## Étape 4 : la messagerie (boîte du château dans l'appli)
Plus confortable sur un ordinateur. Avec le compte Google chateaudelabove@gmail.com :
1. Ouvrir https://chateau-bove.pages.dev/tools/gmail/Code.gs, tout copier.
2. Aller sur https://script.google.com. Si le script du château existe déjà (envoi des avis), l'ouvrir et remplacer tout son texte. Sinon : Nouveau projet, puis coller.
3. Ligne `var CLE_AVIS = '';` : coller entre les apostrophes la clé copiée dans l'appli (Équipe et réglages › Messagerie › « Copier la clé »). Si une clé y est déjà, la laisser. Enregistrer.
4. Déployer › Nouveau déploiement › type « Application Web ». Exécuter en tant que : moi. Qui a accès : tout le monde. Déployer, puis accepter les autorisations demandées par Google.
   Si un déploiement existait déjà : Déployer › Gérer les déploiements › crayon › Version : « Nouvelle version » › Déployer (l'adresse ne change pas).
5. Copier l'adresse de l'application Web (elle se termine par `/exec`) et la coller dans l'appli : Messagerie (ou Équipe et réglages › Messagerie).

La clé empêche quiconque d'autre de lire les e-mails : ne la donnez à personne.

## Étape 5 (facultatif) : tout automatique, même appli fermée
Une fois les étapes 2 et 3 faites : ouvrir https://chateau-bove.pages.dev/tools/supabase/ajout-automatique.sql, copier, puis Supabase › SQL Editor › New query › Run.
- Airbnb se synchronise toutes les heures.
- Chaque soir, les rappels du lendemain arrivent en notification (arrivées, repérages, tâches).

## Pour l'équipe (4 gérants)
1. Dans l'appli : Équipe et réglages › « Ajouter une personne » (e-mail et mot de passe). Donner le mot de passe de vive voix.
2. Chaque personne : ouvre https://chateau-bove.pages.dev/appli, se connecte, installe l'appli (voir Équipe et réglages › Installer l'appli), écrit son prénom, puis active les notifications.
3. Quand tout le monde a découvert l'appli : Équipe et réglages › « Retirer tous les exemples ».

## Sécurité
- Activer la validation en deux étapes sur les comptes GitHub, Cloudflare, Supabase et Gmail du château : ce sont eux qui donnent accès à tout.
- Quand quelqu'un arrête : Équipe et réglages › Retirer.
