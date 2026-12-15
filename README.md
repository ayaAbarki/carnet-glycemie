<h1 align="center">Carnet de glycémie</h1>

<p align="center">
  Application mobile et web pour suivre au quotidien la glycémie d'un enfant diabétique<br>
  et préparer en un clic le rapport à présenter au médecin.
</p>

<p align="center">
  <img src="docs/captures/1-saisie.png" width="230" alt="Saisie du jour">
  &nbsp;
  <img src="docs/captures/4-hba1c.png" width="230" alt="Suivi de l'HbA1c">
  &nbsp;
  <img src="docs/captures/6-arabe.png" width="230" alt="Interface en arabe">
</p>

---

## Pourquoi cette application ?

Lors de chaque consultation trimestrielle, le médecin demande toutes les mesures de glycémie des 3 derniers mois ainsi que l'évolution de l'hémoglobine glyquée (HbA1c). Les noter sur papier est fastidieux, peu lisible et facile à perdre.

**Carnet de glycémie** remplace le carnet papier : on saisit les mesures sur le téléphone, les valeurs hors cible ressortent automatiquement en rouge, et le rapport PDF pour le médecin se télécharge en un clic.

## Fonctionnalités

| | |
|---|---|
|  **Saisie rapide** | 5 mesures par jour : à jeun, avant déjeuner, retour de l'école (16h), avant dîner, avant de dormir. Enregistrement automatique. |
|  **Alertes visuelles** | Toute valeur en dessous du seuil bas ou au-dessus du seuil haut (70 et 180 mg/dL par défaut, modifiables) s'affiche en rouge. |
|  **Corrections** | Pour une mesure hors cible : valeur après correction, unités d'insuline, cause du déséquilibre et, si c'est un repas, le plat concerné. |
|  **Historique** | Tableau jour par jour avec statistiques : moyenne, % dans la cible, nombre d'hypos et d'hypers. |
|  **Suivi de l'HbA1c** | Courbe d'évolution, comparaison avec le résultat précédent. |
|  **Rapport PDF** | Téléchargement direct d'un rapport A4 prêt à remettre au médecin. |
|  **Français / العربية** | Interface entièrement bilingue, avec mise en page de droite à gauche pour l'arabe. |
|  **Synchronisation** | Les mêmes données sur le téléphone et sur l'ordinateur. |
|  **Hors connexion** | Fonctionne sans internet ; les données se synchronisent au retour du réseau. |

## Visite guidée

### 1. Saisir les mesures du jour

<p>
  <img src="docs/captures/1-saisie.png" width="250" alt="Saisie du jour">
  &nbsp;&nbsp;
  <img src="docs/captures/2-correction.png" width="250" alt="Saisie d'une correction">
</p>

Chaque créneau correspond à une carte. On tape la valeur, puis l'enregistrement se fait tout seul. Les flèches permettent de passer d'un jour à l'autre.

Quand une valeur est hors cible, la carte devient rouge avec un badge **Haut** ou **Bas** et le lien **« + Saisir la correction »** apparaît. Le panneau de correction permet d'indiquer :
- la mesure après correction ;
- le nombre d'unités d'insuline de correction ;
- la cause (repas trop sucré, sport, maladie, oubli d'insuline, stress…) ;
- le **plat** concerné lorsque la cause est un repas.

Une fois validée, la correction est résumée sur une seule ligne pour garder la page légère.

### 2. Consulter l'historique

<p>
  <img src="docs/captures/3-historique.png" width="250" alt="Historique">
  &nbsp;&nbsp;
  <img src="docs/captures/7-historique-arabe.png" width="250" alt="Historique en arabe">
</p>

Le tableau présente une ligne par jour et une colonne par créneau. Les corrections, unités, causes et plats y figurent. Les statistiques de la période sont affichées en haut. Toucher une ligne ouvre le jour correspondant pour le modifier.

### 3. Suivre l'hémoglobine glyquée

<p>
  <img src="docs/captures/4-hba1c.png" width="250" alt="Suivi de l'HbA1c">
</p>

On ajoute chaque résultat d'analyse (date et pourcentage). L'application affiche le dernier résultat, le précédent et l'écart entre les deux, ainsi qu'une **courbe d'évolution** (toucher un point affiche sa valeur).

### 4. Télécharger le rapport pour le médecin

<p>
  <img src="docs/captures/5-pdf.png" width="250" alt="Écran du rapport PDF">
</p>

On choisit la période (les 3 derniers mois par défaut) et le PDF se télécharge directement. Il contient :
- la synthèse de l'HbA1c et sa courbe ;
- les statistiques de la période ;
- le tableau complet des mesures, avec les valeurs hors cible en rouge, les corrections et les causes ;
- la moyenne par créneau.

<p align="center">
  <img src="docs/captures/8-rapport.png" width="720" alt="Exemple de rapport PDF">
  <br><em>Première page d'un rapport (données fictives)</em>
</p>

### 5. Une interface en arabe

<p>
  <img src="docs/captures/6-arabe.png" width="250" alt="Saisie en arabe">
</p>

Le bouton **العربية / Français** bascule toute l'application, y compris les causes et le rapport PDF. Le choix de langue est propre à chaque appareil.

## Installation sur le téléphone

L'application s'installe directement depuis le navigateur, sans passer par le Play Store :

- **Android (Chrome)** : ouvrir le lien de l'application → menu **⋮** → **Installer l'application**.
- **iPhone (Safari)** : ouvrir le lien → bouton **Partager** → **Sur l'écran d'accueil**.

Les mises à jour arrivent automatiquement : un bandeau **« Nouvelle version disponible »** propose de mettre à jour en un geste.

## Technologies

- **HTML, CSS, JavaScript** sans framework. L'application est une **PWA** (Progressive Web App) : elle s'installe comme une application et fonctionne hors connexion grâce à un service worker.
- **Firebase Authentication** et **Cloud Firestore** pour le compte familial et la synchronisation.
- **Canvas 2D** pour la courbe de l'HbA1c.
- **jsPDF** et **html2canvas** pour générer le PDF directement dans le navigateur, avec un rendu correct de l'arabe.
- Hébergement sur **GitHub Pages**.

```
├── index.html             page unique de l'application
├── css/style.css          styles (mobile, arabe RTL, pages du rapport)
├── js/
│   ├── app.js             écrans : saisie, historique, HbA1c, PDF, réglages
│   ├── i18n.js            traductions français / arabe
│   ├── store.js           données (Firebase ou stockage local)
│   ├── chart.js           courbe de l'HbA1c
│   └── pdf.js             génération du rapport PDF
├── lib/                   jsPDF, html2canvas
├── sw.js                  service worker (hors ligne, mises à jour)
├── firebase-config.js     configuration du projet Firebase
└── firestore.rules        règles de sécurité de la base
```

Pour déployer votre propre copie, voir le guide [docs/INSTALLATION.md](docs/INSTALLATION.md).

---

<p align="center"><sub>Les captures d'écran utilisent des données fictives. Cette application aide à tenir le carnet de suivi ; elle ne remplace pas l'avis du médecin.</sub></p>
