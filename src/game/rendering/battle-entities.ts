import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { ArenaTextures } from '../assets/arena-assets';
import type { BattleState } from '../simulation/battle';
import { initialBattleSnapshot } from '../simulation/initial-battle';

type Ship = BattleState['player'];
type ShipSkin = 'player' | BattleState['enemies'][number]['kind'];

function reconcile<T extends { id: number }, V>(
  entities: readonly T[],
  views: Map<number, V>,
  create: (entity: T) => V,
  update: (view: V, entity: T) => void,
  destroy: (view: V) => void,
) {
  const obsolete = new Set(views.keys());
  for (const entity of entities) {
    obsolete.delete(entity.id);
    let view = views.get(entity.id);
    if (!view) {
      view = create(entity);
      views.set(entity.id, view);
    }
    update(view, entity);
  }
  for (const id of obsolete) {
    const view = views.get(id);
    if (view) destroy(view);
    views.delete(id);
  }
}

function createShipView(textures: ArenaTextures, skin: ShipSkin) {
  const root = new Container();
  const hull = new Sprite(textures[`${skin}-ship`]);
  const shadow = new Sprite(hull.texture);
  const health = new Graphics();
  for (const sprite of [hull, shadow]) {
    sprite.anchor.set(0.5);
    sprite.scale.set(0.8);
  }
  shadow.position.set(5, 6);
  shadow.tint = 0x143244;
  shadow.alpha = 0.36;
  root.addChild(shadow, hull, health);

  let lastHealth = -1;
  return {
    root,
    draw(ship: Ship, showHealth: boolean) {
      root.visible = ship.health > 0;
      root.position.set(ship.x, ship.y);
      hull.rotation = shadow.rotation = ship.heading;
      const fraction = ship.health / ship.maxHealth;
      hull.texture = fraction <= 0.33
        ? textures[`${skin}-ship-critical`]
        : fraction <= 0.66
          ? textures[`${skin}-ship-damaged`]
          : textures[`${skin}-ship`];
      hull.tint = ship.hitSeconds > 0 ? 0xffb5a0 : fraction <= 0.33 ? 0xd1b8a1 : 0xffffff;
      health.visible = showHealth;

      // Keep bars level as hulls turn and inside the view at the north edge.
      health.y = Math.max(-48, 7 - ship.y);
      if (lastHealth !== fraction) {
        lastHealth = fraction;
        const fill = skin === 'player' && fraction > 0.5 ? 0x8de36b : fraction > 0.33 ? 0xf3b960 : 0xf66d5f;
        health.clear().roundRect(-21, -3.5, 42, 7, 3)
          .fill(0x172734).stroke({ color: 0xe4b675, width: 1.2 });
        if (fraction > 0) {
          health.roundRect(-19, -1.7, 38 * fraction, 3.4, 1.5).fill(fill);
        }
      }
    },
  };
}

export function createBattleEntities(textures: ArenaTextures) {
  const container = new Container();
  const trails = new Container();
  const ships = new Container();
  const shotLayer = new Container();
  const effectLayer = new Container();
  const player = createShipView(textures, 'player');
  const enemies = new Map<number, ReturnType<typeof createShipView>>();
  const projectiles = new Map<number, { ball: Sprite; trail: Sprite }>();
  const effects = new Map<number, Sprite>();
  ships.addChild(player.root);
  container.addChild(trails, ships, shotLayer, effectLayer);

  function addSprite(layer: Container, texture: Sprite['texture']) {
    const sprite = new Sprite(texture);
    sprite.anchor.set(0.5);
    layer.addChild(sprite);
    return sprite;
  }

  return {
    container,
    dynamicViews: () => enemies.size + projectiles.size * 2 + effects.size,
    draw(state: BattleState | null) {
      const previewPlayer = { ...initialBattleSnapshot.player, hitSeconds: 0 };
      player.draw(state?.player ?? previewPlayer, state !== null);
      reconcile(
        state?.enemies ?? [],
        enemies,
        (enemy) => {
          const view = createShipView(textures, enemy.kind);
          ships.addChild(view.root);
          return view;
        },
        (view, enemy) => view.draw(enemy, true),
        (view) => view.root.destroy({ children: true }),
      );

      reconcile(
        state?.projectiles ?? [],
        projectiles,
        (shot) => {
          const ball = addSprite(shotLayer, textures.cannonball);
          const trail = addSprite(trails, Texture.WHITE);
          ball.scale.set(1.18);
          ball.tint = shot.owner === 'enemy' ? 0xffac70 : 0xffffff;
          trail.anchor.set(0.5, 0);
          trail.rotation = shot.heading;
          trail.setSize(3.4, 21);
          trail.alpha = 0.82;
          trail.tint = shot.owner === 'enemy' ? 0xff9d61 : 0xe5f9ff;
          return { ball, trail };
        },
        ({ ball, trail }, shot) => {
          ball.position.set(shot.x, shot.y);
          trail.position.set(shot.x, shot.y);
        },
        ({ ball, trail }) => { ball.destroy(); trail.destroy(); },
      );

      reconcile(
        state?.effects ?? [],
        effects,
        () => addSprite(effectLayer, textures['explosion-small']),
        (sprite, effect) => {
          const progress = effect.ageSeconds / effect.durationSeconds;
          sprite.position.set(effect.x, effect.y);
          sprite.alpha = Math.max(0, 1 - progress * 0.9);
          sprite.rotation = effect.kind === 'shot' ? effect.heading : 0;
          if (effect.kind === 'shot') {
            sprite.texture = textures['muzzle-flash'];
            sprite.scale.set(0.8 + progress * 0.42);
          } else if (effect.kind === 'impact') {
            sprite.texture = textures['explosion-small'];
            sprite.scale.set(0.37 + progress * 0.12);
          } else {
            sprite.texture = progress < 0.24
              ? textures['explosion-small']
              : progress < 0.5 ? textures['explosion-medium'] : textures['explosion-large'];
            sprite.scale.set(0.88 + progress * 0.25);
          }
        },
        (sprite) => sprite.destroy(),
      );
    },
  };
}
