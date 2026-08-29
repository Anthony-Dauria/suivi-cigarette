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

C'est une PWA : ouvre l'URL dans le navigateur du téléphone, puis
« Ajouter à l'écran d'accueil ». Elle s'ouvre alors en plein écran comme une
appli normale et fonctionne sans connexion.

Pour l'héberger gratuitement : n'importe quel hébergement statique
(GitHub Pages, Netlify, Cloudflare Pages…) — il n'y a que des fichiers statiques.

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
index.html              écrans (Aujourd'hui / Historique / Réglages)
assets/styles.css       thème sombre, mobile-first
assets/app.js           données, calcul du plan, rendu, graphique SVG
assets/icon.svg         icône de l'appli
manifest.webmanifest    métadonnées PWA
sw.js                   cache hors-ligne
```

## Note

Cette appli est un outil de suivi personnel, pas un dispositif médical. Pour un
accompagnement à l'arrêt du tabac en France : **Tabac info service, 39 89**.
