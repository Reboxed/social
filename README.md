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

### 2. App Meta + token (connexion unifiée)
Les nouvelles apps Meta n'ont plus la « connexion Instagram » : elles utilisent la **connexion unifiée**, avec un token
d'**utilisateur système** de ton **portefeuille business** (API `graph.facebook.com`). Avantage : ce token peut ne jamais expirer.

1. **Portefeuille business** : https://business.facebook.com/settings → crée-le si tu n'en as pas.
   Puis **Comptes → Comptes Instagram → Ajouter** → connecte @rebox.ed.
   (Si Meta ne propose pas le compte : relie d'abord @rebox.ed à une Page Facebook du portefeuille, dans Instagram →
   Paramètres → Espace Comptes, ou dans les réglages de la Page.)
2. **App** : https://developers.facebook.com/apps → ton app → dans ses paramètres, rattache-la à ce portefeuille business.
   Dans **Instagram → Configuration de l'API (connexion unifiée)**, ajoute les autorisations `instagram_basic` et
   `instagram_content_publish` (garde aussi `business_management` si Meta la propose).
3. **Utilisateur système** : portefeuille → **Utilisateurs → Utilisateurs système → Ajouter** (rôle Admin).
   **Attribuer des éléments** : l'app (contrôle total) et le compte Instagram @rebox.ed (contrôle total / publier du contenu).
4. **Générer un token** (sur l'utilisateur système) : choisis l'app, expiration **Jamais**, coche `instagram_basic`,
   `instagram_content_publish` (+ `business_management` si proposé). Copie le token tout de suite : il ne sera plus affiché.
5. **ID du compte Instagram** : portefeuille → Comptes → Comptes Instagram → @rebox.ed → l'**ID** affiché
   (ce n'est pas l'ID de la Page Facebook ni ton nom d'utilisateur).

L'app peut rester en mode Développement : elle ne publie que sur ton propre compte.

### 3. GitHub
Dépôt `Reboxed/social` → Settings → **Secrets and variables → Actions → Secrets** :
`IG_ACCESS_TOKEN` (le token), `IG_USER_ID` (l'ID du compte Instagram).
(Pages est déjà activé ; la variable `IG_API_BASE` vaut `https://graph.facebook.com/v24.0`.)

### 4. Vérifier
Actions → **Instagram** → *Run workflow* → mode **check** : le token doit afficher `@rebox.ed` et tous les fichiers
« en ligne ». Puis mode **dry-run** pour relire ce qui partira.

## Au quotidien

- **Reels** : ajoute chaque vidéo **avant sa date** avec
  ```
  node scripts/add-reel.mjs 08 ../Reboxed_promo/reels/renders/paroles.mp4
  git add media && git commit -m "Reel 08" && git push
  ```
  Le script la vérifie (9:16, 3 s à 15 min), la réencode en H.264/AAC si besoin ou si elle dépasse 95 Mo (GitHub refuse
  plus de 100 Mo, et Pages ne sert pas les fichiers Git LFS), et la range sous le bon nom (`02-stems.mp4`, `04-automix.mp4`…).
  Sans vidéo, l'Action échoue ce jour-là et GitHub t'envoie un e-mail : rien n'est publié à moitié.
- **Miniatures** : chaque reel part avec sa miniature `NN-couverture.jpg` (1080 × 1920, JPEG), sinon il n'est pas publié.
  `add-reel` garde la couverture dessinée si elle existe ; sinon il en tire une de la vidéo (`--at 2.5` pour choisir
  l'instant) ; `--cover image.png` en impose une autre.
- **Changer un texte** : modifie `legendes/2026-12.md`, puis `node scripts/build-calendar.mjs`, commit, push.
- **Changer une date ou une heure** : `scripts/build-calendar.mjs` (`plan` et `TIME`).
- **Publier un post tout de suite** : Actions → Instagram → mode **force**, id du post (ex. `07`).
- **Ne pas publier un post** : ajoute-le à `published.json` à la main (`"05": { "skipped": true }`).
- **Un post en retard de plus de 36 h** n'est jamais publié automatiquement (pas de post du 1er le 20 si l'Action était en
  panne) : l'Action échoue et te prévient, à toi de le lancer en mode force si tu le veux encore.
- **Stories** : pas automatisées. Les stickers (sondage, questions, lien, compte à rebours) ne peuvent pas être posés par
  l'API : publie `media/2026-12/story-*.jpg` depuis l'appli.

## Token
Un token d'utilisateur système créé avec l'expiration **Jamais** n'a rien à renouveler. S'il est révoqué, ou si le
mode check affiche une erreur de token, regénère-le (étape 2.4) et remplace le secret `IG_ACCESS_TOKEN`.

## En local
```
node scripts/publish.mjs --dry-run          # sans token : ce qui partira, fichiers et légendes vérifiés
IG_ACCESS_TOKEN=… IG_USER_ID=… node scripts/publish.mjs --check
```

## Vidéos automatiques (Remotion)

- La file : `video/specs/<id>.json` (date, heure, accroche, 4 scènes, musique, légende). Le modèle : `video/src/Promo.tsx`
  (accroche sur la montée, drop sur la 1re scène, 13 mesures calées sur le tempo du morceau).
- L'Action **Videos** (toutes les 6 h) fabrique les vidéos prévues dans les 5 jours, les ajoute au calendrier et poste un
  **aperçu** dans l'issue épinglée. Pour en annuler une : `"<id>": { "skipped": true }` dans `published.json`.
- Musiques : `video/public/music/*.mp3`, extraits de 32 s qui commencent 2 mesures avant un drop (CC BY 4.0, Beat Mekanik ;
  crédit dans chaque légende). Captures : `video/public/shots/` (interface en français).
- En local : `cd video && npx remotion studio` pour prévisualiser ; `node scripts/render-videos.mjs --only 16` pour rendre.

## Publication à l'heure

GitHub lance très mal les tâches planifiées (1 à 3 fois par jour au lieu de 24). L'Action **Instagram** fonctionne donc en
chaîne : chaque passage attend l'heure du prochain post (5 h 30 au plus), publie, puis lance le passage suivant. Le planning
horaire ne sert qu'à relancer la chaîne si elle s'arrête.

## Stories
**Désactivées** : l'API ne publie qu'une image, pas un partage cliquable du post. Le repost en story se fait à la main depuis l'appli.
Pour les réactiver : `STORIES=1` dans l'étape Publish de l'Action. Chaque post part alors aussi en story, avec une image dédiée `media/<mois>/<id>-story.jpg` (1080 × 1920) : le visuel entier, centré dans une zone sûre (90 px des côtés, 260 px en haut et en bas), sur un fond flouté. Elle est créée par `node scripts/make-stories.mjs` (aussi lancé par l'Action Videos). Sans cette image, pas de story.

## Voix off (ta voix clonée)
Une vidéo peut avoir une liste `voice` dans sa fiche (`{ "bar": 0, "text": "…" }`). `node scripts/make-voice.mjs <id>` fait dire chaque phrase par « Mateo (Reboxed) » dans VoiceStudio (sur ce PC, ~4 min par phrase), écrit `video/public/voice/<id>/lN.mp3` et sa durée ; la musique baisse sous la voix. À faire **avant** le rendu (l'Action ne peut pas générer la voix). Mention « Voix générée par IA à partir de ma propre voix. » dans la légende.
