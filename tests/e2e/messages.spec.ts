import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { initialGame } from '../../src/logic/game';
import { decodePack, decryptPack, type MessageKind } from '../../src/ui/pack';
import { messages } from '../../src/ui/texts.fr';
import {
  attendre,
  CODE_TEST,
  idsWhere,
  lireSauvegarde,
  ouvrir,
  ouvrirAvecSauvegarde,
  roundForSeed,
  sauvegardeTexte,
  scenarioSuspense,
  scenarioVictoireSuspense,
  servirPack,
  surveillerErreurs,
  toucher,
} from './aide';

const SEED = 42;

/** Messages privés du pack de test (lus directement dans la fixture, jamais le vrai pack). */
async function messagesDuPack(genre: MessageKind): Promise<readonly string[]> {
  const octets = new Uint8Array(
    readFileSync(join(import.meta.dirname, '..', 'fixtures', 'pack-test.bin')),
  );
  const pack = decodePack(await decryptPack(octets, CODE_TEST));
  return pack.index.messages[genre] ?? [];
}

/** Ouvre une partie à horloge simulée : le temps ne passe plus qu'avec `runFor`. */
async function ouvrirHorlogeFigee(page: Page, seed: number): Promise<void> {
  await page.clock.install();
  await ouvrir(page, seed, true);
  await page.clock.pauseAt(Date.now() + 60_000);
}

async function preparerSuspense(page: Page, sardine: boolean, valeur?: 1 | 2 | 3) {
  const scenario = scenarioSuspense(sardine, valeur);
  await ouvrirHorlogeFigee(page, scenario.seed);
  await page.evaluate((ids) => {
    for (const id of ids) window.__sb?.flip(id);
  }, scenario.avant);
  return scenario;
}

/** Expression qui accepte exactement l'un des textes de la liste. */
const unDe = (liste: readonly string[]): RegExp =>
  new RegExp(`^(${liste.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`);

const message = (page: Page) => page.locator('.message');

test('R-90 suspense : message avant la carte, rien de dévoilé', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  const { cible, avant } = await preparerSuspense(page, false);
  const jetons = await page.locator('.gain strong').textContent();
  const total = await page.locator('.total strong').textContent();
  await page.clock.runFor(400); // fin de l'anti-rebond
  await toucher(page, cible);
  await expect(message(page)).toHaveText(unDe(messages.suspense));
  await expect(page.locator(`[data-id="${cible}"]`)).toHaveAttribute('data-state', 'hidden');
  await expect(page.locator('.gain strong')).toHaveText(jetons ?? '');
  await expect(page.locator('.total strong')).toHaveText(total ?? '');
  await expect(page.locator('.bandeau')).toHaveCount(0);
  await page.clock.runFor(100);
  await expect(page.locator(`[data-id="${cible}"]`)).toHaveAttribute('data-state', 'hidden');
  await page.clock.runFor(1000);
  await expect(page.locator(`[data-id="${cible}"]`)).toHaveAttribute('data-state', 'shown');
  await expect(page.locator('[data-state=shown]')).toHaveCount(avant.length + 1);
  expect(erreurs).toEqual([]);
});

test('R-90 CL-19 toucher ignoré pendant le suspense', async ({ page }) => {
  const { cible, avant } = await preparerSuspense(page, false);
  await page.clock.runFor(400);
  await toucher(page, cible);
  await expect(page.locator(`[data-id="${cible}"]`)).toHaveAttribute('data-state', 'hidden');
  const autre = await page
    .locator('[data-state=hidden]')
    .evaluateAll(
      (els, c) => els.map((e) => Number((e as HTMLElement).dataset.id)).find((i) => i !== c),
      cible,
    );
  if (autre === undefined) throw new Error('aucune autre carte');
  await page.locator(`[data-id="${autre}"]`).click({ force: true });
  await page.clock.runFor(2000);
  await expect(page.locator('[data-state=shown]')).toHaveCount(avant.length + 1);
  await expect(page.locator(`[data-id="${autre}"]`)).toHaveAttribute('data-state', 'hidden');
});

test('R-90 R-55 partie finie sauvegardée avant l’attente', async ({ page }) => {
  const { cible } = await preparerSuspense(page, true);
  await page.clock.runFor(400);
  await toucher(page, cible);
  await expect(message(page)).toHaveText(unDe(messages.suspense));
  // La défaite est déjà enregistrée, mais rien n'est dévoilé : ni Sardine ni bandeau.
  const sauvegarde = await lireSauvegarde(page);
  expect(sauvegarde?.history).toEqual([
    { outcome: 'LOST', cardsFlipped: expect.any(Number), level: 1 },
  ]);
  await expect(page.locator(`[data-id="${cible}"]`)).toHaveAttribute('data-state', 'hidden');
  await expect(page.locator('.surgit')).toHaveCount(0);
  expect(await page.evaluate(() => window.__sb?.phase())).toBe('flipping');
  await page.reload();
  await page.locator('.menu').waitFor();
  expect((await lireSauvegarde(page))?.history).toHaveLength(1);
});

test('R-90 suspense puis un 1 : le message de suspense disparaît', async ({ page }) => {
  const { cible } = await preparerSuspense(page, false, 1);
  await page.clock.runFor(400);
  await toucher(page, cible);
  await expect(message(page)).toHaveText(unDe(messages.suspense));
  await page.clock.runFor(1500);
  await expect(page.locator(`[data-id="${cible}"]`)).toHaveAttribute('data-state', 'shown');
  await expect(message(page)).toHaveText('');
});

test('R-90 R-55 victoire sous suspense : sauvegardée, rien de dévoilé avant la carte', async ({
  page,
}) => {
  const scenario = scenarioVictoireSuspense();
  await ouvrirHorlogeFigee(page, scenario.seed);
  await page.evaluate((ids) => {
    for (const id of ids) window.__sb?.flip(id);
  }, scenario.avant);
  await page.clock.runFor(400);
  await toucher(page, scenario.cible);
  await expect(message(page)).toHaveText(unDe(messages.suspense));
  expect((await lireSauvegarde(page))?.history).toEqual([
    { outcome: 'WON', cardsFlipped: expect.any(Number), level: 1 },
  ]);
  await expect(page.locator(`[data-id="${scenario.cible}"]`)).toHaveAttribute(
    'data-state',
    'hidden',
  );
  await expect(page.locator('.bandeau')).toHaveCount(0);
  await page.clock.runFor(1000);
  await expect(page.locator('.bandeau-gagne')).toBeVisible();
  await expect(message(page)).toHaveText(unDe(messages.won));
});

const LONG_94 =
  'Sardine te regarde avec ses grands yeux : elle sait que tu vas trouver la bonne carte ce soir.';
const LIMITE_55 = 'Sardine te regarde avec ses grands yeux ce soir, vas-y.';
const LIMITE_56 = 'Sardine te regarde avec ses grands yeux ce soir, vas-y !';

/** `large` : texte élargi d'environ 25 % (reproduit la police de repli plus large de la CI Linux). */
for (const large of [false, true]) {
  for (const [nom, texte, classeLong] of [
    ['94 caractères', LONG_94, true],
    ['55 caractères', LIMITE_55, false],
    ['56 caractères', LIMITE_56, true],
  ] as const) {
    test(`UI-60 message de ${nom}${large ? ' (police large)' : ''} : jamais coupé, plateau immobile, sans défilement`, async ({
      page,
    }) => {
      await ouvrir(page, SEED, true);
      expect(texte.length).toBe(Number.parseInt(nom, 10));
      if (large) {
        await page.addStyleTag({ content: '.message { letter-spacing: 0.12em !important; }' });
      }
      const plateau = page.locator('.board');
      const avant = await plateau.boundingBox();
      const hauteurVide = (await message(page).boundingBox())?.height ?? 0;
      // Passe par la vraie fonction de l'application (ajoute la classe `long`).
      await page.evaluate(async (t) => {
        const chemin = '/sardinebagarre/src/ui/render/hud.ts';
        const mod = (await import(/* @vite-ignore */ chemin)) as {
          writeMessage: (el: HTMLElement, texte: string) => void;
        };
        const m = document.querySelector<HTMLElement>('.message');
        if (m) mod.writeMessage(m, t);
      }, texte);
      await expect(message(page)).toHaveClass(classeLong ? /long/ : /^message$/);
      expect(await plateau.boundingBox()).toEqual(avant);
      const coupe = await message(page).evaluate((m) => {
        const r = document.createRange();
        r.selectNodeContents(m);
        const contenu = r.getBoundingClientRect();
        const cadre = m.getBoundingClientRect();
        return (
          m.scrollHeight > m.clientHeight + 1 ||
          m.scrollWidth > m.clientWidth + 1 ||
          contenu.bottom > cadre.bottom + 1
        );
      });
      expect(coupe).toBe(false);
      // Hauteur fixe réservée : elle ne change pas avec le texte.
      const hauteur = (await message(page).boundingBox())?.height ?? 0;
      expect(hauteur).toBe(hauteurVide);
      const defile = await page.evaluate(
        () => document.documentElement.scrollHeight > window.innerHeight + 1,
      );
      expect(defile).toBe(false);
      const bas = await page.locator('[data-action=quit]').boundingBox();
      const vue = page.viewportSize();
      expect((bas?.y ?? 0) + (bas?.height ?? 0)).toBeLessThanOrEqual(vue?.height ?? 0);
    });
  }
}

test('UI-60 victoire : message tiré dans la liste', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ouvrir(page, SEED, true);
  const multis = idsWhere(roundForSeed(SEED), (v) => v === 2 || v === 3);
  for (const id of multis) {
    await toucher(page, id);
    if (id !== multis[multis.length - 1]) await attendre(page, 'playing');
  }
  await expect(page.locator('.bandeau-gagne')).toBeVisible();
  await expect(message(page)).toHaveText(unDe(messages.won));
});

async function bandeauDeNiveau(
  page: Page,
  avecPack: boolean,
  issue: 'montee' | 'descente',
): Promise<string[]> {
  if (avecPack) await servirPack(page);
  const game = issue === 'montee' ? initialGame() : { ...initialGame(), level: 3 as const };
  await ouvrirAvecSauvegarde(
    page,
    SEED,
    sauvegardeTexte(game, avecPack ? { packCode: CODE_TEST } : {}),
  );
  if (avecPack) await expect(page.locator('img.menu-chien')).toBeVisible({ timeout: 30_000 });
  await page.locator('[data-action=play]').click();
  await page.locator('.board').waitFor();
  await page.locator('#app:not([data-verrou])').waitFor({ state: 'attached' });
  const round = roundForSeed(SEED, game);
  if (issue === 'montee') {
    const multis = idsWhere(round, (v) => v === 2 || v === 3);
    for (const id of multis) {
      await toucher(page, id);
      if (id !== multis[multis.length - 1]) await attendre(page, 'playing');
    }
  } else {
    const [sardine] = idsWhere(round, (v) => v === 'S');
    if (sardine === undefined) throw new Error('plateau');
    await toucher(page, sardine);
  }
  await attendre(page, 'waitingTap');
  await message(page).click();
  await page.locator('.bandeau-niveau').waitFor();
  return page.locator('.bandeau-niveau p').allTextContents();
}

for (const avecPack of [false, true]) {
  const etat = avecPack ? 'avec pack' : 'sans pack';

  test(`UI-60 montée de niveau ${etat} : numéro toujours affiché, message privé en plus`, async ({
    page,
  }) => {
    const lignes = await bandeauDeNiveau(page, avecPack, 'montee');
    expect(lignes[0]).toBe('Niveau 2 atteint !');
    expect(lignes).toContain(messages.bravo);
    if (avecPack) {
      expect(lignes).toHaveLength(3);
      expect(await messagesDuPack('levelUp')).toContain(lignes[1]);
    } else expect(lignes).toHaveLength(2);
  });

  test(`UI-60 descente de niveau ${etat} : numéro toujours affiché, message privé en plus`, async ({
    page,
  }) => {
    const lignes = await bandeauDeNiveau(page, avecPack, 'descente');
    expect(lignes[0]).toBe('Retour au niveau 1.');
    if (avecPack) {
      expect(lignes).toHaveLength(2);
      expect(await messagesDuPack('levelDown')).toContain(lignes[1]);
    } else expect(lignes).toHaveLength(1);
  });
}
