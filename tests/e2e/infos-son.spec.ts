import { expect, type Page, test } from '@playwright/test';
import { initialGame } from '../../src/logic/game';
import { initialSave, serialize } from '../../src/logic/save';
import { infosPages, soundLabel } from '../../src/ui/texts.fr';
import {
  attendre,
  CODE_TEST,
  idsWhere,
  lireSauvegarde,
  ouvrirAvecSauvegarde,
  ouvrirMenu,
  ouvrirReglages,
  roundForSeed,
  sauvegardeTexte,
  surveillerErreurs,
  toucher,
} from './aide';

const SEED = 42;
const CLES = ['play', 'tips', 'memo'] as const;

async function ouvrirInfos(page: Page): Promise<void> {
  await ouvrirMenu(page, SEED, true);
  await page.locator('[data-action=infos]').click();
  await page.locator('.infos').waitFor();
}

const paragraphes = (page: Page) => page.locator('.infos-page p');

test('UI-03 Infos s’ouvre sur Comment jouer', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrirInfos(page);
  await expect(page.locator('.ecran h2')).toHaveText('Infos');
  await expect(page.locator('.infos-page h3')).toHaveText('Comment jouer');
  await expect(paragraphes(page)).toHaveText(infosPages.play.paragraphs);
  await expect(paragraphes(page)).toHaveCount(4);
  await expect(page.locator('[aria-current=page]')).toHaveCount(1);
  await expect(page.locator('[data-action=infos-play]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.infos')).not.toContainText('Bientôt');
  expect(erreurs).toEqual([]);
});

test('UI-03 les trois pages s’affichent, Retour → menu', async ({ page }) => {
  await ouvrirInfos(page);
  const attendus = { play: 4, tips: 5, memo: 3 } as const;
  for (const cle of CLES) {
    await page.locator(`[data-action=infos-${cle}]`).click();
    await expect(page.locator('.infos-page h3')).toHaveText(infosPages[cle].title);
    await expect(paragraphes(page)).toHaveText(infosPages[cle].paragraphs);
    await expect(paragraphes(page)).toHaveCount(attendus[cle]);
    await expect(page.locator(`[data-action=infos-${cle}]`)).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.locator('[aria-current=page]')).toHaveCount(1);
    // On reste sur le même écran.
    await expect(page.locator('.infos')).toHaveCount(1);
    expect(await page.evaluate(() => window.__sb?.phase())).toBe('screen');
  }
  await page.getByRole('button', { name: 'Retour' }).click();
  await attendre(page, 'menu');
  await expect(page.locator('.menu h1')).toBeVisible();
});

test('UI-03 aucune page ne déborde : défilement vertical permis, Retour atteignable', async ({
  page,
}) => {
  await ouvrirInfos(page);
  for (const cle of CLES) {
    await page.locator(`[data-action=infos-${cle}]`).click();
    await expect(page.locator('.infos-page h3')).toHaveText(infosPages[cle].title);
    const mesures = await page.evaluate(() => {
      const ecran = document.querySelector('.infos') as HTMLElement;
      return {
        debordeX: ecran.scrollWidth > ecran.clientWidth + 1,
        pageX: document.documentElement.scrollWidth > window.innerWidth + 1,
        overflowY: getComputedStyle(ecran).overflowY,
      };
    });
    expect(mesures.debordeX).toBe(false);
    expect(mesures.pageX).toBe(false);
    expect(mesures.overflowY).toBe('auto');
    const retour = page.locator('[data-action=back]');
    await retour.scrollIntoViewIfNeeded();
    await expect(retour).toBeInViewport({ ratio: 0.95 }); // arrondis de sous-pixel
    // Aucun onglet ni texte ne sort de l'écran sur les côtés.
    const largeur = page.viewportSize()?.width ?? 0;
    for (const boite of await page
      .locator('.infos-onglets button, .infos-puce')
      .evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect();
          return { gauche: r.left, droite: r.right };
        }),
      )) {
      expect(boite.gauche).toBeGreaterThanOrEqual(0);
      expect(boite.droite).toBeLessThanOrEqual(largeur);
    }
  }
});

test('UI-04 Réglages : bouton du son activé par défaut', async ({ page }) => {
  await ouvrirMenu(page, SEED, true);
  await ouvrirReglages(page);
  const bouton = page.locator('[data-action=toggle-sound]');
  await expect(bouton).toHaveText(soundLabel(true));
  await expect(bouton).toHaveAttribute('aria-pressed', 'true');
});

test('UI-04 son coupé : sauvegardé et gardé après rechargement', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await ouvrirMenu(page, SEED, true);
  await ouvrirReglages(page);
  const avant = (await lireSauvegarde(page)) as { settings?: { reducedMotion?: unknown } } | null;
  await page.locator('[data-action=toggle-sound]').click();
  const bouton = page.locator('[data-action=toggle-sound]');
  await expect(bouton).toHaveText(soundLabel(false));
  await expect(bouton).toHaveAttribute('aria-pressed', 'false');
  const sauvegarde = (await lireSauvegarde(page)) as {
    settings: { sound: boolean; reducedMotion: unknown };
  } | null;
  expect(sauvegarde?.settings.sound).toBe(false);
  expect(sauvegarde?.settings.reducedMotion).toEqual(avant?.settings?.reducedMotion ?? null);
  await page.reload();
  await page.locator('.menu').waitFor();
  await ouvrirReglages(page);
  await expect(page.locator('[data-action=toggle-sound]')).toHaveText(soundLabel(false));
  // On peut le rallumer.
  await page.locator('[data-action=toggle-sound]').click();
  await expect(page.locator('[data-action=toggle-sound]')).toHaveText(soundLabel(true));
  expect(((await lireSauvegarde(page)) as { settings: { sound: boolean } }).settings.sound).toBe(
    true,
  );
  expect(erreurs).toEqual([]);
});

test('UI-04 changer le son garde jetons, album, code et animations réduites', async ({ page }) => {
  const depart = JSON.parse(
    serialize({
      ...initialSave(),
      welcomeSeen: true,
      packCode: CODE_TEST,
      settings: { sound: true, reducedMotion: true },
      game: { ...initialGame(), level: 4, coins: 777, album: ['p01', 'p02'] },
    }),
  ) as Record<string, unknown>;
  await ouvrirAvecSauvegarde(page, SEED, JSON.stringify(depart));
  await ouvrirReglages(page);
  const avant = await lireSauvegarde(page);
  await page.locator('[data-action=toggle-sound]').click();
  await expect(page.locator('[data-action=toggle-sound]')).toHaveText(soundLabel(false));
  const apres = (await lireSauvegarde(page)) as Record<string, unknown>;
  const { settings: reglagesAvant, ...resteAvant } = (avant ?? {}) as Record<string, unknown>;
  const { settings: reglagesApres, ...resteApres } = apres;
  expect(resteApres).toEqual(resteAvant);
  expect(reglagesAvant).toEqual({ sound: true, reducedMotion: true });
  expect(reglagesApres).toEqual({ sound: false, reducedMotion: true });
});

test('UI-04 Réglages depuis l’album : le son ne vide pas le code en cours de saisie', async ({
  page,
}) => {
  await ouvrirAvecSauvegarde(page, SEED, sauvegardeTexte({}));
  await page.locator('[data-action=album]').click();
  await page.locator('.album').waitFor();
  await page.locator('.album [data-action=settings]').click();
  await page.locator('.ecran').waitFor();
  await page.locator('.code-champ').fill('abc-def');
  await page.locator('[data-action=toggle-sound]').click();
  await expect(page.locator('[data-action=toggle-sound]')).toHaveText(soundLabel(false));
  await expect(page.locator('.code-champ')).toHaveValue('abc-def');
  await page.locator('#app:not([data-verrou])').waitFor({ state: 'attached' });
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.locator('.album')).toBeVisible();
});

/** Faux AudioContext : compte les sources sonores créées (`window.__sources`). */
async function installerFauxAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __sources: number; AudioContext: unknown };
    w.__sources = 0;
    const noeud = () => {
      const param = () => ({
        value: 0,
        setValueAtTime: () => {},
        exponentialRampToValueAtTime: () => {},
      });
      const n: Record<string, unknown> = { connect: (x: unknown) => x, start() {}, stop() {} };
      n.frequency = param();
      n.gain = param();
      n.Q = param();
      return n;
    };
    class Faux {
      state = 'running';
      currentTime = 0;
      sampleRate = 8000;
      destination = {};
      resume = () => Promise.resolve();
      createBuffer = (_c: number, length: number) => ({
        getChannelData: () => new Float32Array(length),
      });
      createBufferSource = () => {
        w.__sources += 1;
        return noeud();
      };
      createOscillator = () => {
        w.__sources += 1;
        return noeud();
      };
      createBiquadFilter = noeud;
      createGain = noeud;
    }
    w.AudioContext = Faux;
  });
}

/** Choisit le son dans Réglages, recharge, perd sur Sardine ; renvoie le nombre de sources créées. */
async function sourcesApresSardine(page: Page, couper: boolean): Promise<number> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installerFauxAudio(page);
  await ouvrirMenu(page, SEED, true);
  if (couper) {
    await ouvrirReglages(page);
    await page.locator('[data-action=toggle-sound]').click();
    await expect(page.locator('[data-action=toggle-sound]')).toHaveText(soundLabel(false));
  }
  await page.reload();
  await page.locator('.menu').waitFor();
  await page.locator('#app:not([data-verrou])').waitFor({ state: 'attached' });
  await page.locator('[data-action=play]').click();
  await page.locator('.board').waitFor();
  await page.locator('#app:not([data-verrou])').waitFor({ state: 'attached' });
  const [sardine] = idsWhere(roundForSeed(SEED), (v) => v === 'S');
  if (sardine === undefined) throw new Error('plateau');
  await toucher(page, sardine);
  await attendre(page, 'waitingTap');
  return page.evaluate(() => (window as unknown as { __sources: number }).__sources);
}

test('UI-04 son activé : Sardine crée des sources sonores (contre-épreuve)', async ({ page }) => {
  expect(await sourcesApresSardine(page, false)).toBeGreaterThan(0);
});

test('UI-04 son coupé, après rechargement : Sardine ne crée aucune source sonore', async ({
  page,
}) => {
  expect(await sourcesApresSardine(page, true)).toBe(0);
});

test('UI-03 Retour verrouille aussitôt les touchers (Infos, Réglages, album) : double toucher', async ({
  page,
}) => {
  await ouvrirAvecSauvegarde(page, SEED, sauvegardeTexte({}));
  const retourVerrouille = () =>
    page.evaluate(() => {
      document.querySelector<HTMLElement>('[data-action=back]')?.click();
      return document.getElementById('app')?.dataset.verrou !== undefined;
    });
  const deverrouiller = () =>
    page.locator('#app:not([data-verrou])').waitFor({ state: 'attached' });
  for (const [ouvrir, ecran] of [
    ['infos', '.infos'],
    ['settings', '.ecran'],
    ['album', '.album'],
  ] as const) {
    await page.locator(`[data-action=${ouvrir}]`).click();
    await page.locator(ecran).waitFor();
    await deverrouiller();
    expect(await retourVerrouille()).toBe(true);
    await attendre(page, 'menu');
    await deverrouiller();
  }
  // Réglages ouvert depuis l'album : Retour ramène à l'album, verrouillé aussi.
  await page.locator('[data-action=album]').click();
  await page.locator('.album').waitFor();
  await deverrouiller();
  await page.locator('.album [data-action=settings]').click();
  await page.locator('.code-secret').waitFor();
  await deverrouiller();
  expect(await retourVerrouille()).toBe(true);
  await expect(page.locator('.album')).toBeVisible();
});
