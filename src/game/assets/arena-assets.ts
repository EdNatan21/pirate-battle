import { Assets } from 'pixi.js';
import type { Texture } from 'pixi.js';

const arenaAssetNames = [
  'water',
  'island-green-nw',
  'island-green-n1',
  'island-green-n2',
  'island-green-ne',
  'island-green-w1',
  'island-green-c1',
  'island-green-c2',
  'island-green-e1',
  'island-green-w2',
  'island-green-c3',
  'island-green-c4',
  'island-green-e2',
  'island-green-sw',
  'island-green-s1',
  'island-green-s2',
  'island-green-se',
  'island-sand-nw',
  'island-sand-n',
  'island-sand-ne',
  'island-sand-w',
  'island-sand-c',
  'island-sand-e',
  'island-sand-sw',
  'island-sand-s',
  'island-sand-se',
  'palm',
  'small-palm',
  'rock',
  'tower',
  'player-ship',
  'player-ship-damaged',
  'player-ship-critical',
  'chaser-ship',
  'chaser-ship-damaged',
  'chaser-ship-critical',
  'shooter-ship',
  'shooter-ship-damaged',
  'shooter-ship-critical',
  'cannonball',
  'muzzle-flash',
  'explosion-large',
  'explosion-medium',
  'explosion-small',
] as const;

export type ArenaAssetName = (typeof arenaAssetNames)[number];
export type ArenaTextures = Readonly<Record<ArenaAssetName, Texture>>;

function assetUrl(name: ArenaAssetName) {
  return `${import.meta.env.BASE_URL}assets/arena/${name}.png`;
}

async function loadArenaTextures(): Promise<ArenaTextures> {
  const loads = await Promise.allSettled(
    arenaAssetNames.map(async (name) => [name, await Assets.load<Texture>(assetUrl(name))] as const),
  );
  const entries = loads.map((result) => {
    if (result.status === 'rejected') {
      throw result.reason;
    }
    return result.value;
  });

  return Object.fromEntries(entries) as ArenaTextures;
}

let users = 0;
let unloading = Promise.resolve();
let loaded: Promise<ArenaTextures> | undefined;

export function retainArenaTextures() {
  users += 1;
  const textures = loaded ??= unloading.then(loadArenaTextures);
  let released = false;

  return {
    textures,
    async release() {
      if (released) {
        return;
      }
      released = true;

      await textures.catch(() => undefined);
      users -= 1;
      if (users > 0) {
        return;
      }

      loaded = undefined;
      const cachedUrls = arenaAssetNames.map(assetUrl).filter((url) => Assets.cache.has(url));
      unloading = Promise.allSettled(cachedUrls.map((url) => Assets.unload(url))).then(() => undefined);
      await unloading;
    },
  };
}
