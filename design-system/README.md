# Escale

Nouvelle ville, nouvelles têtes.

*Version 2 — décembre 2026 : passage au framboise, typo Plus Jakarta Sans, photos de profil.*

Escale aide les 20-35 ans qui arrivent dans une ville à rencontrer du monde, grâce à des parrains qui y vivent déjà. Lancement par vagues : Angers (ville test), Lyon, puis quelques arrondissements de Paris.

L'identité est **pop et énergique** : des aplats francs, des formes rondes comme des bulles de conversation, une typo de titre qui a du caractère. On doit avoir envie d'ouvrir l'appli comme on ouvre une invitation.

## Personnalité

- **Accueillante** : on parle à quelqu'un qui ne connaît encore personne. Jamais froide, jamais élitiste.
- **Énergique** : couleurs saturées, verbes d'action, rythme court.
- **Rassurante** : la menthe marque ce qui est vérifié et sûr (parrains, rencontres confirmées).

## Voix et ton

- On **tutoie**. Phrases courtes. Un verbe d'action en tête des boutons : « Trouver mon parrain », « Dire bonjour ».
- On parle de la ville par son nom : « Ce soir à Angers », pas « Près de chez vous ».
- Un emoji au maximum par message, jamais dans un titre ni un bouton.
- À éviter : le jargon d'appli de rencontre (« match », « swipe »), l'urgence artificielle (« Plus que 2 places ! »), le second degré qui peut exclure.

Exemples :
- Accueil : « Salut Léa ! Lyon t'attend. »
- Liste d'attente : « Escale arrive bientôt à Nantes. On te prévient en premier. »
- Parrain : « Tom vit à Angers depuis 6 ans. Il adore la poterie et les concerts au Chabada. »

## Couleurs

Une marque framboise, deux accents (soleil, menthe), une base rose très clair et prune.

| Token | Rôle |
| --- | --- |
| `framboise` | **La** couleur d'Escale : bouton principal, bulle envoyée, onglet actif. Texte dessus : `on-framboise` (blanc en clair, prune en sombre). |
| `framboise-vif` | Logo et petites touches décoratives. |
| `framboise-text` | Liens et texte d'accent sur fond clair. |
| `framboise-soft` | Pastille sélectionnée, carte de mise en avant, encadré d'aide. |
| `soleil` | La joie : badges « nouveau », célébrations. Texte dessus : `on-accent`. |
| `menthe`, `menthe-text` | Réservées aux parrains et à la confirmation. Jamais en décoration. |
| `surface`, `surface-raised`, `ink`, `ink-muted`, `line` | Portent l'interface. |
| `danger` | Erreurs et signalement uniquement. |
| `focus-ring` | Anneau de focus clavier. |

Le thème sombre garde les mêmes rôles : prune nuit en fond, rose pâle en texte, framboise éclairci.

## Typographie

Une seule famille, **Plus Jakarta Sans** (Google Fonts, 400 à 800), variable `--font` : moderne, ronde, très lisible sur mobile.

Sept styles : `display` (800), `h1` (800), `h2` (700), `body` 16px, `body-strong`, `small`, `label` (seul style en capitales).

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap">
```

## Formes

- Tout ce qui se touche est rond : boutons, pastilles de goûts, avatars en `radius-full`.
- Les cartes et bulles de message prennent `radius-lg` (24px), la forme signature. Les champs de saisie et petites vignettes, `radius-sm` (12px).
- Pas d'ombres portées : on sépare par la couleur de fond (`surface` / `surface-raised`) et, si besoin, un contour `line`.
- Pas de grands aplats : la couleur vive reste sur les boutons et les petites touches. Les mises en avant utilisent `framboise-soft`.
- Illustration de marque : une **conversation qui démarre** (bulles, avatars ronds, pastille de confirmation menthe), pour l'accueil et les écrans vides.

## Espacements

Échelle de 4px : `space-1` (4), `space-2` (8), `space-4` (16), `space-6` (24), `space-8` (32). Marge latérale mobile `space-4`, écart entre blocs `space-6`.

## Logo

Le symbole est une **bulle de conversation** dont le centre est un point de lieu : parler + se retrouver quelque part. Il se dessine en une seule couleur.

- Sur fond clair : symbole `framboise-vif`, mot « escale » en Plus Jakarta Sans 800, `ink`, en minuscules.
- Sur aplat framboise : symbole et mot en `on-framboise`.
- Icône d'appli : fond en dégradé diagonal du haut gauche au bas droit : #ff7aa2 → `framboise-vif` #e8457c à 55 % → #c8295f, symbole blanc à 63 %, descendu de 3 % pour compenser la queue de la bulle, et point central `soleil`. C'est la seule déclinaison à deux couleurs : elle doit sauter aux yeux sur un écran d'accueil.
- Zone de protection : le diamètre du point central, tout autour. Ne pas déformer, pas d'ombre. Le dégradé est réservé au fond de l'icône d'appli : le symbole reste toujours en aplat, et le logo ailleurs reste en aplat `framboise-vif`.

Fichiers prêts à l'emploi dans `assets/logos/` (`escale-symbole-framboise.svg`, `escale-icone-appli.svg`). Le logo reste un premier jet à faire valider ; voir le composant Logo pour les déclinaisons et le tracé.

## Iconographie

Icônes au trait, 24px, trait 2px, bouts et angles arrondis (style Lucide), en `ink` ou `ink-muted`. Remplies (et en `framboise-text`) seulement à l'état actif de la barre de navigation.

## Photo

Chaque membre peut ajouter une photo de profil (recadrée en carré, affichée en rond ou en grande carte sur la fiche parrain). Sans photo, on affiche l'initiale sur une pastille de couleur.


Photos réelles, lumière naturelle, groupes de 2 à 5 personnes dans des lieux reconnaissables de la ville (bords de Maine, pentes de la Croix-Rousse, canal Saint-Martin). Recadrage en `radius-lg`.

## Accessibilité

- Texte courant : 4.5:1 minimum dans les deux thèmes ; chaque couple de couleurs est vérifié et son ratio noté dans l'usage du token.
- Focus clavier : anneau `focus-ring` 2px, décalé de 2px.
- La couleur ne porte jamais seule un sens : une pastille sélectionnée a aussi une coche, un parrain vérifié a aussi le libellé.
- Cibles tactiles de 44px minimum.

## Utiliser ce système

- **Couleurs** : tokens sémantiques, thème clair par défaut et sombre (`data-theme="dark"`). Toujours passer par les variables (`var(--framboise)`), jamais par les valeurs.
- **Typo** : les classes `.display`, `.h1`, `.h2`, `.body`, `.body-strong`, `.small`, `.label` de `tokens.css`, ou les variables `--font-*` ci-dessus.
- **Composants** : Bouton, Pastille de goût et Logo sont livrés en HTML/CSS statique (pas de bundle JS en v1) : reprendre les classes `es-*` et les tokens de leurs aperçus.
