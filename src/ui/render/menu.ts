import { formatCoins } from '../format';
import {
  packTexts,
  playButtonLabel,
  soundLabel,
  texts,
  versionLabel,
  welcomeTexts,
} from '../texts.fr';
import { headFigure } from './board';

function button(action: string, label: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.action = action;
  b.textContent = label;
  return b;
}

/** Classe de la tête de Sardine du menu et de la bienvenue. */
export const HEAD_CLASS = 'menu-chien';

/** UI-01 : remplace seulement la tête (pack chargé pendant que l'écran est affiché). */
export function replaceHead(root: ParentNode, headUrl: string | null): void {
  root.querySelector(`.${HEAD_CLASS}`)?.replaceWith(headFigure(HEAD_CLASS, headUrl));
}

/**
 * UI-01 : menu d'accueil. `message` : une ligne (boîte pleine, R-53).
 * `headUrl` : photo ronde du pack, ou `null` pour la tête dessinée (ADR-020).
 */
export function renderMenu(
  level: number,
  total: number,
  message: string,
  headUrl: string | null = null,
): HTMLElement {
  const menu = document.createElement('main');
  menu.className = 'menu';
  const head = document.createElement('header');
  head.className = 'menu-tete';
  const title = document.createElement('h1');
  title.textContent = texts.title;
  const stats = document.createElement('p');
  stats.className = 'menu-stats';
  const lvl = document.createElement('span');
  lvl.className = 'menu-niveau';
  lvl.textContent = `${texts.level} ${level}`;
  const coins = document.createElement('span');
  coins.className = 'menu-total';
  coins.textContent = `${texts.total} `;
  const strong = document.createElement('strong');
  strong.className = 'menu-valeur';
  strong.textContent = formatCoins(total);
  coins.append(strong);
  stats.append(lvl, coins);
  head.append(headFigure(HEAD_CLASS, headUrl), title, stats);
  const nav = document.createElement('nav');
  nav.className = 'menu-boutons';
  nav.append(
    button('play', playButtonLabel(level)),
    button('album', texts.album),
    button('infos', texts.infos),
    button('settings', texts.settings),
    button('leave-table', texts.leaveTable),
  );
  const note = document.createElement('p');
  note.className = 'menu-message';
  note.setAttribute('aria-live', 'polite');
  note.textContent = message;
  menu.append(head, nav, note);
  return menu;
}

/** État de la section « Code secret » (UI-04, R-124). */
export type CodeSectionState =
  | { readonly kind: 'form'; readonly error?: string }
  | { readonly kind: 'checking' }
  | { readonly kind: 'accepted'; readonly welcome: string };

export interface CodeSectionOptions {
  /** Libellé du champ (par défaut « Code secret de ta carte cadeau »). */
  readonly label?: string;
  /** Faux : pas de « Changer le code » une fois le code accepté (bienvenue). */
  readonly canChange?: boolean;
}

/** UI-04, UI-05 : saisir ou changer le code secret. Le champ est toujours vide. */
export function renderCodeSection(
  state: CodeSectionState,
  options: CodeSectionOptions = {},
): HTMLElement {
  const section = document.createElement('section');
  section.className = 'code-secret';
  section.dataset.etat = state.kind;
  const corps = document.createElement('div');
  corps.className = 'code-corps';
  // Zone annoncée par VoiceOver : le contrôleur la garde et ne change que son texte.
  const status = document.createElement('p');
  status.className = 'code-etat';
  status.setAttribute('aria-live', 'polite');
  if (state.kind === 'accepted') {
    status.textContent = packTexts.accepted;
    const welcome = document.createElement('p');
    welcome.className = 'code-bienvenue';
    welcome.textContent = state.welcome;
    corps.append(welcome);
    if (options.canChange !== false) corps.append(button('change-code', packTexts.change));
  } else {
    const label = document.createElement('label');
    label.className = 'code-libelle';
    label.htmlFor = 'code-secret';
    label.textContent = options.label ?? packTexts.label;
    const input = document.createElement('input');
    input.id = 'code-secret';
    input.className = 'code-champ';
    input.type = 'text';
    input.name = 'code';
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('spellcheck', 'false');
    input.setAttribute('enterkeyhint', 'done');
    const checking = state.kind === 'checking';
    input.disabled = checking;
    const submit = button('submit-code', checking ? packTexts.checking : packTexts.submit);
    submit.disabled = checking;
    status.textContent = state.kind === 'form' ? (state.error ?? '') : '';
    corps.append(label, input, submit);
  }
  section.append(corps, status);
  return section;
}

/** UI-04 : bouton du son ; `aria-pressed` suit l'état. */
function soundButton(on: boolean): HTMLButtonElement {
  const b = button('toggle-sound', soundLabel(on));
  b.setAttribute('aria-pressed', String(on));
  return b;
}

/** Met à jour le bouton du son en place (le champ du code n'est pas touché). */
export function updateSoundButton(root: ParentNode, on: boolean): void {
  const b = root.querySelector<HTMLElement>('[data-action=toggle-sound]');
  if (!b) return;
  b.textContent = soundLabel(on);
  b.setAttribute('aria-pressed', String(on));
}

/** UI-04 : Réglages (son, code secret, version) puis Retour. */
export function renderSettings(
  version: string,
  codeSection: HTMLElement,
  sound: boolean,
): HTMLElement {
  const screen = document.createElement('main');
  screen.className = 'menu ecran';
  const h = document.createElement('h2');
  h.textContent = texts.settings;
  const reglages = document.createElement('div');
  reglages.className = 'menu-boutons reglage-son';
  reglages.append(soundButton(sound));
  const v = document.createElement('p');
  v.className = 'ecran-version';
  v.textContent = versionLabel(version);
  const nav = document.createElement('nav');
  nav.className = 'menu-boutons';
  nav.append(button('back', texts.back));
  screen.append(h, reglages, codeSection, v, nav);
  return screen;
}

/** Bouton de sortie de la bienvenue : « Plus tard » avant le code, « Commencer » après. */
export function welcomeButton(accepted: boolean): HTMLButtonElement {
  const b = accepted ? button('start', welcomeTexts.start) : button('later', welcomeTexts.later);
  b.className = accepted ? 'bouton-or' : 'lien-plus-tard';
  return b;
}

/** UI-05 : écran de bienvenue (tête, titre, section du code, sortie). */
export function renderWelcome(
  headUrl: string | null,
  codeSection: HTMLElement,
  accepted: boolean,
): HTMLElement {
  const screen = document.createElement('main');
  screen.className = 'menu ecran bienvenue';
  const h = document.createElement('h2');
  h.textContent = welcomeTexts.title;
  const nav = document.createElement('nav');
  nav.className = 'menu-boutons bienvenue-sortie';
  nav.append(welcomeButton(accepted));
  screen.append(headFigure(HEAD_CLASS, headUrl), h, codeSection, nav);
  return screen;
}
