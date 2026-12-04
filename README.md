# Escale — appli web

Appli mobile web (installable) branchée sur Firebase, projet `escale-app-2026`.

- En ligne : https://escale-app-2026.web.app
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
