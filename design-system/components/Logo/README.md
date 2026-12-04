# Logo

Une bulle de conversation dont le centre est un point de lieu : parler, et se retrouver quelque part.

- Symbole monochrome (`currentColor`) : `framboise` sur fond clair, `on-framboise` sur aplat framboise, `on-framboise` sur l'icône d'appli.
- Icône d'appli : fond en dégradé diagonal du haut gauche au bas droit : #ff9a3c (orange soleil) → `framboise` #e8457c à 55 % → #f2402e, rayon 22/96, symbole à 63 % de la largeur, centré puis descendu de 3 % (la queue alourdit le bas, la bulle doit paraître centrée), point central rempli en `soleil`. Seule déclinaison bicolore.
- Mot « escale » en minuscules, Plus Jakarta Sans 800, approche -0.02em, à droite du symbole, aligné au centre.
- Zone de protection : le diamètre du point central, sur les quatre côtés.
- Interdits : dégradé ailleurs que sur le fond de l'icône d'appli, ombres, contour, rotation, autre couleur que celles listées.
- Fichiers : `assets/logos/` (`escale-symbole-framboise.svg`, `escale-icone-appli.svg`).

Tracé du symbole (viewBox 64×64, `fill-rule="evenodd"`) :

`M24 6h16a18 18 0 0 1 18 18v6a18 18 0 0 1-18 18H26L15.03 56.04Q11 59 12.01 54.1L14 44.5A18 18 0 0 1 6 30v-6A18 18 0 0 1 24 6Zm8 13a8 8 0 1 0 0 16a8 8 0 1 0 0-16Z`

La pointe de la queue est arrondie (rayon d'environ 4 unités), dans l'esprit « tout ce qui se touche est rond ». Ancien tracé à pointe vive, pour revenir en arrière :

`M24 6h16a18 18 0 0 1 18 18v6a18 18 0 0 1-18 18H26L11 59l3-14.5A18 18 0 0 1 6 30v-6A18 18 0 0 1 24 6Zm8 13a8 8 0 1 0 0 16a8 8 0 1 0 0-16Z`

Premier jet : à faire valider puis vectoriser proprement avant impression.
