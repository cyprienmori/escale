# Escale — design system v1

Ce dossier est la référence visuelle et éditoriale d'Escale. Avant toute interface, texte ou visuel :

1. Lire `README.md` (brand book : voix et ton, couleurs, typo, formes, logo, accessibilité).
2. Utiliser `tokens.css` : variables CSS (`var(--framboise)`, `var(--space-4)`, `var(--font)`…) et classes de typo (`.display`, `.h1`, `.h2`, `.body`, `.body-strong`, `.small`, `.label`). Thème sombre : `data-theme="dark"` sur un parent. `tokens.json` est la source de ces valeurs : modifier le JSON, puis régénérer le CSS.
3. Pour un composant, lire `components/<Nom>/README.md` et reprendre le HTML/CSS de `components/<Nom>/preview.html` (classes `es-*`).
4. Logos : `assets/logos/`. Ne jamais redessiner le symbole à la main.

Règles à ne pas casser :
- Jamais une couleur en dur : toujours un token. Texte sur `framboise` = `on-framboise`.
- `menthe` uniquement pour les parrains et la confirmation.
- Pas d'ombres portées, pas de grands aplats. Pas de dégradé, sauf le fond de l'icône d'appli.
- Tutoiement, phrases courtes, verbe d'action en tête des boutons.
- Contraste texte 4.5:1 minimum, cibles tactiles 44px, focus visible `focus-ring`.
