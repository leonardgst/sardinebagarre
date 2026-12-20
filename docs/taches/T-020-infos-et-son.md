# T-020 — Écrire les pages Infos et couper le son

| Champ | Valeur |
|---|---|
| Statut | terminée (recette iPhone à faire) |
| Étape du plan | 4.2 (Infos, son), 4.5 (bouton muet) |
| Branche | `t-020-infos-et-son` (depuis T-019) |
| Estimation | S |
| Planifiée par | Opus — 2026-12-20 |
| Implémentée par | codeur (Sonnet) |

## Objectif
La joueuse trouve dans Infos trois pages courtes d'aide, et peut couper tous les sons dans Réglages ; son choix est gardé.

## Règles concernées
- `UI-03` trois pages : « Comment jouer », « Astuces », « Le mémo »
- `UI-04` Son (on/off) ; §10.5 bouton muet mémorisé
- `R-100`, `R-101` `settings.sound` existe déjà dans la sauvegarde (`true` par défaut)

## Périmètre
**Inclus**
1. **Infos** : trois boutons (onglets) au-dessus du texte, « Comment jouer » affichée à l'ouverture, page courante marquée par `aria-current="page"`, bouton Retour vers le menu. Le texte change sans quitter l'écran. Supprimer `texts.soon` et « Bientôt ici. ».
2. **Son** : dans Réglages, un bouton `data-action="toggle-sound"` avec `aria-pressed`, texte « Son : activé » ou « Son : coupé ».
   - `audio.ts` : `setSoundEnabled(on)` ; coupé, **aucun** son ne part (aboiement, déblocage, suspense).
   - Contrôleur : option `sound` (défaut `true`) et rappel `onSoundChange(on)` ; `main.ts` sauvegarde `settings.sound` sans toucher à `reducedMotion`, et applique la valeur au lancement.

**Textes exacts** (dans `texts.fr.ts`, un paragraphe par puce)

*Comment jouer*
- Retourne les cartes pour gagner des jetons. La première te donne sa valeur ; les suivantes multiplient ton gain par 1, 2 ou 3.
- Attention à Sardine ! Si tu la trouves, elle te prend tous les jetons de la partie. Ton total, lui, ne bouge pas.
- Trouve tous les 2 et les 3 pour gagner la partie.
- Tu préfères ne pas risquer ? Touche « Quitter » pour garder les jetons de la partie.

*Astuces*
- Au bout de chaque ligne et de chaque colonne, le grand nombre est la somme des cartes. À côté de la tête de chien, c'est le nombre de Sardines.
- 0 Sardine ? Tu peux tout retourner sans risque.
- Si la somme et le nombre de Sardines font 5 ensemble, il n'y a que des 1 et des Sardines : rien d'intéressant à y gagner.
- Si tu perds ou si tu quittes après avoir retourné peu de cartes, tu peux redescendre de niveau. Les 1 comptent aussi.
- Pour atteindre le niveau 8 : cinq parties de suite sans perdre, avec au moins 8 cartes retournées à chaque fois, la dernière au niveau 5 ou plus.

*Le mémo*
- Touche « Mémo », puis une carte, et note ce qu'elle cache peut-être : S pour Sardine, 1, 2 ou 3.
- Touche encore une marque pour l'effacer.
- Touche « Fermer » pour recommencer à retourner des cartes. Tes marques restent affichées jusqu'à la fin de la partie.

**Exclu** : animations réduites dans Réglages, records, effacer la progression, vider la boîte, nouveaux sons, clavier, toute modification de `src/logic/`.

## Fichiers
| Fichier | Action |
|---|---|
| `src/ui/render/infos.ts` | créer |
| `src/ui/render/menu.ts`, `controller.ts`, `main.ts`, `audio.ts`, `texts.fr.ts`, `styles/main.css` | modifier |
| `tests/e2e/infos-son.spec.ts` | créer |
| `tests/ui/audio.test.ts` | créer |
| `tests/e2e/menu.spec.ts`, `tests/e2e/screens.spec.ts` | adapter |

## Tests à écrire
| Nom | Attendu |
|---|---|
| `UI-03 Infos s'ouvre sur Comment jouer` | titre, 4 paragraphes, onglet courant |
| `UI-03 les trois pages s'affichent, Retour → menu` | 4, 5 et 3 paragraphes |
| `UI-03 aucune page ne déborde` | défilement vertical permis, jamais horizontal ; Retour atteignable, sur tous les profils |
| `UI-04 son coupé : sauvegardé et gardé après rechargement` | `settings.sound === false`, `reducedMotion` inchangé |
| `UI-04 son coupé : aucun son ne part` (unitaire, faux AudioContext) | aucune source créée pour les trois sons ; contre-épreuve avec le son activé |
| `UI-04 changer le son garde jetons, album, code` | reste de la sauvegarde identique |

## Critères d'acceptation
- [x] `npm run check` et `npm run build` passent
- [x] Suite e2e complète verte (revue générale : 965 passés, 10 ignorés, 0 échec après correction de `screens.spec.ts`)
- [x] `grep -rn "Bientôt" src` ne renvoie rien
- [x] Captures ouvertes : les trois pages et Réglages (ouvertes : iphone-se, iphone-15-paysage, mac ; générées sur les 5 profils)

## Pièges connus
- Les onglets passent par `[data-action]` ; double toucher et `lockInput()` comme sur les autres écrans.
- Réglages s'ouvre aussi depuis l'album : changer le son ne doit ni vider le champ du code en cours de saisie, ni casser Retour. Ne redessiner que le bouton.
- Ne jamais créer l'`AudioContext` hors d'un geste (iOS).
- Ne pas commiter `public/pack/pack.bin` (modifié par l'humain) : ajouter les fichiers par leur nom.

## Questions
_(remplies par le codeur s'il bloque ; l'humain ou Opus répond ici)_

## Compte rendu
**Fait**
- Infos (UI-03) : `render/infos.ts` (trois onglets `infos-play|tips|memo`, `aria-current="page"`, texte changé en place, Retour) ; textes exacts dans `texts.fr.ts` (`infosPages`), `texts.soon` supprimé.
- Son (UI-04) : bouton `toggle-sound` (`aria-pressed`, « Son : activé / coupé ») dans Réglages, mis à jour en place (le champ du code n'est pas redessiné) ; `audio.ts` `setSoundEnabled` (aboiement, déblocage et suspense muets, contexte audio conservé pour la réactivation).
- Contrôleur : options `sound` (défaut `true`) et `onSoundChange` ; `main.ts` sauvegarde `settings.sound` sans toucher `reducedMotion`. La valeur est appliquée au lancement par le contrôleur (`setSoundEnabled` à la création).
- `renderScreen` remplacé par `renderSettings` ; `showScreen` par `showSettings` et `showInfos`.

**Résultats** : `npm run check` OK (504 tests unitaires), `npm run build` OK, `grep Bientôt src` vide. E2E : `infos-son`, `menu`, `miseajour` sur les 5 profils : 115 passés ; captures 14a/14b/17a à 17d régénérées (5 profils) et ouvertes.

**Tests** : 3 unitaires (`tests/ui/audio.test.ts`), 6 e2e (`infos-son.spec.ts`), `menu.spec.ts` adapté, 2 captures ajoutées à `screens.spec.ts`.

**Écarts** : aucun changement de spécification. Pas de `lockInput()` à l'ouverture d'Infos : les tests existants cliquent Retour immédiatement, comme pour Réglages ; la garde `locked()` de l'écran reste en place. Le code a été écrit avant les tests unitaires du son (pas de rouge d'abord pour cette tâche). Son réel non écouté (Playwright sans audio) ; suite e2e complète non lancée (demande de la session principale).


## Relecture
2026-12-20 — relecteur — 🟡 revue générale avant la rc.1 (T-019 et T-020). À corriger dans cette branche :
1. (fait) CI : `timeout-minutes` de 15 à 40 (14 min 25 s pour la v0.8.0, moitié plus de tests depuis).
2. Bienvenue en paysage : le haut d'un long message est coupé et inaccessible (`align-content: center`). Utiliser `safe center` ; même précaution pour `.photo-plein` ; test paysage avec un message de 900 caractères.
3. Pack indisponible au lancement, jamais rechargé ensuite. Garder le code en mémoire et relancer `checkCode(code, true)` à l'ouverture de l'album ou de Réglages si `packStatus === 'unavailable'` ; test « 404 puis 200 ».
4. Test e2e du bouton du son avec un faux `AudioContext` : son coupé, rechargement, Sardine, aucune source créée ; contre-épreuve avec le son activé.
5. `messages.boxFull` : ajouter « Débloque une photo dans l'album pour rejouer. » s'il reste une photo à débloquer ou si le pack n'est pas chargé ; sinon, texte actuel seul (R-53, CL-14).
6. Infos, « Le mémo » : « Tes marques restent affichées tant que la carte n'est pas retournée. »
7. `lockInput()` à la sortie des écrans par Retour (double toucher).
8. Commentaire de `render/hud.ts` : deux lignes de message.

**Corrections de la revue générale (points 2 à 8)** — 2026-12-20, codeur
- 2 : `align-content`/`justify-content: safe center` sur la bienvenue (paysage) et `.photo-plein` ; tests paysage à 900 caractères (bienvenue, légende) ; capture `14c-bienvenue-long.png` ouverte (haut visible : « Code accepté »).
- 3 : le code du lancement est gardé en mémoire (`launchCode`, jamais affiché ni journalisé) ; une seule nouvelle tentative `checkCode(code, true)` à l'ouverture de l'album ou de Réglages si le pack était indisponible ; effacé dès que le résultat n'est plus « indisponible ». Refus au rechargement : code oublié, sans erreur affichée (comme au lancement). Tests « 404 puis 200 » (album et Réglages, 2 requêtes exactement).
- 4 : 2 tests e2e avec faux `AudioContext` (son activé : sources > 0 ; coupé puis rechargé : 0).
- 5 : `boxFullMessage(photoLeft)` ; invitation ajoutée si une photo reste ou si le pack n'est pas chargé ; tests e2e adaptés et un test « toutes les photos débloquées → message seul » ; test unitaire.
- 6 : texte du mémo corrigé (test unitaire).
- 7 : `lockInput()` au Retour ; test du verrou immédiat (Infos, Réglages, album, Réglages depuis l'album) ; `attendreDeverrouille` ajouté dans `aide.ts` et utilisé dans `menu`, `pack`, `album` et `screens` après Retour.
- 8 : commentaire de `render/hud.ts`.
Écarts : texts et code des points 5 et 6 écrits avant leurs tests unitaires (déjà verts) ; les tests du point 4 passaient d'emblée (test seul, aucun code à changer). Non vérifié : `safe center` sur un vrai iPhone, son réel. : installer l'app **avant** d'entrer le code (R-103, stockage séparé de Safari).
