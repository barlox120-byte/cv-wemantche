# Thème de blocs WordPress — Wemantche Portfolio FSE

Thème de blocs natif WordPress (Full Site Editing) prêt à l’emploi, sans aucun plugin payant.

## Ce qui est inclus

- **`theme.json` (v3)** : palette de couleurs, typographies fluides, espacements, désactivation des contrôles superflus pour garder l’interface simple et rapide.
- **6 motifs (patterns) verrouillés** dans la catégorie **Portfolio & CV (Verrouillés)** :
  1. `patterns/header-hero.php` — En-tête portfolio (titre, accroche, CTA, portrait)
  2. `patterns/about.php` — À propos (photo, biographie, citation)
  3. `patterns/skills.php` — Compétences (liste structurée)
  4. `patterns/experiences.php` — Expériences (frise chronologique)
  5. `patterns/projects.php` — Projets (grille de cartes avec image et lien)
  6. `patterns/contact.php` — Contact (coordonnées et bouton)
- **Verrouillage strict (`templateLock: "contentOnly"`)** :
  - Chaque motif bloque le déplacement, la suppression et la modification de structure (`lock: { move: true, remove: true }`).
  - Dans `functions.php`, les utilisateurs non-administrateurs ne peuvent ni déverrouiller les blocs ni ouvrir l’éditeur de code HTML.
- **Édition complète du site (FSE)** : `templates/front-page.html`, `templates/index.html`, `parts/header.html`, `parts/footer.html`.

## Installation rapide dans WordPress (sans plugin payant)

1. Compressez le dossier `wemantche-portfolio/` en `wemantche-portfolio.zip`.
2. Dans l’administration WordPress : **Apparence → Thèmes → Ajouter → Téléverser un thème**.
3. Importez `wemantche-portfolio.zip` puis cliquez sur **Activer**.
4. Ouvrez **Apparence → Éditeur** : le modèle *Portfolio / CV complet* s’affiche avec les 6 motifs prêts à éditer.
5. Vous pouvez aussi copier-coller directement le **HTML Gutenberg** généré depuis l’onglet **Blocs** de votre tableau de bord Wemantche.
