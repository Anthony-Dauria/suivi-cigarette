# Moins — suivi de consommation de cigarettes

Petite application web pour compter ses cigarettes au quotidien et **descendre
progressivement jusqu'à l'arrêt**. Un bouton, un objectif du jour qui baisse tout
seul chaque semaine, et de quoi voir les progrès.

## Ce que ça fait

- **+1 en un geste** : chaque cigarette fumée s'ajoute à la journée en cours,
  affichée sous forme de cigarettes dessinées (les pointillés = ce qu'il te
  reste avant l'objectif).
- **Objectif dégressif** : tu indiques ta conso de départ et la réduction
  souhaitée par semaine ; l'appli calcule l'objectif de chaque jour et te dit à
  quelle date tu atteins zéro.
- **Série en cours** 🔥 : les jours consécutifs terminés dans l'objectif.
- **Historique** : graphique des 14 derniers jours avec la ligne d'objectif,
  totaux depuis le début, trophées à débloquer.
- **Économies** : argent et cigarettes épargnés par rapport à ta conso de départ.
- **Annuler** la dernière cigarette en cas de faux clic.
- **Hors-ligne et privé** : tout est enregistré dans le navigateur de l'appareil
  (`localStorage`). Rien n'est envoyé sur un serveur, aucun compte, aucun tracker.
  Export / import JSON pour sauvegarder ou changer de téléphone.

## Lancer l'appli

Aucune dépendance, aucun build. Il suffit d'un serveur statique :

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Ouvrir `index.html` directement fonctionne aussi, sauf le mode hors-ligne
(le service worker exige `http://` ou `https://`).

## L'installer sur le téléphone

C'est une PWA : une fois installée, elle a son icône sur l'écran d'accueil,
s'ouvre en plein écran sans barre d'adresse et fonctionne sans connexion.

**Il faut d'abord une URL en HTTPS** — les navigateurs refusent d'installer une
page servie autrement (seul `localhost` fait exception).

### 1. Publier avec GitHub Pages (gratuit)

Dans le dépôt : **Settings → Pages → Source : GitHub Actions**. Le workflow
[`.github/workflows/pages.yml`](.github/workflows/pages.yml) publie alors l'appli
à chaque push, sur :

```
https://anthony-dauria.github.io/suivi-cigarette/
```

Variante sans workflow : **Source : Deploy from a branch**, branche par défaut,
dossier `/ (root)` — l'appli est à la racine, ça marche tel quel.

### 2. Installer depuis le téléphone

- **Android / Chrome** : ouvrir l'URL → menu ⋮ → *Installer l'application*
  (ou la bannière « Ajouter à l'écran d'accueil »).
- **iPhone / Safari** : ouvrir l'URL **dans Safari** (Chrome iOS ne sait pas le
  faire) → bouton Partager → *Sur l'écran d'accueil*.

Les données étant stockées dans le navigateur, l'historique saisi avant
l'installation n'est pas repris automatiquement dans l'appli installée sur
iPhone : passe par **Exporter** puis **Importer** si besoin.

Tout autre hébergement statique convient aussi (Netlify, Cloudflare Pages,
Vercel…) : il n'y a que des fichiers statiques.

## Réglages

| Réglage | Effet |
|---|---|
| Consommation de départ | Base de calcul de l'objectif **et** référence des cigarettes évitées |
| Réduction par semaine | Nombre de cigarettes retirées à l'objectif toutes les 7 jours |
| Début du plan | Date depuis laquelle la réduction est comptée |
| Prix du paquet / cig. par paquet | Sert au calcul des économies |

Exemple : 15 cig./jour au départ, −1 par semaine → objectif 15 la première
semaine, 14 la deuxième… et zéro au bout de 15 semaines.

## Structure

```
index.html                    écrans (Aujourd'hui / Historique / Réglages)
assets/styles.css             thème sombre, mobile-first
assets/app.js                 données, calcul du plan, rendu, graphique SVG
assets/icon.svg               icône source
assets/icon-*.png             icônes d'installation (192, 512, maskable, 180 iOS)
manifest.webmanifest          métadonnées PWA
sw.js                         cache hors-ligne
.github/workflows/pages.yml   publication sur GitHub Pages
```

## Note

Cette appli est un outil de suivi personnel, pas un dispositif médical. Pour un
accompagnement à l'arrêt du tabac en France : **Tabac info service, 39 89**.
