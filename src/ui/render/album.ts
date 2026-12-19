import { missingCoins, nextPhoto } from '../../logic/album';
import type { GameState } from '../../logic/types';
import { formatCoins } from '../format';
import type { PackContent, PackPhotoContent } from '../pack-store';
import { missingLabel, packTexts, texts, unlockLabel } from '../texts.fr';

/** Ce que l'album peut afficher : les photos du pack, ou la raison pour laquelle il n'y en a pas. */
export type AlbumView =
  | { readonly kind: 'ready'; readonly content: PackContent }
  | { readonly kind: 'noCode' }
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'checking' };

function button(action: string, label: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.action = action;
  b.textContent = label;
  return b;
}

function frame(photo: PackPhotoContent, kind: 'owned' | 'next' | 'locked'): HTMLElement {
  const li = document.createElement('li');
  li.className = `album-cadre album-${kind}`;
  li.dataset.photo = photo.id;
  return li;
}

function ownedCell(photo: PackPhotoContent): HTMLElement {
  const li = frame(photo, 'owned');
  const b = button(`photo-${photo.id}`, '');
  b.className = 'album-vignette';
  const img = document.createElement('img');
  img.src = photo.url;
  img.alt = photo.caption;
  img.draggable = false;
  b.append(img);
  li.append(b);
  return li;
}

function lockedCell(
  photo: PackPhotoContent,
  kind: 'next' | 'locked',
  missing: number,
): HTMLElement {
  const li = frame(photo, kind);
  const lock = document.createElement('p');
  lock.className = 'album-cadenas';
  lock.setAttribute('aria-hidden', 'true');
  lock.textContent = '?';
  const price = document.createElement('p');
  price.className = 'album-prix';
  price.textContent = String(photo.price);
  li.append(lock, price);
  if (kind === 'next') {
    const buy = button('buy', missing > 0 ? missingLabel(missing) : unlockLabel(photo.price));
    buy.className = 'album-achat';
    buy.disabled = missing > 0;
    li.append(buy);
  } else {
    li.setAttribute('aria-label', texts.lockedPhoto);
  }
  return li;
}

/** UI-06 : écran Album. Une photo verrouillée n'a jamais d'`<img>` (R-111). */
export function renderAlbum(game: GameState, view: AlbumView): HTMLElement {
  const screen = document.createElement('main');
  screen.className = 'menu ecran album';
  const head = document.createElement('header');
  head.className = 'album-tete';
  const title = document.createElement('h2');
  title.textContent = texts.album;
  const coins = document.createElement('p');
  coins.className = 'menu-total album-total';
  coins.textContent = `${texts.total} `;
  const strong = document.createElement('strong');
  strong.className = 'menu-valeur';
  strong.textContent = formatCoins(game.coins);
  coins.append(strong);
  head.append(title, coins);
  screen.append(head);

  if (view.kind === 'ready') {
    const { photos } = view.content;
    const next = nextPhoto(photos, game.album);
    const missing = missingCoins(game, photos);
    const grid = document.createElement('ul');
    grid.className = 'album-grille';
    for (const photo of photos) {
      if (game.album.includes(photo.id)) grid.append(ownedCell(photo));
      else grid.append(lockedCell(photo, photo === next ? 'next' : 'locked', missing));
    }
    screen.append(grid);
  } else {
    const p = document.createElement('p');
    p.className = 'ecran-texte album-note';
    p.setAttribute('aria-live', 'polite');
    p.textContent =
      view.kind === 'noCode'
        ? texts.albumNoCode
        : view.kind === 'unavailable'
          ? packTexts.unavailable
          : packTexts.checking;
    screen.append(p);
    if (view.kind === 'noCode') {
      const settings = button('settings', texts.toSettings);
      settings.className = 'bouton-or';
      screen.append(settings);
    }
  }
  const nav = document.createElement('nav');
  nav.className = 'menu-boutons';
  nav.append(button('back', texts.back));
  screen.append(nav);
  return screen;
}

/** R-113 : calque plein écran (image, légende, Fermer). */
export function renderPhotoViewer(photo: PackPhotoContent): HTMLElement {
  const layer = document.createElement('div');
  layer.className = 'photo-plein';
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', photo.caption);
  const img = document.createElement('img');
  img.className = 'photo-image';
  img.src = photo.url;
  img.alt = photo.caption;
  img.draggable = false;
  const caption = document.createElement('p');
  caption.className = 'photo-legende';
  caption.textContent = photo.caption;
  const close = button('close-photo', texts.close);
  close.className = 'bouton-or photo-fermer';
  layer.append(img, caption, close);
  return layer;
}
