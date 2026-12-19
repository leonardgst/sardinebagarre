import { expect, type Page, test } from '@playwright/test';
import type { GameState } from '../../src/logic/types';
import { formatCoins } from '../../src/ui/format';
import { messages, packTexts, texts } from '../../src/ui/texts.fr';
import {
  attendre,
  CODE_TEST,
  lireSauvegarde,
  ouvrirAvecSauvegarde,
  ouvrirReglages,
  sauvegardeTexte,
  servirPack,
} from './aide';

const SEED = 42;
const LEGENDE_1 = 'Photo de test rouge';

interface Options {
  readonly code?: boolean;
  readonly pack?: 'fixture' | '404';
}

/** Ouvre l'application avec une sauvegarde, puis l'album. */
async function ouvrirAlbum(
  page: Page,
  game: Partial<GameState>,
  { code = true, pack = 'fixture' }: Options = {},
): Promise<void> {
  await servirPack(page, pack);
  await ouvrirAvecSauvegarde(
    page,
    SEED,
    sauvegardeTexte(game, code ? { packCode: CODE_TEST } : {}),
  );
  await page.locator('[data-action=album]').click();
  await page.locator('.album').waitFor();
}

async function grillePrete(page: Page): Promise<void> {
  await page.locator('.album-grille').waitFor({ timeout: 30_000 });
}

const attendreVerrou = (page: Page) =>
  page.locator('#app:not([data-verrou])').waitFor({ state: 'attached' });

async function acheter(page: Page): Promise<void> {
  await attendreVerrou(page);
  await page.locator('[data-action=buy]').click();
  await attendreVerrou(page);
  await page.locator('[role=dialog] [data-action=yes]').click();
}

async function finAnimation(page: Page): Promise<void> {
  await expect(page.locator('.debloque')).toHaveCount(0);
  await attendreVerrou(page);
}

const total = (page: Page) => page.locator('.album-total strong');

test('R-114 album sans code : invitation et lien Réglages', async ({ page }) => {
  await ouvrirAlbum(page, {}, { code: false });
  await expect(page.locator('.album-note')).toHaveText(texts.albumNoCode);
  await expect(page.locator('.album-grille')).toHaveCount(0);
  await page.locator('[data-action=settings]').click();
  await expect(page.locator('.code-secret')).toBeVisible();
});

test('R-126 album, pack indisponible : message indisponible', async ({ page }) => {
  await ouvrirAlbum(page, {}, { pack: '404' });
  await expect(page.locator('.album-note')).toHaveText(packTexts.unavailable, {
    timeout: 30_000,
  });
  await expect(page.locator('.album-grille')).toHaveCount(0);
});

test('R-124 album ouvert pendant le chargement : redessiné après déchiffrement', async ({
  page,
}) => {
  await servirPack(page);
  let liberer: () => void = () => {};
  const barriere = new Promise<void>((resolve) => {
    liberer = resolve;
  });
  await page.route('**/pack/pack.bin', async (route) => {
    await barriere;
    await route.fallback();
  });
  await ouvrirAvecSauvegarde(page, SEED, sauvegardeTexte({}, { packCode: CODE_TEST }));
  await page.locator('[data-action=album]').click();
  await expect(page.locator('.album-note')).toHaveText(packTexts.checking);
  liberer();
  await grillePrete(page);
  await expect(page.locator('.album-cadre')).toHaveCount(3);
});

test('R-110 R-111 grille dans l ordre du pack, suivantes sans aperçu', async ({ page }) => {
  await ouvrirAlbum(page, { coins: 50 });
  await grillePrete(page);
  await expect(page.locator('.album-cadre')).toHaveCount(3);
  await expect(page.locator('[data-photo=p01]')).toHaveClass(/album-next/);
  await expect(page.locator('[data-photo=p01] .album-prix')).toHaveText('100');
  await expect(page.locator('[data-photo=p02]')).toHaveClass(/album-locked/);
  await expect(page.locator('[data-photo=p02] .album-prix')).toHaveText('200');
  await expect(page.locator('[data-photo=p03] .album-prix')).toHaveText('250');
  await expect(page.locator('.album-grille img')).toHaveCount(0);
  const html = await page.locator('.album-grille').innerHTML();
  expect(html).not.toContain('blob:');
});

test('R-112 solde insuffisant : bouton grisé « Encore 50 jetons »', async ({ page }) => {
  await ouvrirAlbum(page, { coins: 50 });
  await grillePrete(page);
  const bouton = page.locator('[data-action=buy]');
  await expect(bouton).toBeDisabled();
  await expect(bouton).toHaveText('Encore 50 jetons');
  await bouton.click({ force: true });
  await expect(page.locator('[role=dialog]')).toHaveCount(0);
  await attendre(page, 'screen');
});

test('R-112 accord : « Encore 1 jeton »', async ({ page }) => {
  await ouvrirAlbum(page, { coins: 99 });
  await grillePrete(page);
  await expect(page.locator('[data-action=buy]')).toHaveText('Encore 1 jeton');
});

test('R-112 acheter : confirmation, débit, photo ajoutée, sauvegardée', async ({ page }) => {
  await ouvrirAlbum(page, { coins: 150 });
  await grillePrete(page);
  await attendreVerrou(page);
  await page.locator('[data-action=buy]').click();
  await expect(page.locator('[role=dialog]')).toContainText(
    'Débloquer cette photo pour 100 jetons ?',
  );
  await attendreVerrou(page);
  await page.locator('[role=dialog] [data-action=yes]').click();
  await expect(total(page)).toHaveText('00050');
  await expect(page.locator(`[data-photo=p01] img[alt="${LEGENDE_1}"]`)).toBeVisible();
  await expect(page.locator('[data-photo=p02]')).toHaveClass(/album-next/);
  const save = await lireSauvegarde(page);
  expect(save?.coins).toBe(50);
  expect(save?.album).toEqual(['p01']);
});

test('R-112 acheter au prix exact', async ({ page }) => {
  await ouvrirAlbum(page, { coins: 100 });
  await grillePrete(page);
  await acheter(page);
  await expect(total(page)).toHaveText('00000');
  expect((await lireSauvegarde(page))?.album).toEqual(['p01']);
});

test('R-112 Non : rien ne change', async ({ page }) => {
  await ouvrirAlbum(page, { coins: 150 });
  await grillePrete(page);
  await attendreVerrou(page);
  await page.locator('[data-action=buy]').click();
  await attendreVerrou(page);
  await page.locator('[role=dialog] [data-action=no]').click();
  await expect(total(page)).toHaveText('00150');
  expect((await page.evaluate(() => window.__sb?.game()))?.album).toEqual([]);
  await attendre(page, 'screen');
  await expect(page.locator('[data-photo=p01]')).toHaveClass(/album-next/);
});

test('R-112 R-100 achat sauvegardé avant l animation', async ({ page }) => {
  await ouvrirAlbum(page, { coins: 150 });
  await grillePrete(page);
  await attendreVerrou(page);
  await page.locator('[data-action=buy]').click();
  await attendreVerrou(page);
  await page.locator('[role=dialog] [data-action=yes]').click();
  await expect(page.locator('.debloque')).toHaveCount(1);
  expect((await lireSauvegarde(page))?.album).toEqual(['p01']);
});

test('R-113 débloquée pour toujours : présente après rechargement', async ({ page }) => {
  await ouvrirAlbum(page, { coins: 150 });
  await grillePrete(page);
  await acheter(page);
  await finAnimation(page);
  await page.reload();
  await page.locator('.menu').waitFor();
  await page.locator('[data-action=album]').click();
  await grillePrete(page);
  await expect(page.locator(`[data-photo=p01] img[alt="${LEGENDE_1}"]`)).toBeVisible();
  await expect(total(page)).toHaveText('00050');
});

test('R-111 album complet : 3 vignettes, aucun bouton Débloquer', async ({ page }) => {
  await ouvrirAlbum(page, { album: ['p01', 'p02', 'p03'] });
  await grillePrete(page);
  await expect(page.locator('.album-grille img')).toHaveCount(3);
  await expect(page.locator('[data-action=buy]')).toHaveCount(0);
});

test('R-111 identifiants inconnus ignorés', async ({ page }) => {
  await ouvrirAlbum(page, { album: ['p99'], coins: 0 });
  await grillePrete(page);
  await expect(page.locator('[data-photo=p01]')).toHaveClass(/album-next/);
  await expect(page.locator('.album-grille img')).toHaveCount(0);
});

test('R-113 plein écran : image, légende, Fermer', async ({ page }) => {
  await ouvrirAlbum(page, { album: ['p01'] });
  await grillePrete(page);
  await attendreVerrou(page);
  await page.locator('[data-photo=p01] .album-vignette').click();
  await attendre(page, 'photo');
  await expect(page.locator('.photo-plein img')).toBeVisible();
  await expect(page.locator('.photo-legende')).toHaveText(LEGENDE_1);
  await attendreVerrou(page);
  await page.locator('[data-action=close-photo]').click();
  await attendre(page, 'screen');
  await expect(page.locator('.album-grille')).toBeVisible();
});

test('R-113 plein écran : toucher ailleurs ferme', async ({ page }) => {
  await ouvrirAlbum(page, { album: ['p01'] });
  await grillePrete(page);
  await attendreVerrou(page);
  await page.locator('[data-photo=p01] .album-vignette').click();
  await attendre(page, 'photo');
  await attendreVerrou(page);
  await page.locator('.photo-plein').click({ position: { x: 5, y: 5 } });
  await attendre(page, 'screen');
});

test('CL-19 entrées bloquées pendant l animation de déblocage', async ({ page }) => {
  await ouvrirAlbum(page, { coins: 150 });
  await grillePrete(page);
  await acheter(page);
  await page.locator('[data-action=back]').click({ force: true });
  await expect(page.locator('.album')).toBeVisible();
  await finAnimation(page);
  await expect(page.locator('.album')).toBeVisible();
  await page.locator('[data-action=back]').click();
  await attendre(page, 'menu');
});

test('R-53 CL-14 boîte pleine : achat, retour, plus de message, Jouer fonctionne', async ({
  page,
}) => {
  await ouvrirAlbum(page, { coins: 50000 });
  await page.locator('[data-action=back]').click();
  await expect(page.locator('.menu-message')).toHaveText(messages.boxFull);
  await page.locator('[data-action=album]').click();
  await grillePrete(page);
  await acheter(page);
  await finAnimation(page);
  await page.locator('[data-action=back]').click();
  await attendre(page, 'menu');
  await expect(page.locator('.menu-message')).toHaveText('');
  await expect(page.locator('.menu-total strong')).toHaveText(formatCoins(49900));
  await attendreVerrou(page);
  await page.locator('[data-action=play]').click();
  await expect(page.locator('.board')).toBeVisible();
});

test('R-53 boîte pleine : le message reste au retour d un écran', async ({ page }) => {
  await servirPack(page);
  await ouvrirAvecSauvegarde(page, SEED, sauvegardeTexte({ coins: 50000 }));
  await expect(page.locator('.menu-message')).toHaveText(messages.boxFull);
  await ouvrirReglages(page);
  await page.locator('[data-action=back]').click();
  await expect(page.locator('.menu-message')).toHaveText(messages.boxFull);
});
