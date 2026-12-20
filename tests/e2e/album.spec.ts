import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import type { GameState } from '../../src/logic/types';
import { formatCoins } from '../../src/ui/format';
import { boxFullMessage, messages, packTexts, texts } from '../../src/ui/texts.fr';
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
  // Horloge simulée : on clique après le verrou anti-rebond (350 ms) et avant la fin de
  // l'animation (600 ms), sans dépendre de la vitesse de la machine.
  await page.clock.install();
  await ouvrirAlbum(page, { coins: 150 });
  await grillePrete(page);
  await page.addStyleTag({ content: '.debloque { animation-duration: 600s !important; }' });
  await attendreVerrou(page);
  await page.locator('[data-action=buy]').click();
  await attendreVerrou(page);
  await page.clock.pauseAt(Date.now() + 5000);
  await page.locator('[role=dialog] [data-action=yes]').click();
  await page.clock.runFor(420);
  await expect(page.locator('#app')).not.toHaveAttribute('data-verrou', /.*/);
  await expect(page.locator('.debloque')).toHaveCount(1);
  await page.locator('[data-action=back]').click({ force: true });
  await expect(page.locator('.debloque')).toHaveCount(1);
  expect(await page.evaluate(() => window.__sb?.phase())).toBe('screen');
  await expect(page.locator('.album')).toBeVisible();
  await page.clock.runFor(400);
  await expect(page.locator('.debloque')).toHaveCount(0);
  await page.clock.runFor(400);
  await page.locator('[data-action=back]').click();
  await attendre(page, 'menu');
});

test('R-112 double toucher sur Oui : un seul achat', async ({ page }) => {
  await ouvrirAlbum(page, { coins: 1000 });
  await grillePrete(page);
  await attendreVerrou(page);
  await page.locator('[data-action=buy]').click();
  await attendreVerrou(page);
  await page.locator('[role=dialog] [data-action=yes]').dblclick();
  await finAnimation(page);
  const save = await lireSauvegarde(page);
  expect(save?.coins).toBe(900);
  expect(save?.album).toEqual(['p01']);
});

test('R-113 double toucher sur une vignette : reste en plein écran', async ({ page }) => {
  await ouvrirAlbum(page, { album: ['p01'] });
  await grillePrete(page);
  await attendreVerrou(page);
  await page.locator('[data-photo=p01] .album-vignette').dblclick();
  await attendre(page, 'photo');
  await expect(page.locator('.photo-plein')).toBeVisible();
});

test('R-113 double toucher sur Fermer : retour à l album sans réouverture', async ({ page }) => {
  await ouvrirAlbum(page, { album: ['p01'] });
  await grillePrete(page);
  await attendreVerrou(page);
  await page.locator('[data-photo=p01] .album-vignette').click();
  await attendre(page, 'photo');
  await attendreVerrou(page);
  await page.locator('[data-action=close-photo]').dblclick();
  await attendre(page, 'screen');
  await expect(page.locator('.photo-plein')).toHaveCount(0);
});

test('UI-06 le cadre de la prochaine photo ne déborde pas', async ({ page }) => {
  await ouvrirAlbum(page, { coins: 50 });
  await grillePrete(page);
  const mesure = await page.locator('.album-next').evaluate((el) => ({
    contenu: el.scrollHeight,
    cadre: el.clientHeight,
    largeurContenu: el.scrollWidth,
    largeurCadre: el.clientWidth,
  }));
  expect(mesure.contenu).toBeLessThanOrEqual(mesure.cadre);
  expect(mesure.largeurContenu).toBeLessThanOrEqual(mesure.largeurCadre);
});

test('UI-11 grille : 3 colonnes en portrait (iPhone, Mac), Retour atteignable', async ({
  page,
}) => {
  await ouvrirAlbum(page, { coins: 50 });
  await grillePrete(page);
  const vp = page.viewportSize();
  const paysage = (vp?.width ?? 0) > (vp?.height ?? 0) && (vp?.height ?? 0) <= 540;
  const colonnes = await page
    .locator('.album-grille')
    .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  expect(colonnes).toBe(paysage ? 5 : 3);
  await page.locator('[data-action=back]').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-action=back]')).toBeVisible();
});

test('R-114 Réglages ouvert depuis l album : Retour ramène à l album', async ({ page }) => {
  await ouvrirAlbum(page, {}, { code: false });
  await page.locator('[data-action=settings]').click();
  await expect(page.locator('.code-secret')).toBeVisible();
  await attendreVerrou(page);
  await page.locator('[data-action=back]').click();
  await expect(page.locator('.album-note')).toHaveText(texts.albumNoCode);
  await attendreVerrou(page);
  await page.locator('[data-action=back]').click();
  await attendre(page, 'menu');
});

test('R-114 Réglages ouvert depuis le menu : Retour ramène au menu', async ({ page }) => {
  await servirPack(page);
  await ouvrirAvecSauvegarde(page, SEED, sauvegardeTexte({}));
  await ouvrirReglages(page);
  await attendreVerrou(page);
  await page.locator('[data-action=back]').click();
  await attendre(page, 'menu');
});

test('R-53 CL-14 boîte pleine : achat, retour, plus de message, Jouer fonctionne', async ({
  page,
}) => {
  await ouvrirAlbum(page, { coins: 50000 });
  await page.locator('[data-action=back]').click();
  await expect(page.locator('.menu-message')).toHaveText(boxFullMessage(true));
  await attendreVerrou(page);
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
  await expect(page.locator('.menu-message')).toHaveText(boxFullMessage(true));
  await ouvrirReglages(page);
  await page.locator('[data-action=back]').click();
  await expect(page.locator('.menu-message')).toHaveText(boxFullMessage(true));
});

test('R-113 paysage : Fermer visible avec une légende de 70 caractères', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await ouvrirAlbum(page, { album: ['p01'] });
  await grillePrete(page);
  await attendreVerrou(page);
  await page.locator('[data-photo=p01] .album-vignette').click();
  await attendre(page, 'photo');
  const legende70 = 'Sardine à la plage '.repeat(4).slice(0, 70);
  await page.locator('.photo-legende').evaluate((e, texte) => {
    e.textContent = texte;
  }, legende70);
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  const bouton = await page.locator('[data-action=close-photo]').boundingBox();
  const image = await page.locator('.photo-image').boundingBox();
  if (!bouton || !image) throw new Error('éléments introuvables');
  expect(bouton.x).toBeGreaterThanOrEqual(0);
  expect(bouton.x + bouton.width).toBeLessThanOrEqual(width);
  expect(bouton.y).toBeGreaterThanOrEqual(0);
  // Marge de 21 px en bas : barre d'accueil de l'iPhone en paysage.
  expect(bouton.y + bouton.height).toBeLessThanOrEqual(height - 21);
  expect(image.y).toBeGreaterThanOrEqual(0);
  expect(image.y + image.height).toBeLessThanOrEqual(height);
  // Le bouton ne recouvre ni l'image ni la légende.
  expect(bouton.x).toBeGreaterThanOrEqual(image.x + image.width - 1);
  const legende = await page.locator('.photo-legende').boundingBox();
  if (!legende) throw new Error('légende introuvable');
  expect(legende.y + legende.height).toBeLessThanOrEqual(bouton.y + 1);
});

test('R-53 CL-14 boîte pleine, toutes les photos débloquées : message seul, sans invitation', async ({
  page,
}) => {
  await servirPack(page);
  await ouvrirAvecSauvegarde(
    page,
    SEED,
    sauvegardeTexte({ coins: 50000, album: ['p01', 'p02', 'p03'] }, { packCode: CODE_TEST }),
  );
  await expect(page.locator('.menu-message')).toHaveText(boxFullMessage(true)); // pack pas encore chargé
  await expect(page.locator('img.menu-chien')).toHaveAttribute('src', /^blob:/, {
    timeout: 30_000,
  });
  await page.locator('#app:not([data-verrou])').waitFor({ state: 'attached' });
  await page.locator('[data-action=play]').click();
  await expect(page.locator('.menu-message')).toHaveText(messages.boxFull);
});

test('R-126 pack indisponible au lancement : rechargé à l’ouverture de l’album (404 puis 200)', async ({
  page,
}) => {
  let reponses = 0;
  const octets = readFileSync(join(import.meta.dirname, '..', 'fixtures', 'pack-test.bin'));
  await page.route('**/pack/pack.bin', async (route) => {
    reponses += 1;
    if (reponses === 1) await route.fulfill({ status: 404, body: 'absent' });
    else await route.fulfill({ status: 200, body: octets });
  });
  await ouvrirAvecSauvegarde(page, SEED, sauvegardeTexte({}, { packCode: CODE_TEST }));
  await expect.poll(() => reponses, { timeout: 30_000 }).toBe(1);
  await page.locator('#app:not([data-verrou])').waitFor({ state: 'attached' });
  await page.locator('[data-action=album]').click();
  await grillePrete(page);
  expect(reponses).toBe(2); // une seule nouvelle tentative
  expect((await lireSauvegarde(page))?.packCode).toBe(CODE_TEST);
});

test('R-126 pack indisponible au lancement : rechargé à l’ouverture de Réglages (404 puis 200)', async ({
  page,
}) => {
  let reponses = 0;
  const octets = readFileSync(join(import.meta.dirname, '..', 'fixtures', 'pack-test.bin'));
  await page.route('**/pack/pack.bin', async (route) => {
    reponses += 1;
    if (reponses === 1) await route.fulfill({ status: 404, body: 'absent' });
    else await route.fulfill({ status: 200, body: octets });
  });
  await ouvrirAvecSauvegarde(page, SEED, sauvegardeTexte({}, { packCode: CODE_TEST }));
  await expect.poll(() => reponses, { timeout: 30_000 }).toBe(1);
  await page.locator('#app:not([data-verrou])').waitFor({ state: 'attached' });
  await ouvrirReglages(page);
  await expect(page.locator('.code-etat')).toHaveText(packTexts.accepted, { timeout: 30_000 });
  expect(reponses).toBe(2);
});

test('R-113 paysage : le haut de l’image reste accessible avec une légende de 900 caractères', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await ouvrirAlbum(page, { album: ['p01'] });
  await grillePrete(page);
  await attendreVerrou(page);
  await page.locator('[data-photo=p01] .album-vignette').click();
  await attendre(page, 'photo');
  await page.locator('.photo-legende').evaluate((e) => {
    e.textContent = 'Sardine à la plage. '.repeat(45);
  });
  const haut = await page.locator('.photo-plein').evaluate((e) => {
    e.scrollTop = 0;
    const base = e.getBoundingClientRect().top;
    return Math.min(...[...e.children].map((c) => c.getBoundingClientRect().top - base));
  });
  expect(haut).toBeGreaterThanOrEqual(-1);
});
