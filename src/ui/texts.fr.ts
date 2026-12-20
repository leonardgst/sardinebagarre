/** Tous les textes de l'interface (français). */
export const texts = {
  level: 'Niveau',
  roundCoins: 'Jetons de la partie',
  total: 'Total',
  memo: 'Mémo',
  quit: 'Quitter',
  close: 'Fermer',
  hiddenCard: 'Carte cachée',
  sardine: 'Sardine',
  board: 'Plateau',
  title: 'Sardinebagarre',
  yes: 'Oui',
  no: 'Non',
  album: 'Album',
  infos: 'Infos',
  settings: 'Réglages',
  leaveTable: 'Quitter la table',
  back: 'Retour',
  /** R-114 : album sans code secret. */
  albumNoCode: 'Entre le code secret de ta carte cadeau',
  toSettings: 'Réglages',
  lockedPhoto: 'Photo verrouillée',
} as const;

/** R-112 : confirmation d'achat. */
export function buyQuestion(price: number): string {
  return `Débloquer cette photo pour ${coinsLabel(price)} ?`;
}

/** R-112 : bouton grisé quand le solde est insuffisant. */
export function missingLabel(missing: number): string {
  return `Encore ${coinsLabel(missing)}`;
}

/** R-111 : bouton d'achat de la prochaine photo. */
export function unlockLabel(price: number): string {
  return `Débloquer (${price})`;
}

/** UI-04 : version de l'application (Réglages). */
export function versionLabel(version: string): string {
  return `Version ${version}`;
}

/** UI-01 : bouton du menu. */
export function playButtonLabel(level: number): string {
  return `Jouer au niveau ${level}`;
}

/** ADR-019 : question posée après chaque partie. */
export function playQuestion(level: number): string {
  return `Jouer au niveau ${level} ?`;
}

/** R-40 : confirmation de l'abandon. */
export function quitQuestion(payout: number): string {
  return payout === 0
    ? "Tu n'as encore trouvé aucun jeton. Quitter quand même ?"
    : `Si tu t'arrêtes maintenant, tu gagnes ${coinsLabel(payout)}. Tu t'arrêtes ?`;
}

/** R-67 : confirmation de « Quitter la table ». */
export const leaveTableQuestion = 'Quitter la table ? Tu repartiras du niveau 1.';

/** R-80 : nom parlé d'une marque du mémo. */
export const markNames = { S: 'Sardine', 1: '1', 2: '2', 3: '3' } as const;

/** Libellé du bouton de marque (« Marque Sardine », « Marque 1 »…). */
export function markButtonLabel(mark: 'S' | 1 | 2 | 3): string {
  return `Marque ${markNames[mark]}`;
}

/** Carte cachée, avec ses marques s'il y en a (UI-20, R-82). */
export function hiddenCardLabel(marks: readonly ('S' | 1 | 2 | 3)[]): string {
  if (marks.length === 0) return texts.hiddenCard;
  return `${texts.hiddenCard}, marques : ${marks.map((m) => markNames[m]).join(', ')}`;
}

export function cardLabel(value: number): string {
  return `Carte ${value}`;
}

function sardines(k: number): string {
  return `${k} ${k >= 2 ? 'Sardines' : 'Sardine'}`;
}

/** `index` : 0 à 4 (affiché de 1 à 5). */
export function rowHintLabel(index: number, sum: number, k: number): string {
  return `Ligne ${index + 1} : somme ${sum}, ${sardines(k)}`;
}

export function colHintLabel(index: number, sum: number, k: number): string {
  return `Colonne ${index + 1} : somme ${sum}, ${sardines(k)}`;
}

/** Symboles du mémo (R-80) et du décor. */
export const symbols = {
  marks: { S: 'S', 1: '1', 2: '2', 3: '3' },
  coin: '♣',
} as const;

/** UI-60 : « jeton » au singulier pour 0 et 1. */
export function coinsLabel(n: number): string {
  return `${n} ${n >= 2 ? 'jetons' : 'jeton'}`;
}

export const messages = {
  /** UI-60 : listes d'ambiance (tirage avec `rngs.decor`). */
  sardine: [
    "Wouf ! Sardine t'a tout pris. 0 jeton.",
    'Ouaf ! Sardine a trouvé ta cachette… 0 jeton.',
    'Sardine est passée par là : 0 jeton !',
  ],
  won: [
    'Gagné ! Tu as trouvé tous les 2 et les 3.',
    'Bravo, tu les as tous trouvés !',
    'Plateau terminé : bien joué !',
  ],
  /** R-90 : message affiché avant une carte risquée. */
  suspense: [
    'Tu es sûr(e) de toi ?!',
    'Sardine rôde peut-être par ici…',
    'Attention, ça sent le poisson…',
  ],
  wonBanner: 'Gagné !',
  tapToContinue: "Touche l'écran pour continuer.",
  boxFull: 'Ta boîte à jetons est pleine (50 000). Tu ne peux plus en gagner.',
  bravo: 'Bravo ! Tu peux gagner encore plus de jetons.',
  /** R-53, CL-14 : suite du message de la boîte pleine quand une photo reste à débloquer. */
  boxFullAlbum: "Débloque une photo dans l'album pour rejouer.",
} as const;

/** R-53 : boîte pleine ; on invite à l'album seulement s'il reste une photo à débloquer (ou si le pack n'est pas chargé). */
export function boxFullMessage(photoLeft: boolean): string {
  return photoLeft ? `${messages.boxFull} ${messages.boxFullAlbum}` : messages.boxFull;
}

/** Tire un message dans une liste avec le générateur de décor. */
export function pickMessage(list: readonly string[], rng: () => number): string {
  const item = list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  return item ?? '';
}

/** Première carte chiffrée (§10.6). */
export function firstCardMessage(value: number, payout: number): string {
  return `${value} ! Tu gagnes ${coinsLabel(payout)} !`;
}

/** 2 ou 3 retourné ensuite (§10.6). */
export function multiplierMessage(value: number, payout: number): string {
  return `×${value} ! Tu as maintenant ${coinsLabel(payout)} !`;
}

export function wonPayoutMessage(payout: number): string {
  return `Tu remportes ${coinsLabel(payout)} !`;
}

/** R-66 : messages de changement de niveau ; le « Bravo » une seule fois par session. */
export function levelChangeMessages(
  from: number,
  to: number,
  bravoSeen: boolean,
  extra: string | null = null,
): string[] {
  const more = extra === null ? [] : [extra]; // UI-60 : message privé du pack, en plus.
  if (to > from) {
    const up = `Niveau ${to} atteint !`;
    return bravoSeen ? [up, ...more] : [up, ...more, messages.bravo];
  }
  if (to < from) return [`Retour au niveau ${to}.`, ...more];
  return [];
}

/** UI-05 : écran de bienvenue. L'invitation reprend R-114. */
export const welcomeTexts = {
  title: 'Bienvenue',
  invite: texts.albumNoCode,
  later: 'Plus tard',
  start: 'Commencer',
} as const;

/** UI-04 : bouton du son (Réglages). */
export function soundLabel(on: boolean): string {
  return on ? 'Son : activé' : 'Son : coupé';
}

export type InfosPageKey = 'play' | 'tips' | 'memo';

/** UI-03 : les trois pages d'aide ; un paragraphe par puce. */
export const infosPages: Readonly<
  Record<InfosPageKey, { readonly title: string; readonly paragraphs: readonly string[] }>
> = {
  play: {
    title: 'Comment jouer',
    paragraphs: [
      'Retourne les cartes pour gagner des jetons. La première te donne sa valeur ; les suivantes multiplient ton gain par 1, 2 ou 3.',
      'Attention à Sardine ! Si tu la trouves, elle te prend tous les jetons de la partie. Ton total, lui, ne bouge pas.',
      'Trouve tous les 2 et les 3 pour gagner la partie.',
      'Tu préfères ne pas risquer ? Touche « Quitter » pour garder les jetons de la partie.',
    ],
  },
  tips: {
    title: 'Astuces',
    paragraphs: [
      "Au bout de chaque ligne et de chaque colonne, le grand nombre est la somme des cartes. À côté de la tête de chien, c'est le nombre de Sardines.",
      '0 Sardine ? Tu peux tout retourner sans risque.',
      "Si la somme et le nombre de Sardines font 5 ensemble, il n'y a que des 1 et des Sardines : rien d'intéressant à y gagner.",
      'Si tu perds ou si tu quittes après avoir retourné peu de cartes, tu peux redescendre de niveau. Les 1 comptent aussi.',
      'Pour atteindre le niveau 8 : cinq parties de suite sans perdre, avec au moins 8 cartes retournées à chaque fois, la dernière au niveau 5 ou plus.',
    ],
  },
  memo: {
    title: 'Le mémo',
    paragraphs: [
      "Touche « Mémo », puis une carte, et note ce qu'elle cache peut-être : S pour Sardine, 1, 2 ou 3.",
      "Touche encore une marque pour l'effacer.",
      "Touche « Fermer » pour recommencer à retourner des cartes. Tes marques restent affichées tant que la carte n'est pas retournée.",
    ],
  },
};

/** Ordre des onglets d'Infos. */
export const infosOrder: readonly InfosPageKey[] = ['play', 'tips', 'memo'];

/** UI-04, R-124 : section « Code secret » des Réglages. */
export const packTexts = {
  label: 'Code secret de ta carte cadeau',
  submit: 'Valider',
  checking: 'Vérification…',
  accepted: 'Code accepté',
  change: 'Changer le code',
  wrong: 'Ce code ne marche pas. Vérifie ta carte !',
  unavailable: 'Les photos ne sont pas encore disponibles. Réessaie plus tard.',
  empty: 'Écris le code de ta carte cadeau.',
} as const;
