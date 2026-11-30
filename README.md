# Reboxed · publications Instagram automatiques

Une GitHub Action publie sur @rebox.ed les posts de `calendar.json` à leur heure (18 h 30, heure de Paris),
via l'API officielle Instagram (Graph API, content publishing). Les images et vidéos sont servies par GitHub Pages
(`https://reboxed.github.io/social/media/...`), car l'API va chercher chaque fichier sur une URL publique.

```
legendes/2026-12.md     textes (source) ─┐
media/2026-12/          JPEG + MP4       ├─ scripts/build-calendar.mjs → calendar.json
                                         │
.github/workflows/instagram.yml  toutes les 30 min, 17 h–21 h → scripts/publish.mjs → published.json
```

## Mise en place (une fois)

### 1. Compte Instagram professionnel
Dans l'appli Instagram : Paramètres → Type de compte et outils → **Passer à un compte professionnel** (Créateur ou Entreprise).

### 2. App Meta + token
1. https://developers.facebook.com/apps → **Créer une app** → cas d'usage **« Gérer les messages et le contenu sur Instagram »**.
2. Dans l'app : **Instagram → Configuration de l'API avec connexion Instagram**.
3. **Ajouter un compte** → connecte @rebox.ed. (Si Meta demande un testeur : Rôles de l'app → ajouter @rebox.ed en
   *Instagram Tester*, puis accepter dans Instagram → Paramètres → Apps et sites web → Invitations de testeur.)
4. **Générer un token** : autorise `instagram_business_basic` et `instagram_business_content_publish`.
   Tu obtiens un **token longue durée (60 jours)** et l'**ID du compte** Instagram.
   L'app peut rester en mode Développement : elle ne publie que sur ton propre compte, pas besoin d'App Review.

### 3. GitHub
Dépôt `Reboxed/social` → Settings :
- **Pages** : Source *Deploy from a branch*, `main`, `/ (root)`.
- **Secrets and variables → Actions → Secrets** : `IG_ACCESS_TOKEN` (le token), `IG_USER_ID` (l'ID du compte).
- (facultatif) **Variables** : `IG_API_BASE` = `https://graph.facebook.com/v24.0` seulement si ton token vient de
  l'ancienne connexion par Page Facebook.

### 4. Vérifier
Actions → **Instagram** → *Run workflow* → mode **check** : le token doit afficher `@rebox.ed` et tous les fichiers
« en ligne ». Puis mode **dry-run** pour relire ce qui partira.

## Au quotidien

- **Reels** : dépose la vidéo dans `media/2026-12/` sous le nom attendu **avant la date**
  (`02-stems.mp4`, `04-automix.mp4`, `06-pads.mp4`, `08-paroles.mp4`, `12-retro.mp4`), en H.264/AAC, 9:16, 3 s à 15 min,
  moins de 300 Mo. Sans vidéo, l'Action échoue ce jour-là et GitHub t'envoie un e-mail : rien n'est publié à moitié.
- **Changer un texte** : modifie `legendes/2026-12.md`, puis `node scripts/build-calendar.mjs`, commit, push.
- **Changer une date ou une heure** : `scripts/build-calendar.mjs` (`plan` et `TIME`).
- **Publier un post tout de suite** : Actions → Instagram → mode **force**, id du post (ex. `07`).
- **Ne pas publier un post** : ajoute-le à `published.json` à la main (`"05": { "skipped": true }`).
- **Un post en retard de plus de 36 h** n'est jamais publié automatiquement (pas de post du 1er le 20 si l'Action était en
  panne) : l'Action échoue et te prévient, à toi de le lancer en mode force si tu le veux encore.
- **Stories** : pas automatisées. Les stickers (sondage, questions, lien, compte à rebours) ne peuvent pas être posés par
  l'API : publie `media/2026-12/story-*.jpg` depuis l'appli.

## Token
Il dure **60 jours** : un token créé début décembre couvre tout le mois et janvier. Pour le prolonger avant expiration :
```
curl "https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=ANCIEN_TOKEN"
```
puis remplace le secret `IG_ACCESS_TOKEN`.

## En local
```
node scripts/publish.mjs --dry-run          # sans token : ce qui partira, fichiers et légendes vérifiés
IG_ACCESS_TOKEN=… IG_USER_ID=… node scripts/publish.mjs --check
```
