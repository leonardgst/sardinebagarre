# T-018 — Afficher l'album et acheter les photos

| Champ | Valeur |
|---|---|
| Statut | terminée (v0.8.0, recette iPhone à faire) |
| Étape du plan | 4.1 |
| Branche | `t-018-ecran-album` |
| Estimation | M (2–3 h) |
| Planifiée par | Opus — 2026-12-19 |
| Implémentée par | codeur (Sonnet) |

## Objectif
Depuis le menu, le joueur ouvre l'Album. Il y voit les photos du pack, achète la suivante avec ses jetons (confirmation, animation et son), puis l'ouvre en plein écran avec sa légende. La logique pure existe déjà (`src/logic/album.ts`, T-006) : cette tâche ne fait que **l'interface**.

## Règles concernées
- `R-110` N photos, dans l'ordre du pack ; chacune a un prix et une légende.
- `R-111` Déblocage dans l'ordre : seule la **prochaine** photo verrouillée est achetable ; les suivantes sont des cadres verrouillés **avec leur prix, sans aperçu**.
- `R-112` Si `total ≥ prix` : confirmation « Débloquer cette photo pour {prix} jetons ? », puis `total -= prix`, ajout à `album`, **animation et son de déblocage**. Sinon, bouton grisé « Encore {manque} jetons ».
- `R-113` Photo débloquée → plein écran avec sa légende (pas de zoom au pincement). Débloquée pour toujours.
- `R-114` Sans code secret : l'écran affiche seulement « Entre le code secret de ta carte cadeau », avec un lien vers les Réglages.
- `R-116`, `R-53`, `CL-14` Le plafond reste en vigueur ; un achat fait redescendre le total et débloque une boîte pleine.
- `R-100` L'achat est sauvegardé tout de suite (via `onGameChange`).
- `R-126` Sans pack valide, le jeu reste jouable ; seul l'album attend le code.
- `UI-06` Écran Album = §12. `UI-22`, `CL-19` Entrées ignorées pendant l'animation de déblocage.

## Périmètre
**Inclus**
1. **Écran Album** (`phase === 'screen'`), qui remplace l'écran provisoire « Bientôt » :
   - en-tête : titre « Album » et total de jetons (`formatCoins`) ;
   - grille de toutes les photos du pack, dans l'ordre :
     - **débloquée** : vignette (`<img>` avec l'URL `blob:` du pack, `alt` = légende), touchable ;
     - **prochaine** : cadre verrouillé avec son prix et un bouton « Débloquer ({prix}) ». Si `missingCoins > 0`, le bouton est `disabled` et affiche « Encore {manque} jetons » ;
     - **suivantes** : cadre verrouillé avec le prix, **sans image** (aucune balise `<img>`, aucune URL de la photo dans le DOM) ;
   - bouton Retour.
2. **Achat** : le bouton ouvre le dialogue Oui/Non existant (`openDialog`, nouveau `DialogKind` `'buy'`) avec le texte R-112. Sur Oui :
   - `buyNextPhoto(game, photos)` ;
   - `options.onGameChange(game)` **avant** l'animation (même principe que R-55) ;
   - nouveau rendu de la grille et du total ;
   - animation de déblocage sur la vignette (classe CSS, `play()` de `anim.ts`, environ 600 ms, durée réduite selon `scale()`), entrées bloquées pendant l'animation ;
   - son court de déblocage (voir point 6).
   Sur Non : retour à l'album, sans changement. Si `buyNextPhoto` refuse (même objet renvoyé), rien ne change.
3. **Plein écran** : toucher une vignette débloquée ouvre un calque dans `#app` avec l'image (`object-fit: contain`, zones sûres respectées), la légende et un bouton Fermer. Un toucher n'importe où ferme aussi. Le double toucher passe par le verrou anti-rebond (`lockInput`). Nouvelle `Phase` `'photo'`, exposée par `__sb.phase()`.
4. **Sans pack** (`pack.content() === null`) :
   - code jamais saisi, ou refusé : texte R-114 et bouton « Réglages » (action `settings`, qui ouvre l'écran Réglages) ;
   - `packStatus === 'unavailable'` : texte `packTexts.unavailable` existant ;
   - vérification en cours au lancement (`packBusy`) : texte `packTexts.checking`. Quand `checkCode` se termine et que l'album est encore affiché, l'écran se redessine (même principe que `refreshCodeSection`).
5. **Boîte pleine au retour** : aujourd'hui, Retour appelle `showMenu()` sans note, et le message R-53 disparaît en revenant de n'importe quel écran alors que la boîte est toujours pleine. Corriger : Retour (et Non sur « Jouer au niveau n ? ») affiche `messages.boxFull` si `!canStartRound(game)`. Après un achat qui fait passer sous 50 000, plus de message.
6. **Son de déblocage** dans `src/ui/audio.ts` : `unlockSound()`, synthétisé en Web Audio (deux ou trois notes montantes, < 0,5 s, même garde `ctx.state === 'running'` que `bark()`). Aucun fichier audio.
7. **Textes** dans `src/ui/texts.fr.ts` : `buyQuestion(prix)`, `missingLabel(manque)`, `unlockLabel(prix)`, `albumNoCode` (« Entre le code secret de ta carte cadeau »), `close` (« Fermer »), `toSettings` (« Réglages »). Accord : « 1 jeton » / « N jetons ».
8. **Styles** dans `src/ui/styles/main.css` : grille (3 colonnes en portrait ; 4 à 6 en paysage et sur Mac), écran défilable verticalement si besoin, vignettes carrées (`object-fit: cover`), cadre verrouillé dans le style Salon (ADR-018), cibles tactiles ≥ 44 px, calque plein écran.
9. **Captures** ajoutées à `tests/e2e/screens.spec.ts` (pack de test) : `13a-album-sans-code.png`, `13b-album-grille.png` (1 photo débloquée, la prochaine achetable, la 3ᵉ verrouillée), `13c-album-trop-cher.png`, `13d-album-plein-ecran.png`.

**Exclu** (ne pas faire dans cette tâche)
- La tête de Sardine sur le menu (UI-01 à modifier d'abord dans la spec : tâche à part).
- L'écran de bienvenue UI-05, Infos, le reste de Réglages, « Vider la boîte », les stats (étape 4.2).
- Le bouton muet et le réglage Son (étapes 4.2 et 4.5) : `unlockSound()` suit la même règle que `bark()` aujourd'hui.
- Le retrait du diagnostic T-015.
- Un message « album complet » : il n'est pas dans la spec, ne pas l'inventer.
- Le zoom au pincement, le balayage d'une photo à l'autre en plein écran.
- Toute modification de `src/logic/` (sauf si un test révèle un bug : s'arrêter et le signaler).

## Fichiers
| Fichier | Action |
|---|---|
| `src/ui/render/album.ts` | créer : `renderAlbum(state)`, `renderPhotoViewer(photo)` (sans état, sans `document` global hors création d'éléments) |
| `src/ui/controller.ts` | modifier : `showAlbum()`, actions `buy`, `photo-<id>`, `close-photo`, `settings` depuis l'album, `DialogKind` `'buy'`, phase `'photo'`, redessin après `checkCode`, note boîte pleine au retour |
| `src/ui/render/menu.ts` | modifier : `ScreenName` et `renderScreen` ne servent plus à l'album |
| `src/ui/audio.ts` | modifier : `unlockSound()` |
| `src/ui/texts.fr.ts` | modifier : textes du point 7 |
| `src/ui/styles/main.css` | modifier : grille, cadres, calque |
| `tests/ui/texts.test.ts` | modifier : accords et formats des nouveaux textes |
| `tests/e2e/album.spec.ts` | créer |
| `tests/e2e/screens.spec.ts` | modifier : captures 13a à 13d |

## Tests à écrire
Pack de test : `servirPack(page)` et `CODE_TEST`. Il contient 3 photos (`p01` à 100, `p02` à 200, `p03` à 250, légendes « Photo de test rouge / verte / orange »).

| Nom du test | Entrée | Attendu |
|---|---|---|
| `R-114 album sans code : invitation et lien Réglages` | pas de `packCode`, pack servi | texte « Entre le code secret de ta carte cadeau » ; aucune `.album-grille` ; le bouton Réglages ouvre la section Code secret |
| `R-126 album, pack indisponible : message indisponible` | `packCode: CODE_TEST`, `servirPack(page, '404')` | `packTexts.unavailable` ; aucune grille |
| `R-124 album ouvert pendant le chargement : redessiné après déchiffrement` | `packCode: CODE_TEST`, réponse du pack retardée (route avec attente) | d'abord `packTexts.checking`, puis la grille de 3 cadres |
| `R-110 R-111 grille dans l'ordre du pack, suivantes sans aperçu` | code OK, `coins: 50`, `album: []` | 3 cadres ; `p01` prochaine (prix 100) ; `p02` et `p03` verrouillées avec « 200 » et « 250 » ; **0** `<img>` dans la grille |
| `R-112 solde insuffisant : bouton grisé « Encore 50 jetons »` | `coins: 50` | bouton `disabled`, texte « Encore 50 jetons » ; un clic forcé n'ouvre aucun dialogue |
| `R-112 accord : « Encore 1 jeton »` | `coins: 99` | « Encore 1 jeton » |
| `R-112 acheter : confirmation, débit, photo ajoutée, sauvegardée` | `coins: 150` | dialogue « Débloquer cette photo pour 100 jetons ? » ; Oui → total `00050`, `p01` en vignette `<img alt="Photo de test rouge">`, `p02` devient la prochaine ; sauvegarde : `coins 50`, `album ['p01']` |
| `R-112 acheter au prix exact` | `coins: 100` | total `00000`, `album ['p01']` |
| `R-112 Non : rien ne change` | `coins: 150`, Non | total `00150`, `album []`, phase `screen` |
| `R-112 R-100 achat sauvegardé avant l'animation` | `coins: 150`, Oui, lecture de la sauvegarde **pendant** l'animation | `album ['p01']` déjà présent |
| `R-113 débloquée pour toujours : présente après rechargement` | achat puis `page.reload()` (sans `addInitScript` de sauvegarde) | `p01` en vignette, total conservé |
| `R-111 album complet : 3 vignettes, aucun bouton Débloquer` | `album: ['p01','p02','p03']` | 3 `<img>`, 0 bouton `buy` |
| `R-111 identifiants inconnus ignorés` | `album: ['p99']`, `coins: 0` | `p01` est la prochaine, aucune vignette |
| `R-113 plein écran : image, légende, Fermer` | `album: ['p01']`, toucher la vignette | phase `photo` ; `<img>` visible ; légende « Photo de test rouge » ; Fermer → phase `screen`, grille visible |
| `R-113 plein écran : toucher ailleurs ferme` | idem, toucher le calque | phase `screen` |
| `CL-19 entrées bloquées pendant l'animation de déblocage` | Oui puis toucher immédiat sur Retour | toujours sur l'album après l'animation, puis Retour fonctionne |
| `R-53 CL-14 boîte pleine : achat, retour, plus de message, Jouer fonctionne` | `coins: 50000`, code OK | menu : `boxFull` ; Album → acheter `p01` → Retour : pas de message, total `49900` ; Jouer lance une partie |
| `R-53 boîte pleine : le message reste au retour d'un écran` | `coins: 50000`, Réglages → Retour | `boxFull` toujours affiché |
| `UI-06 textes de l'album` (unitaire, `texts.test.ts`) | `buyQuestion(100)`, `missingLabel(1)`, `missingLabel(50)` | « Débloquer cette photo pour 100 jetons ? », « Encore 1 jeton », « Encore 50 jetons » |

## Critères d'acceptation
- [x] `npm run check` passe (typecheck, lint, tests unitaires, confidentialité).
- [x] `npm run e2e` passe sur les 5 profils et le projet `pwa`, y compris tous les tests ci-dessus.
- [x] Contre-épreuves faites et notées dans le compte rendu : (a) supprimer l'appel à `onGameChange` dans l'achat → `R-112 … sauvegardée` et `R-113 … rechargement` rougissent ; (b) afficher l'`<img>` des photos verrouillées → `R-110 R-111 … sans aperçu` rougit ; (c) retirer la note boîte pleine au retour → `R-53 … le message reste` rougit.
- [x] `npm run screens` : captures `13a` à `13d` produites sur les 5 profils et conformes à la checklist `controle-visuel` (pas de débordement horizontal, Retour visible ou atteignable en défilant, cibles ≥ 44 px, plein écran dans les zones sûres sur iPhone 15 et en paysage).
- [x] `grep -rn "Bientôt\|texts.soon" src/ui/render/menu.ts` : l'Album n'utilise plus l'écran provisoire.
- [x] `git diff main --stat -- src/logic` : vide.
- [x] `npm run build` : `dist/sw.js` contient toujours `pack/pack.bin` (aucune régression R-125).

## Pièges connus
- **Ne jamais lire `prive/`, ni utiliser le vrai pack dans les tests.** Chaque test de `album.spec.ts` appelle `servirPack(page)` ou `servirPack(page, '404')`. Le test R-101 a échoué le 19/12 parce qu'il dépendait du vrai `pack.bin`.
- Les URL `blob:` appartiennent au `PackStore`. Ne pas les révoquer dans l'album ; ne pas en créer d'autres.
- `beforeDialog` : le dialogue d'achat s'ouvre depuis `phase === 'screen'`. Après Oui ou Non, l'album doit rester affiché, pas le menu.
- Les boutons de l'album sont des `[data-action]` : `installInput` ne transmet qu'un nom d'action. Encoder l'identifiant dans le nom (`photo-p01`), comme `mark-S`, et vérifier qu'il existe dans le pack avant de l'ouvrir.
- iOS : `<img>` dans le calque avec `max-height` calculée à partir de `env(safe-area-inset-*)`, `touch-action: manipulation`. Pas de `requestFullscreen` : il n'existe pas sur iPhone.
- Paysage (iPhone 15) : la grille doit tenir ou défiler, et le défilement ne doit pas déclencher l'ouverture d'une photo (seul un `click` ouvre).
- Le total de l'en-tête de l'album et celui du menu doivent venir de `game.coins` (pas de `shown.total`, qui sert au bandeau de partie).
- `R-55` : sauvegarder avant l'animation, jamais après.

## Questions
_(remplies par le codeur s'il bloque ; l'humain ou Opus répond ici)_

## Compte rendu
Écran Album (`render/album.ts`), achat avec dialogue `buy`, animation et son de déblocage, plein écran (phase `photo`), états sans pack (R-114, R-126, R-124), note boîte pleine au retour (Retour et Non). 18 tests e2e dans `album.spec.ts`, 1 test unitaire de textes, captures 13a à 13d (5 profils, vérifiées ; le calque plein écran a été rendu opaque après la première capture, le bouton Retour transparaissait).
Contre-épreuves faites : (a) sans `onGameChange` dans l'achat, 3 tests rougissent (sauvegardée, avant l'animation, rechargement) ; (b) `<img>` sur les verrouillées : `sans aperçu` rougit ; (c) sans `menuNote()` au retour : `le message reste` rougit.
Écarts : `tests/e2e/menu.spec.ts` (UI-01) attendait « Bientôt ici. » sur l'Album : adapté (invitation R-114). `renderScreen` garde `texts.soon` pour Infos. Le bouton Réglages de l'album ouvre Réglages, dont Retour revient au menu (pas à l'album). Aucune modification de `src/logic`. (Le point sur Retour de Réglages est corrigé : voir ci-dessous.) e2e complet : 593 passed avant l'ajustement de menu.spec (rejoué seul : 35 passed).
Corrections de relecture (1 à 6) :
1. CL-19 réécrit avec l'horloge simulée de Playwright (`page.clock`) : clic sur Retour 420 ms après Oui (verrou de 350 ms levé, animation de 600 ms encore en cours, `.debloque` présent, phase `screen`), puis Retour fonctionne après l'animation. Contre-épreuve : sans `unlocking ||`, le test rougit ; remis.
2. Réglages ouvert depuis l'album : Retour ramène à l'album (`settingsFrom`, remis à `menu` à chaque retour et à l'ouverture depuis le menu). 2 tests e2e (album → Réglages → Retour → invitation R-114 ; menu → Réglages → Retour → menu).
3. Cadre « prochaine » : gap 2 px et padding 4 px ; test e2e de mesure (scrollHeight <= clientHeight, idem en largeur) sur tous les profils.
4. Media query limitée au paysage téléphone (`orientation: landscape` et `max-height: 540px`) : sans `max-height`, le Mac (1280x800) comptait aussi comme paysage ; 3 colonnes sur iPhone portrait et Mac, 5 en paysage téléphone ; test e2e sur le nombre de colonnes et Retour visible.
5. Tests `R-112 double toucher sur Oui : un seul achat` (900 jetons, album ['p01']), double toucher sur une vignette (reste en plein écran) et sur Fermer (pas de réouverture). Contre-épreuve non faite pour le double Oui : le second clic tombe sur le dialogue déjà retiré, donc ni le verrou ni la garde `unlocking` ne sont seuls en cause (défense en profondeur : `buyNextPhoto` refuserait aussi un second achat sans jetons, mais pas avec 1000).
6. Redondance `missingCoins(...) === 0 && coins >= prix` remplacée par `buyNextPhoto(game, photos) !== game` ; classe commune `.bouton-or` pour Réglages (album) et Fermer.
e2e complet : 711 passed, 10 skipped (avant correction du point 4) ; album.spec et screens.spec rejoués après : 205 passed ; captures 13b/13c vérifiées (iphone-se, mac, iphone-15-paysage).

## Relecture
2026-12-20 — relecteur — ✅ fusionnable, rien de bloquant ; les six corrections sont vérifiées. check OK (506 tests), e2e complet OK (633 passés, 10 ignorés).
Mineurs, non corrigés :
1. Plein écran en paysage, photo 4:3 et légende longue (environ 70 caractères) : « Fermer » passe sous l'image, en bas ou hors de l'écran. Toucher n'importe où ferme quand même la photo.
2. Boîte pleine puis « Quitter la table » : le message R-53 disparaît du menu (antérieur à T-018 ; `showMenu(menuNote())`).
3. Les tests de double toucher sur Oui et Fermer ne prouvent pas le verrou à eux seuls.
4. Pas de verrou à l'ouverture des écrans : un double toucher peut atteindre un bouton de l'écran suivant (aucun achat possible).
