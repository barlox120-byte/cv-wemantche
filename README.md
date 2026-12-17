# Wemantche CV Go (`cv.wemantche.com`)

Application web de création de CV professionnels au format A4 (210 × 297 mm), dotée de **12 modèles fidèles gratuits**, de **13 rubriques modulables**, d'un espace de suivi des candidatures et d'un export PDF fidèle.

## Fonctionnalités principales

- **12 modèles de CV A4 gratuits** avec personnalisation de la couleur d'accent et changement de modèle sans perte de données
- **13 rubriques modulables** : profil, expériences, formations, compétences, langues, certifications, projets, stages, bénévolat, publications, réalisations, centres d'intérêt et références
- **Aperçu A4 en direct** et export PDF vectoriel via feuille d'impression dédiée
- **Tableau de bord complet** : gestion de CV multiples, suivi des candidatures, simulateur et stockage local navigateur

## Développement local

```bash
npm install
npm run dev
```

Vérification TypeScript et compilation statique pour la production (`./dist/`) :

```bash
npm run lint
npm run build
```

## Déploiement continu (GitHub Actions → LWS)

Chaque push sur la branche `main` déclenche automatiquement `.github/workflows/deploy.yml` :

1. Installation des dépendances via `bun install --frozen-lockfile`
2. Contrôle TypeScript (`npm run lint`) et compilation Vite (`npm run build`)
3. Envoi sécurisé de `./dist/` vers LWS via FTP explicite sur TLS (`lftp`)

### Secrets GitHub requis (`Settings > Secrets and variables > Actions`)

- `LWS_HOST` : hôte FTP LWS
- `LWS_USERNAME` : identifiant FTP LWS
- `LWS_PASSWORD` : mot de passe FTP LWS
- `LWS_PORT` : port FTP (`21`)
- `LWS_REMOTE_PATH` : répertoire distant de publication sur LWS (ex. `/` ou `/htdocs`)
