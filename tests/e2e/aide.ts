import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { initialGame, startRound } from '../../src/logic/game';
import { flip, isSuspense } from '../../src/logic/round';
import { initialSave, serialize } from '../../src/logic/save';
import type { GameState, RoundState, SaveData } from '../../src/logic/types';
import { createRngs } from '../../src/ui/seed';
import { SAVE_KEY } from '../../src/ui/storage';

/** Partie attendue pour une graine (et un état de jeu) : même calcul que l'application. */
export function roundForSeed(seed: number, game: GameState = initialGame()): RoundState {
  const started = startRound(game, createRngs(seed).board);
  if (!started) throw new Error('partie non démarrée');
  return started.round;
}

export function idsWhere(round: RoundState, keep: (v: string | number) => boolean): number[] {
  return round.board.cells.flatMap((v, id) => (keep(v) ? [id] : []));
}

/** Ouvre l'application en mode développement sur le menu. */
export async function ouvrirMenu(page: Page, seed: number, debug = false): Promise<void> {
  await page.goto(`./?seed=${seed}${debug ? '&debug=1' : ''}`);
  await page.locator('.menu').waitFor();
}

/** Ouvre l'application, passe par le menu (« Jouer ») et attend le plateau. */
export async function ouvrir(page: Page, seed: number, debug = false): Promise<void> {
  await ouvrirMenu(page, seed, debug);
  await page.locator('[data-action=play]').click();
  await page.locator('.board').waitFor();
  await page.locator('#app:not([data-verrou])').waitFor({ state: 'attached' });
}

/** Répond au dialogue Oui/Non ouvert. */
export async function repondre(page: Page, reponse: 'yes' | 'no'): Promise<void> {
  await page.locator('#app:not([data-verrou])').waitFor({ state: 'attached' });
  await page.locator(`[role=dialog] [data-action=${reponse}]`).click();
  await page.locator('#app:not([data-verrou])').waitFor({ state: 'attached' });
}

/** Attend la fin du verrou anti-rebond (après Retour, un dialogue, etc.). */
export const attendreDeverrouille = (page: Page) =>
  page.locator('#app:not([data-verrou])').waitFor({ state: 'attached' });

export const attendre = (page: Page, phase: string) =>
  page.waitForFunction((p) => window.__sb?.phase() === p, phase);

export async function toucher(page: Page, id: number): Promise<void> {
  await page.locator(`[data-id="${id}"]`).click();
}

/** Ouvre ou ferme le mémo (même bouton) et attend la fin du verrou anti-rebond. */
export async function basculerMemo(page: Page): Promise<void> {
  await page.locator('[data-action=memo]').click();
  await page.locator('#app:not([data-verrou])').waitFor({ state: 'attached' });
}

export const memoState = (page: Page) => page.evaluate(() => window.__sb?.memo());

/** Erreurs de page non interceptées (à vérifier vides en fin de test). */
export function surveillerErreurs(page: Page): string[] {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(String(e)));
  return erreurs;
}

/** Ouvre l'application, écrit `texte` dans `localStorage` puis recharge (une seule écriture). */
export async function ouvrirAvecSauvegarde(
  page: Page,
  seed: number,
  texte: string,
  debug = true,
  passerLaBienvenue = false,
): Promise<void> {
  await ouvrirMenu(page, seed, debug);
  await page.evaluate(
    ([k, v]) => localStorage.setItem(k as string, v as string),
    [SAVE_KEY, texte],
  );
  await page.reload();
  await page.locator('.menu').waitFor();
  // Une sauvegarde illisible perd `welcomeSeen` : la bienvenue revient, à passer sur demande.
  if (passerLaBienvenue) await passerBienvenue(page);
}

/** Passe la bienvenue (« Plus tard ») et attend la fin du verrou anti-rebond du menu. */
export async function passerBienvenue(page: Page): Promise<void> {
  await page.locator('[data-action=later]').click();
  await page.locator('.menu').waitFor();
  await page.locator('#app:not([data-verrou])').waitFor({ state: 'attached' });
}

/** Sauvegarde brute lue dans la page (`null` si la clé est absente). */
export const lireSauvegarde = (page: Page) =>
  page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k) ?? 'null') as Record<string, unknown> | null,
    SAVE_KEY,
  );

/** Texte de sauvegarde pour un état de jeu donné (partie neuve pour le reste). */
export function sauvegardeTexte(
  game: Partial<GameState>,
  reste: Partial<Omit<SaveData, 'game'>> = {},
): string {
  const base = initialSave();
  return serialize({ ...base, welcomeSeen: true, ...reste, game: { ...base.game, ...game } });
}

const FIXTURE_PACK = join(import.meta.dirname, '..', 'fixtures', 'pack-test.bin');

/** Code du pack de test (jamais un vrai code). */
export const CODE_TEST = 'test-test-test-test';

/**
 * Sert `pack/pack.bin` : la fixture de test, ou une réponse 404.
 * Renvoie un compteur du nombre de requêtes reçues.
 */
export async function servirPack(
  page: Page,
  mode: 'fixture' | '404' = 'fixture',
): Promise<{ readonly count: number }> {
  const compteur = { count: 0 };
  await page.route('**/pack/pack.bin', async (route) => {
    compteur.count += 1;
    if (mode === '404') await route.fulfill({ status: 404, body: 'absent' });
    else await route.fulfill({ status: 200, body: readFileSync(FIXTURE_PACK) });
  });
  return compteur;
}

/** Ouvre Réglages depuis le menu. */
export async function ouvrirReglages(page: Page): Promise<void> {
  await page.locator('[data-action=settings]').click();
  await page.locator('.ecran').waitFor();
}

export interface ScenarioSuspense {
  readonly seed: number;
  /** Carte à toucher : le suspense (R-90) se déclenche sur elle. */
  readonly cible: number;
  /** Cartes à retourner d'abord (raccourci de débogage) pour réunir les conditions de R-90. */
  readonly avant: readonly number[];
}

/**
 * Cherche une graine et une carte pour lesquelles `isSuspense` est vrai après avoir retourné
 * (par le raccourci de débogage) les cartes chiffrées de la ligne de la cible.
 * `sardine` : la cible est (ou n'est pas) la Sardine. La partie reste en cours.
 * `valeur` : valeur exigée de la cible, qui ne doit pas être la première carte retournée.
 */
export function scenarioSuspense(sardine: boolean, valeur?: 1 | 2 | 3): ScenarioSuspense {
  for (let seed = 1; seed < 2000; seed++) {
    const round = roundForSeed(seed);
    for (let cible = 0; cible < 25; cible++) {
      const estSardine = round.board.cells[cible] === 'S';
      if (estSardine !== sardine) continue;
      if (valeur !== undefined && round.board.cells[cible] !== valeur) continue;
      const ligne = Math.floor(cible / 5);
      const avant = idsWhere(round, (v) => v !== 'S').filter(
        (id) => Math.floor(id / 5) === ligne && id !== cible,
      );
      let etat = round;
      for (const id of avant) etat = flip(etat, id);
      if (valeur !== undefined && etat.cardsFlipped === 0) continue;
      if (etat.status === 'PLAYING' && isSuspense(etat, cible)) return { seed, cible, avant };
    }
  }
  throw new Error('aucun scénario de suspense trouvé');
}

/**
 * Cherche une graine où la dernière carte à retourner (un 2 ou un 3) déclenche le suspense :
 * tout le reste est retourné d'avance (hors Sardines), et la touche gagne la partie.
 */
export function scenarioVictoireSuspense(): ScenarioSuspense {
  for (let seed = 1; seed < 2000; seed++) {
    const round = roundForSeed(seed);
    for (const cible of idsWhere(round, (v) => v === 2 || v === 3)) {
      const avant = idsWhere(round, (v) => v !== 'S').filter((id) => id !== cible);
      let etat = round;
      for (const id of avant) etat = flip(etat, id);
      if (
        etat.status === 'PLAYING' &&
        isSuspense(etat, cible) &&
        flip(etat, cible).status === 'WON'
      )
        return { seed, cible, avant };
    }
  }
  throw new Error('aucun scénario de victoire sous suspense trouvé');
}
