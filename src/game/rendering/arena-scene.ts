import { Container, Graphics, Sprite, TilingSprite } from 'pixi.js';
import type { ArenaAssetName, ArenaTextures } from '../assets/arena-assets';
import { arenaIslands } from '../config/arena-layout';
import { gameConfig } from '../config/game-config';
import { createBattleEntities } from './battle-entities';

const grassIsland = [
  ['island-green-nw', 'island-green-n1', 'island-green-n2', 'island-green-ne'],
  ['island-green-w1', 'island-green-c1', 'island-green-c2', 'island-green-e1'],
  ['island-green-w2', 'island-green-c3', 'island-green-c4', 'island-green-e2'],
  ['island-green-sw', 'island-green-s1', 'island-green-s2', 'island-green-se'],
] as const;

const sandIsland = [
  ['island-sand-nw', 'island-sand-n', 'island-sand-ne'],
  ['island-sand-w', 'island-sand-c', 'island-sand-e'],
  ['island-sand-sw', 'island-sand-s', 'island-sand-se'],
] as const;

export function createArenaScene(textures: ArenaTextures) {
  const scene = new Container();
  const water = new TilingSprite({
    texture: textures.water,
    width: gameConfig.arena.width,
    height: gameConfig.arena.height,
  });
  water.tileScale.set(1.4);
  water.tint = 0xa9e5ed;
  scene.addChild(water);

  const shore = new Graphics()
    .roundRect(70, 26, 320, 320, 115)
    .fill({ color: 0x83f0ed, alpha: 0.22 })
    .roundRect(654, 303, 250, 220, 87)
    .fill({ color: 0x83f0ed, alpha: 0.25 })
    .roundRect(84, 41, 292, 290, 103)
    .fill({ color: 0xc6fae3, alpha: 0.24 })
    .roundRect(666, 316, 226, 194, 78)
    .fill({ color: 0xc6fae3, alpha: 0.26 });
  scene.addChild(shore);

  function addIsle(tiles: readonly (readonly ArenaAssetName[])[], x: number, y: number, tileSize: number) {
    tiles.forEach((row, rowIndex) => {
      row.forEach((name, columnIndex) => {
        const tile = new Sprite(textures[name]);
        tile.position.set(x + columnIndex * tileSize, y + rowIndex * tileSize);
        tile.setSize(tileSize);
        scene.addChild(tile);
      });
    });
  }

  function addDetail(name: ArenaAssetName, x: number, y: number, scale: number, rotation = 0) {
    const sprite = new Sprite(textures[name]);
    sprite.anchor.set(0.5);
    sprite.position.set(x, y);
    sprite.scale.set(scale);
    sprite.rotation = rotation;
    scene.addChild(sprite);
  }

  const [grass, sand] = arenaIslands;
  addIsle(grassIsland, grass.x, grass.y, grass.width / grassIsland[0].length);
  addIsle(sandIsland, sand.x, sand.y, sand.width / sandIsland[0].length);
  addDetail('tower', 194, 142, 1.02);
  addDetail('palm', 251, 177, 0.9, 0.45);
  addDetail('small-palm', 285, 222, 0.78);
  addDetail('rock', 156, 242, 0.94);
  addDetail('palm', 217, 252, 0.65, -0.5);
  addDetail('small-palm', 794, 400, 0.88, 0.2);
  addDetail('palm', 751, 407, 0.85, -0.37);
  addDetail('rock', 836, 456, 0.83);

  const entities = createBattleEntities(textures);
  scene.addChild(entities.container);
  entities.draw(null);
  return { container: scene, draw: entities.draw, dynamicViews: entities.dynamicViews };
}
