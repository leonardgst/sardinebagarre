import chienSvg from './art/chien.svg?raw';
import { createController } from './controller';
import { createPackStore } from './pack-store';
import { setupPwa } from './pwa';
import { createRngs, readSeed } from './seed';
import { loadSave, writeSave } from './storage';
import './styles/main.css';

const dev = import.meta.env.DEV;
const rngs = createRngs(readSeed(location.search, dev));

const root = document.getElementById('app');
if (!root) throw new Error('Conteneur #app introuvable.');
document.body.insertAdjacentHTML('afterbegin', chienSvg);

// R-100 : pas d'écriture au chargement ; la sauvegarde corrigée sera écrite au prochain changement.
let save = loadSave().save;

// Tests de la porte R-104 en développement (`?debug=1`) : `apply` factice qui compte.
const debug = dev && new URLSearchParams(location.search).get('debug') === '1';
const applyCalls = { count: 0 };
const gate = setupPwa(
  debug
    ? () => {
        applyCalls.count += 1;
      }
    : undefined,
);

const pack = createPackStore();
const controller = createController(root, rngs, {
  pack,
  onPackCode(packCode) {
    save = { ...save, packCode };
    writeSave(save);
  },
  initialGame: save.game,
  welcomeSeen: save.welcomeSeen,
  sound: save.settings.sound,
  onSoundChange(sound) {
    save = { ...save, settings: { ...save.settings, sound } }; // reducedMotion reste tel quel.
    writeSave(save);
  },
  onWelcomeSeen() {
    save = { ...save, welcomeSeen: true };
    writeSave(save);
  },
  onMenu: gate.menuShown,
  onLeaveMenu: gate.gameStarted,
  onGameChange(game) {
    save = { ...save, game }; // conserve settings, welcomeSeen et packCode.
    writeSave(save);
  },
});

// R-124 : au lancement, le pack est rechargé en arrière-plan avec le code sauvegardé.
if (save.packCode) void controller.loadSavedPack(save.packCode);

if (debug) {
  const { installDebug } = await import('./debug');
  installDebug(controller, { gate, applyCalls });
}
