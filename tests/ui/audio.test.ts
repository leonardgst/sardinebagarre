import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Faux AudioContext : compte les sources sonores créées (oscillateurs et buffers). */
function installerFauxAudio() {
  const sources = { count: 0 };
  const noeud = () => {
    const n: Record<string, unknown> = {};
    n.connect = (autre: unknown) => autre;
    n.start = () => {};
    n.stop = () => {};
    const param = () => ({
      value: 0,
      setValueAtTime: () => {},
      exponentialRampToValueAtTime: () => {},
    });
    n.frequency = param();
    n.gain = param();
    n.Q = param();
    return n;
  };
  class FauxContexte {
    state = 'running';
    currentTime = 0;
    sampleRate = 8000;
    destination = {};
    resume = () => Promise.resolve();
    createBuffer = (_c: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
    });
    createBufferSource = () => {
      sources.count += 1;
      return noeud();
    };
    createOscillator = () => {
      sources.count += 1;
      return noeud();
    };
    createBiquadFilter = noeud;
    createGain = noeud;
  }
  vi.stubGlobal('window', { AudioContext: FauxContexte });
  return sources;
}

async function charger() {
  vi.resetModules();
  return import('../../src/ui/audio');
}

describe('audio.ts', () => {
  let sources: { count: number };
  beforeEach(() => {
    sources = installerFauxAudio();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('UI-04 son activé : les trois sons créent des sources (contre-épreuve)', async () => {
    const audio = await charger();
    audio.unlockAudio();
    audio.bark();
    expect(sources.count).toBeGreaterThan(0);
    const apresAboiement = sources.count;
    audio.suspenseSound();
    expect(sources.count).toBeGreaterThan(apresAboiement);
    const apresSuspense = sources.count;
    audio.unlockSound();
    expect(sources.count).toBeGreaterThan(apresSuspense);
  });

  it('UI-04 son coupé : aucune source créée (aboiement, déblocage, suspense)', async () => {
    const audio = await charger();
    audio.unlockAudio();
    audio.setSoundEnabled(false);
    audio.bark();
    audio.suspenseSound();
    audio.unlockSound();
    expect(sources.count).toBe(0);
  });

  it('UI-04 son réactivé : les sons repartent', async () => {
    const audio = await charger();
    audio.unlockAudio();
    audio.setSoundEnabled(false);
    audio.bark();
    audio.setSoundEnabled(true);
    audio.bark();
    expect(sources.count).toBeGreaterThan(0);
  });
});
