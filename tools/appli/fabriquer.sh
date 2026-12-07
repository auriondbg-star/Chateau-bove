#!/bin/sh
# Assemble appli.js (à la racine du site) à partir des morceaux de ce dossier, dans l'ordre.
cd "$(dirname "$0")" && cat 1-base.js 2-donnees.js 3-cadre.js 4-jour-demandes.js 5-calendrier-taches.js 6-tournages.js 7-finances-messagerie.js 8-avis-equipe-demarrage.js > ../../appli.js && node --check ../../appli.js && echo "appli.js fabriqué ($(wc -l < ../../appli.js) lignes)."
