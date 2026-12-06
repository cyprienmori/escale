# Escale — appli web

Appli mobile web (installable) branchée sur Firebase, projet `escale-app-2026`.

- En ligne : https://escale-ville.fr (aussi : https://escale-app-2026.web.app)
- Code : `public/` (index.html, app.js, styles.css). Pas d'étape de build.
- Règles de sécurité : `firestore.rules`.
- Design system : `design-system/`. Prototype maquette : `prototype/index.html`.

## Données (Firestore)
- `users/{uid}` : prénom, ville, goûts, bio, coin préféré, rôle (`membre`/`parrain`), statut de candidature.
- `events/{id}` : sorties proposées par les parrains.
- `conversations/{a_b}` + `messages/` : discussions entre un nouveau et un parrain, rencontre proposée/acceptée.
- `reports/{id}` : signalements (lus par l'équipe seulement).
- `waitlist/{uid}` : liste d'attente des villes pas encore ouvertes.
- `admins/{uid}` : membres de l'équipe (ajout manuel dans la console).

## Devenir admin
Console Firebase > Firestore > collection `admins` > document dont l'ID est ton UID
(Authentication > Users), avec un champ quelconque. Profil > « Ouvrir l'espace équipe »
permet ensuite de valider les parrains et de traiter les signalements.

## Déployer
firebase deploy --only hosting,firestore

## Démo
`./build-demo.sh` régénère `public/demo/` (même interface, faux Firebase en mémoire avec des profils fictifs) à relancer après chaque changement de `public/app.js`. En ligne sur /demo/.

## Actus du coin (IA) — prêt, pas encore activé

Tous les 3 jours, la fonction `refreshNews` (`functions/src/`) demande à Claude (avec recherche web)
8 à 12 sorties réelles à venir dans chaque ville ouverte, avec date et lien source, et les écrit dans
`news/{ville}`. L'appli affiche alors « Cette semaine à … » sur l'accueil, avec un bouton
« Chercher un partenaire » qui pré-remplit une demande. Tant que rien n'est écrit, la section est cachée.

Pour l'activer, au lancement :

1. Passer le projet Firebase au forfait **Blaze** (obligatoire pour les fonctions planifiées).
2. Créer une clé sur console.anthropic.com, puis l'enregistrer comme secret (jamais dans le code) :
   `firebase functions:secrets:set ANTHROPIC_API_KEY`
3. `cd functions && npm install && cd .. && firebase deploy --only functions`

Coût : 3 villes × 1 recherche tous les 3 jours, soit environ 30 appels par mois.
Le modèle est réglé dans `functions/src/news.ts` (`claude-opus-5-5`) : on peut choisir un modèle
moins cher si le budget est serré. Essai local sans Firebase :
`ANTHROPIC_API_KEY=… npm --prefix functions run test:local -- angers`.
