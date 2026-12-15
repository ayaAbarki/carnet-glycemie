# Installation et mise en ligne

Application web installable (PWA), en français et en arabe. Elle fonctionne sur téléphone et sur ordinateur, même hors connexion.
Les données sont synchronisées entre les appareils avec Firebase (offre gratuite Spark, sans carte bancaire).

## Structure
```
index.html            page unique
css/style.css         styles (écran + mise en page PDF A4 paysage)
js/app.js             interface : saisie, historique, HbA1c, PDF, réglages
js/i18n.js            traductions FR / AR et liste des causes proposées
js/store.js           données : Firebase (Auth + Firestore) ou mode local
firebase-config.js    ← À REMPLIR (étape 1)
firestore.rules       règles de sécurité à coller dans Firebase
js/chart.js           courbe HbA1c
js/pdf.js             génération du PDF (téléchargement direct)
lib/                  jsPDF + html2canvas (copiés localement → marchent hors ligne)
sw.js, manifest.webmanifest, icons/   fonctionnement hors ligne + mises à jour
```

## Tester tout de suite (mode local, sans Firebase)
Tant que `firebase-config.js` est vide, l'app stocke les données dans le navigateur.
```bash
cd carnet-glycemie
python -m http.server 8000      # puis ouvrir http://localhost:8000
```
(Les modules JS ne marchent pas si on ouvre `index.html` en double-cliquant dessus : il faut un serveur.)

## 1. Créer le projet Firebase (≈ 10 min)
1. Allez sur https://console.firebase.google.com, cliquez sur **Créer un projet** (désactivez Google Analytics, ce n'est pas nécessaire).
2. **Build → Authentication → Commencer → Adresse e-mail/Mot de passe → Activer.**
3. **Build → Firestore Database → Créer une base de données**, en mode production. Pour la région, choisissez `eur3 (europe-west)`.
4. Dans Firestore, ouvrez l'onglet **Règles**, collez le contenu de `firestore.rules` (à la racine du projet), puis **Publier**.
5. Allez dans **Paramètres du projet (⚙) → Vos applications → icône Web `</>`**, donnez un nom à l'app et enregistrez. Ne cochez pas Hosting ici.
6. Copiez l'objet `firebaseConfig` affiché dans `firebase-config.js`.

## 2. Mettre en ligne (HTTPS obligatoire pour installer l'app sur le téléphone)
**Option A : GitHub Pages**
1. Créez un dépôt GitHub et poussez le contenu du dossier `carnet-glycemie/` à la racine du dépôt.
2. Allez dans **Settings → Pages → Deploy from a branch → `main` / root**.
3. L'URL sera `https://VOTRE-PSEUDO.github.io/NOM-DU-DEPOT/`.
4. Dans Firebase, allez dans **Authentication → Settings → Domaines autorisés → Ajouter** et ajoutez `VOTRE-PSEUDO.github.io`.

**Option B : Firebase Hosting**
```bash
npm install -g firebase-tools
firebase login
firebase init hosting     # dossier public : .   | app monopage : No
firebase deploy
```
L'URL sera `https://VOTRE-PROJET.web.app` (ce domaine est déjà autorisé).

## 3. Utilisation
- Créez **un seul compte** (e-mail + mot de passe) avec le bouton « Créer le compte », puis connectez-vous avec ce même compte sur le téléphone de maman et sur votre ordinateur.
- **Installer sur Android (Chrome)** : ouvrez l'URL, menu ⋮, puis **Installer l'application** (ou « Ajouter à l'écran d'accueil »).
- **Installer sur iPhone (Safari)** : ouvrez l'URL, appuyez sur Partager, puis **Sur l'écran d'accueil**.
- La saisie est **enregistrée automatiquement**. Sans réseau, elle est gardée sur le téléphone et envoyée dès que la connexion revient.
- **PDF** : choisissez la période (3 derniers mois par défaut), touchez « Générer le PDF », puis choisissez « Enregistrer au format PDF » comme imprimante.
- **Réglages** : prénom de l'enfant, seuils bas et haut (70 et 180 par défaut), langue, sauvegarde JSON.

## Mettre à jour l'application (après une modification du code)
1. Dans `sw.js`, augmentez `VERSION` (ex. `'2.0.0'` → `'2.0.1'`). **Indispensable** : sans ce changement, les téléphones gardent l'ancienne version en cache.
2. `git add .` → `git commit -m "..."` → `git push`.
3. Sur le téléphone, ouvrez l'app avec internet : un bandeau **« Nouvelle version disponible — Mettre à jour »** apparaît (parfois après quelques minutes, le temps que GitHub Pages publie). Touchez **Mettre à jour**. Pas besoin de réinstaller.
4. Vérification : **Réglages** → le numéro de version est affiché en bas.

## Coût
Usage d'une famille : environ 5 écritures par jour, quelques centaines de lectures. On reste très loin des quotas gratuits de Firestore (1 Gio stockés, des dizaines de milliers de lectures par jour). Aucune carte bancaire n'est demandée sur l'offre Spark.
