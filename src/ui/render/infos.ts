import { type InfosPageKey, infosOrder, infosPages, texts } from '../texts.fr';

function tab(key: InfosPageKey): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.action = `infos-${key}`;
  b.textContent = infosPages[key].title;
  return b;
}

function body(key: InfosPageKey): HTMLElement {
  const section = document.createElement('section');
  section.className = 'infos-page';
  const h = document.createElement('h3');
  h.textContent = infosPages[key].title;
  section.append(h);
  for (const text of infosPages[key].paragraphs) {
    const p = document.createElement('p');
    p.className = 'infos-puce';
    p.textContent = text;
    section.append(p);
  }
  return section;
}

function markCurrent(root: ParentNode, key: InfosPageKey): void {
  for (const k of infosOrder) {
    const b = root.querySelector<HTMLElement>(`[data-action=infos-${k}]`);
    if (!b) continue;
    if (k === key) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
}

/** UI-03 : écran Infos, trois onglets au-dessus du texte, puis Retour. */
export function renderInfos(key: InfosPageKey): HTMLElement {
  const screen = document.createElement('main');
  screen.className = 'menu ecran infos';
  const h = document.createElement('h2');
  h.textContent = texts.infos;
  const tabs = document.createElement('nav');
  tabs.className = 'infos-onglets';
  tabs.setAttribute('aria-label', texts.infos);
  for (const k of infosOrder) tabs.append(tab(k));
  const back = document.createElement('nav');
  back.className = 'menu-boutons';
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.action = 'back';
  button.textContent = texts.back;
  back.append(button);
  screen.append(h, tabs, body(key), back);
  markCurrent(screen, key);
  return screen;
}

/** UI-03 : change de page sans quitter l'écran (seuls l'onglet courant et le texte changent). */
export function showInfosPage(root: ParentNode, key: InfosPageKey): void {
  root.querySelector('.infos-page')?.replaceWith(body(key));
  markCurrent(root, key);
}
