# KohiLog ☕ (コーヒーログ)

> Carnet minimaliste flat-design & kawaii (PWA) pour photographier, noter, classer et cartographier vos **Specialty Coffees** et votre collection **Mes Cafés** (grains & recettes d'extraction).

---

## ✨ Fonctionnalités principales

### 1. ☕ Specialty Coffee : Auto-remplissage & Carte Interactive
- **Recherche intelligente par nom** : tapez le nom d'un café (ex. *Ten Belles*, *Café Kitsuné*, *Kawa*…) pour remplir automatiquement l'adresse, le lien Google Maps, la position GPS et les tags.
- **Carte Interactive (Leaflet)** : basculez entre la vue **🗂️ Cartes** et la vue **🗺️ Carte Interactive** pour visualiser tous les cafés visités et vos coups de cœur (`❤️`).
- **Photos flexibles** : appareil photo, galerie, aperçu carte Google Maps ou illustrations vectorielles minimalistes.

### 2. 🫘 Mes Cafés : Dégustation, Extraction & Classement
- **Galerie & Classement (🏆)** : podium avec médailles (🥇, 🥈, 🥉), détourage sticker de vos sachets de café.
- **Notes sensorielles complètes** : Note globale, Goût (`👅`), Arômes (`👃`), Acidité, Sucrosité, Corps & Finale en bouche.
- **Recette d'extraction** : méthode, dose (g), eau (g), **calcul du ratio en direct** (`1:16.7`), mouture, température et temps.

### 3. 📱 Application Mobile PWA (Android / Pixel 9)
- Installable directement sur l'écran d'accueil en mode **plein écran** (`standalone`).
- **Fonctionne hors-ligne** (Service Worker + stockage local IndexedDB).
- **Raccourcis Android** en appui long sur l'icône : *Nouveau Specialty Coffee*, *Ajouter un Café*, *Carte Interactive*.
- Export / Import JSON intégré (`💾`) pour sauvegarder ou transférer votre carnet.

---

## 🚀 Déployer gratuitement sur GitHub Pages (et installer sur Pixel 9)

1. Créez un nouveau dépôt public sur [GitHub](https://github.com/new) (ex. `kohilog`).
2. Poussez ce dossier sur votre dépôt :
   ```bash
   git remote add origin https://github.com/<votre-pseudo>/kohilog.git
   git push -u origin main
   ```
3. Sur GitHub : **Settings → Pages → Source : `Deploy from a branch` → `main` / `/ (root)` → Save**.
4. Attendez ~1 minute puis ouvrez `https://<votre-pseudo>.github.io/kohilog/` sur votre **Pixel 9** dans Chrome.
5. Touchez **`📲 Installer l'app`** (ou menu `⋮` → **Installer l'application**) !

---

## 💻 Lancer en local

```bash
python3 server.py 3000
```
Puis ouvrez **[http://127.0.0.1:3000](http://127.0.0.1:3000)**.
