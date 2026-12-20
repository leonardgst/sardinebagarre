import { describe, expect, it } from 'vitest';
import {
  boxFullMessage,
  buyQuestion,
  coinsLabel,
  infosPages,
  levelChangeMessages,
  messages,
  missingLabel,
  pickMessage,
  unlockLabel,
} from '../../src/ui/texts.fr';

describe('texts', () => {
  it('UI-06 textes de l album', () => {
    expect(buyQuestion(100)).toBe('Débloquer cette photo pour 100 jetons ?');
    expect(buyQuestion(1)).toBe('Débloquer cette photo pour 1 jeton ?');
    expect(missingLabel(1)).toBe('Encore 1 jeton');
    expect(missingLabel(50)).toBe('Encore 50 jetons');
    expect(unlockLabel(100)).toBe('Débloquer (100)');
  });

  it('UI-60 pluriel de jeton', () => {
    expect([0, 1, 2, 50000].map(coinsLabel)).toEqual([
      '0 jeton',
      '1 jeton',
      '2 jetons',
      '50000 jetons',
    ]);
  });

  it('R-66 montée de niveau, avec et sans Bravo', () => {
    expect(levelChangeMessages(1, 2, false)).toEqual([
      'Niveau 2 atteint !',
      'Bravo ! Tu peux gagner encore plus de jetons.',
    ]);
    expect(levelChangeMessages(1, 2, true)).toEqual(['Niveau 2 atteint !']);
  });

  it('R-66 descente de niveau', () => {
    expect(levelChangeMessages(4, 2, false)).toEqual(['Retour au niveau 2.']);
  });

  it('R-66 niveau identique : aucun message', () => {
    expect(levelChangeMessages(3, 3, false)).toEqual([]);
  });

  it('UI-60 tirage dans la liste sardine', () => {
    const list = messages.sardine;
    expect(pickMessage(list, () => 0)).toBe(list[0]);
    expect(pickMessage(list, () => 0.99)).toBe(list[list.length - 1]);
  });

  it("UI-60 montée et descente : le numéro du niveau reste, le message privé s'ajoute", () => {
    expect(levelChangeMessages(1, 2, true, 'Hop !')).toEqual(['Niveau 2 atteint !', 'Hop !']);
    expect(levelChangeMessages(1, 2, false, 'Hop !')).toEqual([
      'Niveau 2 atteint !',
      'Hop !',
      messages.bravo,
    ]);
    expect(levelChangeMessages(4, 2, false, 'Zut')).toEqual(['Retour au niveau 2.', 'Zut']);
    expect(levelChangeMessages(3, 3, false, 'Rien')).toEqual([]);
  });

  it('UI-60 R-90 listes publiques : 3 messages de victoire, suspense par défaut', () => {
    expect(messages.won).toHaveLength(3);
    expect(messages.suspense).toContain('Tu es sûr(e) de toi ?!');
  });

  it("R-53 CL-14 boîte pleine : l'invitation à l'album seulement s'il reste une photo", () => {
    expect(boxFullMessage(true)).toBe(
      "Ta boîte à jetons est pleine (50 000). Tu ne peux plus en gagner. Débloque une photo dans l'album pour rejouer.",
    );
    expect(boxFullMessage(false)).toBe(messages.boxFull);
  });

  it('UI-03 le mémo : les marques restent tant que la carte n’est pas retournée', () => {
    expect(infosPages.memo.paragraphs[2]).toContain(
      "Tes marques restent affichées tant que la carte n'est pas retournée.",
    );
  });
});
