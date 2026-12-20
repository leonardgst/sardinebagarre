import { defineConfig, devices } from '@playwright/test';
import { initialSave, serialize } from './src/logic/save';
import { SAVE_KEY } from './src/ui/storage';

const port = Number(process.env.E2E_PORT ?? 5173);
const base = `http://localhost:${port}/sardinebagarre/`;
// Projet `pwa` : version de production servie par `vite preview` (service worker réel).
const previewPort = Number(process.env.E2E_PREVIEW_PORT ?? 4173);
const previewBase = `http://localhost:${previewPort}/sardinebagarre/`;

// Les tests partent d'une sauvegarde où la bienvenue (UI-05) est déjà vue : ils attendent le menu.
// Les tests de bienvenue et ceux qui vérifient l'absence de sauvegarde repartent d'un stockage vide.
const sauvegardeDepart = serialize({ ...initialSave(), welcomeSeen: true });
const storageState = {
  cookies: [],
  origins: [port, previewPort].map((p) => ({
    origin: `http://localhost:${p}`,
    localStorage: [{ name: SAVE_KEY, value: sauvegardeDepart }],
  })),
};

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results/playwright',
  reporter: process.env.CI ? [['dot'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: base, storageState },
  projects: [
    { name: 'iphone-se', use: { ...devices['iPhone SE (3rd gen)'] }, testIgnore: 'pwa.spec.ts' },
    { name: 'iphone-15', use: { ...devices['iPhone 15'] }, testIgnore: 'pwa.spec.ts' },
    {
      name: 'iphone-15-pro-max',
      use: { ...devices['iPhone 15 Pro Max'] },
      testIgnore: 'pwa.spec.ts',
    },
    {
      name: 'iphone-15-paysage',
      use: { ...devices['iPhone 15 landscape'] },
      testIgnore: 'pwa.spec.ts',
    },
    {
      name: 'mac',
      use: { browserName: 'webkit', viewport: { width: 1280, height: 800 } },
      testIgnore: 'pwa.spec.ts',
    },
    {
      name: 'pwa',
      use: { ...devices['iPhone 15'], baseURL: previewBase },
      testMatch: 'pwa.spec.ts',
    },
  ],
  webServer: [
    {
      command: `npm run dev -- --port ${port} --strictPort`,
      url: base,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npx vite build && npx vite preview --port ${previewPort} --strictPort`,
      url: previewBase,
      // Jamais de réutilisation : 4173 est aussi le port de `npm run preview` (ancien build possible).
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
