# ADR-020 — Bienvenue, messages d'ambiance et tête de Sardine sur le menu

- **Statut** : acceptée pour la tête sur le menu ; proposée pour le reste (à confirmer par l'humain à la recette de la version candidate)
- **Date** : 2026-12-20
- **Décideur** : l'humain (proposé par Opus)

## Contexte
UI-05, UI-60 et R-90 ne disent pas quand l'accueil est considéré comme vu, comment un message privé cohabite avec le numéro du niveau, ni combien de temps dure le suspense. UI-01 ne parlait pas de la tête de Sardine.

## Décision
- **Tête sur le menu (UI-01)** : photo ronde du pack au-dessus du titre quand le pack est chargé, tête dessinée sinon. Si le pack se charge pendant que le menu est affiché, seule la tête est remplacée.
- **Bienvenue (UI-05)** : affichée au lancement tant que `welcomeSeen` est faux. « Plus tard » et « Commencer » mettent `welcomeSeen` à vrai, sauvegardent et ouvrent le menu. Si l'app est fermée avant, l'écran revient au lancement suivant ; avec un code déjà accepté, il montre directement le message du pack.
- **Victoire et Sardine (UI-60)** : un message tiré dans la liste publique complétée par celle du pack.
- **Montée et descente de niveau (UI-60)** : la ligne avec le numéro du niveau reste toujours affichée. Si le pack a des messages pour ce cas, l'un d'eux est ajouté sur une ligne de plus, et le bandeau dure 2 s au lieu de 1,2 s.
- **Suspense (R-90)** : message et petit jingle, puis 700 ms d'attente avant le retournement. Les entrées sont bloquées (CL-19). La partie est finalisée avant l'attente (R-55), mais le bandeau de jetons et les messages de résultat ne changent qu'après, pour ne rien dévoiler.

## Conséquences
- Une personne qui a déjà saisi son code verra l'écran de bienvenue une fois après la mise à jour.
- Les parties sont un peu plus lentes quand le risque est élevé.

## Références
UI-01, UI-05, UI-43, UI-60, R-55, R-90, R-101, R-124, R-126 ; T-019.
