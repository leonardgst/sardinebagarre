import { expect, type Page, test } from '@playwright/test';
import { packTexts, welcomeTexts } from '../../src/ui/texts.fr';
import { attendre, CODE_TEST, lireSauvegarde, servirPack, surveillerErreurs } from './aide';

// Tout ce fichier part d'un stockage vide : c'est un premier lancement.
test.use({ storageState: { cookies: [], origins: [] } });

const SEED = 42;
const WELCOME = 'Bienvenue dans le pack de test.';

async function lancer(page: Page): Promise<void> {
  await page.goto(`./?seed=${SEED}&debug=1`);
  await page.locator('.bienvenue').waitFor();
}

async function saisir(page: Page, code: string): Promise<void> {
  await page.locator('.code-champ').fill(code);
  await page.locator('[data-action=submit-code]').click();
}

test('UI-05 premier lancement : bienvenue, pas le menu', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await lancer(page);
  await expect(page.locator('.bienvenue h2')).toHaveText(welcomeTexts.title);
  await expect(page.locator('.bienvenue svg.menu-chien')).toBeVisible();
  // Une seule invitation : le libellé du champ, sans texte en double.
  await expect(page.locator('.code-libelle')).toHaveText(welcomeTexts.invite);
  await expect(page.locator('.bienvenue')).not.toContainText(packTexts.label);
  await expect(page.locator('.code-champ')).toBeVisible();
  await expect(page.locator('[data-action=later]')).toHaveText(welcomeTexts.later);
  await expect(page.locator('.menu-boutons [data-action=play]')).toHaveCount(0);
  expect(await page.evaluate(() => window.__sb?.phase())).toBe('screen');
  expect(await lireSauvegarde(page)).toBeNull();
  expect(erreurs).toEqual([]);
});

test('UI-05 Plus tard → menu, plus affichée après rechargement', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await lancer(page);
  await page.locator('[data-action=later]').click();
  await attendre(page, 'menu');
  await expect(page.locator('.menu-niveau')).toHaveText('Niveau 1');
  expect((await lireSauvegarde(page))?.welcomeSeen).toBe(true);
  await page.reload();
  await page.locator('.menu').waitFor();
  await expect(page.locator('.bienvenue')).toHaveCount(0);
  expect(erreurs).toEqual([]);
});

test('UI-05 code accepté → message du pack, Commencer → menu avec la photo', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await servirPack(page);
  await lancer(page);
  await saisir(page, CODE_TEST);
  await expect(page.locator('.code-bienvenue')).toHaveText(WELCOME, { timeout: 30_000 });
  await expect(page.locator('[data-action=change-code]')).toHaveCount(0);
  await expect(page.locator('[data-action=later]')).toHaveCount(0);
  await expect(page.locator('.bienvenue img.menu-chien')).toBeVisible();
  const avant = await lireSauvegarde(page);
  expect(avant?.packCode).toBe(CODE_TEST);
  expect(avant?.welcomeSeen).toBe(false);
  await page.locator('[data-action=start]').click();
  await attendre(page, 'menu');
  await expect(page.locator('img.menu-chien')).toHaveAttribute('src', /^blob:/);
  const apres = await lireSauvegarde(page);
  expect(apres?.welcomeSeen).toBe(true);
  expect(apres?.packCode).toBe(CODE_TEST);
  expect(erreurs).toEqual([]);
});

test('UI-05 la touche Entrée valide le code', async ({ page }) => {
  await servirPack(page);
  await lancer(page);
  await page.locator('.code-champ').fill(CODE_TEST);
  await page.locator('.code-champ').press('Enter');
  await expect(page.locator('.code-bienvenue')).toHaveText(WELCOME, { timeout: 30_000 });
});

test('UI-05 code faux → erreur, Plus tard possible', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await servirPack(page);
  await lancer(page);
  await saisir(page, 'faux-faux-faux-faux');
  await expect(page.locator('.code-etat')).toHaveText(packTexts.wrong, { timeout: 30_000 });
  expect((await lireSauvegarde(page))?.packCode ?? null).toBeNull();
  await expect(page.locator('.code-champ')).toBeVisible();
  await page.locator('[data-action=later]').click();
  await attendre(page, 'menu');
  await expect(page.locator('svg.menu-chien')).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('UI-05 fermée après le code, avant Commencer → message au relancement', async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await servirPack(page);
  await lancer(page);
  await saisir(page, CODE_TEST);
  await expect(page.locator('.code-bienvenue')).toHaveText(WELCOME, { timeout: 30_000 });
  await page.reload();
  await page.locator('.bienvenue').waitFor();
  await expect(page.locator('.code-bienvenue')).toHaveText(WELCOME, { timeout: 30_000 });
  await expect(page.locator('.code-champ')).toHaveCount(0);
  await expect(page.locator('[data-action=start]')).toHaveText(welcomeTexts.start);
  expect(erreurs).toEqual([]);
});

test('R-104 mise à jour pendant la bienvenue : pas de rechargement', async ({ page }) => {
  await lancer(page);
  await page.evaluate(() => window.__sb?.needRefresh());
  expect(await page.evaluate(() => window.__sb?.applyCount())).toBe(0);
  await page.locator('.code-champ').fill('abc');
  expect(await page.evaluate(() => window.__sb?.applyCount())).toBe(0);
  await page.locator('[data-action=later]').click();
  await attendre(page, 'menu');
  expect(await page.evaluate(() => window.__sb?.applyCount())).toBe(1);
});

test('UI-05 bienvenue longue et clavier : défilement, boutons atteignables', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 260 }); // paysage, clavier ouvert
  await lancer(page);
  const ecran = page.locator('.bienvenue');
  const defile = await ecran.evaluate((e) => getComputedStyle(e).overflowY);
  expect(defile).toBe('auto');
  await page.locator('[data-action=later]').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-action=later]')).toBeInViewport();
});
