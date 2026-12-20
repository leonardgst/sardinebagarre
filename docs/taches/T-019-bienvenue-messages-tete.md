# T-019 — Accueillir, varier les messages, montrer Sardine sur le menu, retirer le diagnostic

| Champ | Valeur |
|---|---|
| Statut | implémentée, en attente de relecture |
| Étape du plan | 4.2 (partie Bienvenue), 4.3, R-90, retrait de T-015 |
| Branche | `t-019-bienvenue-messages-tete` (déjà créée) |
| Estimation | M, groupée à la demande de l'humain |
| Planifiée par | Opus — 2026-12-20 |
| Implémentée par | codeur (Sonnet) |

## Objectif
Au premier lancement, la joueuse est accueillie et saisit son code ; le menu montre Sardine ; les messages du pack apparaissent dans la partie ; les Réglages n'affichent plus de texte technique.

## Règles concernées
UI-01, UI-05, UI-43, UI-60, R-53, R-55, R-90, R-100, R-101, R-104, R-113, R-124, R-126, CL-19, CL-20. **Lire d'abord ADR-020**, qui fixe les détails.

## Périmètre
**Inclus**
1. **Bienvenue (UI-05)**. Nouvelle option du contrôleur `welcomeSeen` et rappel `onWelcomeSeen` (`main.ts` sauvegarde). Par défaut dans le contrôleur : déjà vue.
   - Écran : tête de Sardine (même fonction que le menu), titre « Bienvenue », section de code existante (`renderCodeSection`, `checkCode`, touche Entrée), « Plus tard ».
   - Invitation : « Entre le code secret de ta carte cadeau » (R-114, même texte). Pas de libellé en double avec le champ.
   - Code accepté : le message `welcome` du pack, sans « Changer le code », et « Commencer » à la place de « Plus tard ».
   - Erreurs : textes existants (`packTexts`) ; on peut toujours choisir « Plus tard ».
   - Phase `screen`. Appeler `onLeaveMenu` à l'affichage : une mise à jour ne doit pas recharger la page pendant la saisie (R-104).
   - Sortie par `showMenu(menuNote())` avec `lockInput()`.
2. **Tête sur le menu (UI-01)** : `renderMenu` reçoit l'URL de la tête. Pack chargé pendant que le menu est affiché : remplacer seulement la tête, sans rappeler `onMenu`. `alt=""`, même taille et même cercle doré que la tête dessinée.
3. **Messages (UI-60)** : remplacer `sardineMessages` par une méthode générale `messagesFor(kind, base)` de `PackStore`.
   - `messages.won` devient une liste publique de 3 messages, `messages.suspense` aussi (dont « Tu es sûr(e) de toi ?! »). Textes originaux, courts, tutoiement, sans nom de famille ni prénom autre que Sardine.
   - Victoire, montée, descente : voir ADR-020. Le message « Bravo » (R-66) reste inchangé.
   - Tirages avec `rngs.decor` uniquement, jamais `rngs.board`.
4. **Suspense (R-90)** : `isSuspense(before, id)` existe déjà. Jingle `suspenseSound()` dans `audio.ts`, synthétisé, < 0,7 s, même garde que `bark`. Attente par `wait()` (réduite par `scale()`). Pendant l'attente, aucun indice : ni jetons, ni message de résultat, ni bandeau.
5. **Retrait du diagnostic (T-015)** : supprimer `diagnostic.ts`, `register-error.ts`, leurs tests, textes, styles et usages, `decryptMs` et `now` de `pack-store.ts` s'ils ne servent plus. Retirer aussi « Bientôt ici. » de **Réglages** (Infos le garde dans cette tâche). Garder la version.
6. **Deux défauts de T-018** :
   - plein écran en paysage : « Fermer » toujours entièrement visible, hors de la zone de la barre d'accueil, avec une image 4:3 et une légende de 70 caractères ;
   - « Quitter la table » avec une boîte pleine : `showMenu(menuNote())` (R-53).

**Exclu** : pages Infos, son on/off, records, effacer la progression, vider la boîte, vrai aboiement, tête en photo dans le surgissement (UI-31), toute modification de `src/logic/`.

## Fichiers
| Fichier | Action |
|---|---|
| `src/ui/controller.ts`, `main.ts`, `audio.ts`, `pack-store.ts`, `pwa.ts`, `texts.fr.ts` | modifier |
| `src/ui/render/menu.ts`, `src/ui/render/board.ts` (tête partagée), `src/ui/styles/main.css` | modifier |
| `src/ui/render/welcome.ts` | créer |
| `src/ui/diagnostic.ts`, `src/ui/register-error.ts`, `tests/ui/diagnostic.test.ts` | supprimer |
| `tests/e2e/bienvenue.spec.ts`, `tests/e2e/messages.spec.ts` | créer |
| `tests/e2e/aide.ts`, `menu.spec.ts`, `album.spec.ts`, `pwa.spec.ts`, `screens.spec.ts`, `playwright.config.ts`, `tests/ui/*.test.ts` | adapter |

## Tests à écrire
| Nom | Attendu |
|---|---|
| `UI-05 premier lancement : bienvenue, pas le menu` | écran affiché sans sauvegarde |
| `UI-05 Plus tard → menu, plus affichée après rechargement` | `welcomeSeen: true` sauvegardé |
| `UI-05 code accepté → message du pack, Commencer → menu avec la photo` | `packCode` et `welcomeSeen` sauvegardés |
| `UI-05 code faux → erreur, Plus tard possible` | texte R-124, aucun code sauvegardé |
| `UI-05 fermée après le code, avant Commencer → message au relancement` | pas de nouvelle saisie |
| `R-104 mise à jour pendant la bienvenue : pas de rechargement` | compteur `apply` à 0, puis 1 sur le menu |
| `UI-01 tête dessinée sans pack, photo avec pack` | y compris si le pack arrive quand le menu est déjà affiché |
| `UI-60 messagesFor ajoute les messages du pack` (unitaire) | pour les 5 listes ; sans pack, liste publique seule |
| `UI-60 montée et descente : numéro du niveau toujours affiché, message privé en plus` | avec et sans pack |
| `R-90 suspense : message avant la carte, rien de dévoilé` | carte cachée et jetons inchangés pendant l'attente (`page.clock`) |
| `R-90 CL-19 toucher ignoré pendant le suspense` | une seule carte retournée |
| `R-90 R-55 partie finie sauvegardée avant l'attente` | rechargement pendant le suspense |
| `R-113 paysage : Fermer visible avec une légende de 70 caractères` | bouton entier dans l'écran |
| `R-53 Quitter la table, boîte pleine : message conservé` | texte affiché |
| `UI-04 Réglages sans diagnostic ni « Bientôt ici. »` | absents ; version présente |

## Critères d'acceptation
- [x] `npm run check` et `npm run build` passent ; `dist/sw.js` contient `pack/pack.bin`
- [x] Les nouveaux specs et les specs modifiés passent sur tous les profils ; signaler ce qui n'a pas été rejoué
- [x] `grep -rniE "diagnostic|registerError|offlineTexts" src` ne renvoie rien
- [x] Captures ajoutées et ouvertes : bienvenue (formulaire et message), menu avec photo, suspense, sur les 5 profils

## Pièges connus
- **Tous les e2e existants partent d'un stockage vide et attendent le menu.** Les faire partir d'une sauvegarde avec `welcomeSeen: true` (par exemple `storageState` par origine dans `playwright.config.ts`, avec les deux ports), et n'utiliser un stockage vide que dans les tests de bienvenue et ceux qui vérifient l'absence de sauvegarde. Ne pas ajouter de paramètre d'URL ni de contournement dans le code du jeu.
- Le suspense ajoute 700 ms et un tirage du décor : des tests à graine fixe peuvent changer. Corriger leur attente, pas le comportement.
- `showMenu` est appelé par `setGame` et au lancement ; ne pas casser R-104.
- Un message de bienvenue long, ou le clavier iOS ouvert en paysage : l'écran doit défiler et les boutons rester atteignables.
- L'humain peut lancer `npm run pack` pendant la tâche : `public/pack/pack.bin` apparaîtra modifié. **Ne pas le commiter, ne pas le restaurer**, et ne jamais faire `git add -A`, `git add .`, `git commit -a` ni `git stash`.
- Ne jamais lire `prive/`, ni le vrai pack dans un test (`servirPack`).

## Questions
_(remplies par le codeur s'il bloque ; l'humain ou Opus répond ici)_

## Compte rendu
**Fait**
- Bienvenue (UI-05) : `renderWelcome`, options `welcomeSeen` / `onWelcomeSeen` du contrôleur, section de code réutilisée (libellé = invitation R-114, pas de « Changer le code »), « Plus tard » puis « Commencer ». Phase `screen`, `onLeaveMenu` appelé (R-104). Au relancement avec un code déjà accepté, le message du pack s'affiche directement.
- Tête sur le menu (UI-01) : `headFigure` partagée (photo ronde ou tête dessinée, même classe et même cercle) ; pack chargé pendant le menu : seule la tête est remplacée, sans `onMenu`.
- Messages (UI-60) : `PackStore.messagesFor(kind, base)` remplace `sardineMessages` ; `messages.won` (3) et `messages.suspense` (3) publics ; message privé de montée/descente ajouté en ligne de plus, bandeau de 2 s (durée d'animation du bandeau désormais celle de l'attente). Tirages avec `rngs.decor` uniquement.
- Suspense (R-90) : `isSuspense` avant le retournement, message + `suspenseSound()` (3 notes graves, 0,6 s), attente de 700 ms avec `wait()`. Partie finalisée avant l'attente (R-55), phase `flipping` pendant l'attente (CL-19), rien n'est dévoilé.
- Diagnostic T-015 retiré : `diagnostic.ts`, `register-error.ts`, leur test, textes, styles, `decryptMs` et `now`. Réglages : plus de ligne technique (la phrase « Bientôt ici. » n'y figurait déjà plus ; Infos la garde).
- Défauts de T-018 : plein écran en paysage en grille (image à gauche, légende et « Fermer » à droite) ; « Quitter la table » boîte pleine : `showMenu(menuNote())`.
- Tests e2e : sauvegarde de départ `welcomeSeen: true` par `storageState` (config, 2 ports), `sauvegardeTexte` avec `welcomeSeen: true` par défaut, `ouvrirAvecSauvegarde` passe la bienvenue si elle revient (sauvegarde illisible).

**Résultats** : `npm run check` OK (501 tests unitaires), `npm run build` OK (`dist/sw.js` contient `pack/pack.bin`), e2e complet : 719 passés, 10 ignorés (14 échecs de la première passe, tous liés à la bienvenue ou au diagnostic, corrigés puis rejoués : 140 passés).

**Tests** : `bienvenue.spec.ts` (8), `messages.spec.ts` (8), ajouts dans `menu.spec.ts` (3), `album.spec.ts` (1), `pwa.spec.ts` (remplacé), `sauvegarde.spec.ts` (adaptés), unitaires `pack-store` et `texts`.

**Captures** : `test-results/screens/<profil>/14a-bienvenue.png`, `14b-bienvenue-message.png`, `15-menu-photo.png`, `16-suspense.png` (5 profils, ouvertes : iphone-se, iphone-15, iphone-15-paysage ; plein écran paysage 13d revérifié).

**Écarts** : aucun choix hors fiche. Le jingle de suspense n'a pas pu être écouté (Playwright n'a pas de son).

## Relecture
2026-12-20 — relecteur — 🟡 rien de bloquant. À corriger (décision Opus : les dix points) :
1. Suspense puis un 1 (pas la première carte) : le message de suspense reste affiché. L'effacer après l'attente ; test.
2. Ligne de message coupée au-delà d'environ 50 caractères en portrait : autoriser 2 lignes, hauteur réservée en permanence pour que le plateau ne bouge pas, sans défilement sur iPhone SE ; test avec un message de 90 caractères.
3. `.code-bienvenue` : garder les retours à la ligne (`white-space: pre-line`).
4. Erreur de code qui persiste : remettre `packError` à vide en quittant la bienvenue et en ouvrant Réglages.
5. Bienvenue relancée avec un code refusé ou un pack indisponible : afficher l'erreur.
6. Pack chargé pendant le dialogue « Quitter la table » : remplacer la tête quand même.
7. « Plus tard » visible sans défiler en paysage (iPhone 15).
8. `ouvrirAvecSauvegarde` : passer la bienvenue seulement sur option explicite (tests CL-22).
9. Tests manquants : victoire sous suspense, « Plus tard » pendant la vérification, bienvenue avec pack en 404.
10. Commentaires d'`audio.ts` (trois notes) et JSDoc de `renderCodeSection`.

### Corrections de relecture (2026-12-20, codeur)
1. Suspense puis un 1 : le message est effacé après l'attente (`doFlip`). Test `R-90 suspense puis un 1`.
2. `.message` : 2 lignes réservées en permanence (`height: 2.6em`, coupure à 2 lignes ; 4 lignes en paysage). Test avec un message de 94 caractères : hauteur constante, plateau immobile, ni coupure ni défilement.
3. `.code-bienvenue` : `white-space: pre-line` (test sur le style calculé).
4. `packError` remis à vide en quittant la bienvenue et à l'ouverture d'un écran (Réglages, Infos). Test `erreur de code : effacée en quittant la bienvenue`.
5. Bienvenue relancée avec un code refusé ou un pack indisponible : l'erreur s'affiche (au lancement, elle reste muette hors de la bienvenue). Deux tests.
6. `refreshCodeSection` remplace la tête quelle que soit la phase (dialogue « Quitter la table » inclus). Test dans `menu.spec.ts`.
7. Bienvenue en paysage : deux colonnes (tête et titre à gauche, code et sortie à droite) ; « Plus tard » entièrement visible sans défiler, formulaire et erreur (test sur tous les profils).
8. `ouvrirAvecSauvegarde(…, passerLaBienvenue = false)` : la bienvenue n'est passée que sur demande (3 tests CL-22 de `sauvegarde.spec.ts`).
9. Tests ajoutés : victoire sous suspense, « Plus tard » pendant la vérification, bienvenue avec pack en 404.
10. Commentaire d'`audio.ts` (trois notes) et JSDoc de `renderCodeSection` corrigés.
