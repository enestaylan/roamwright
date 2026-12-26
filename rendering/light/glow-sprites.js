/**
 * Soft patches of light that hang in the air and always look at the eye: the flare of a sorcery under water, the broken glint of a surface far above,
 * the tail of something that falls burning. They are added to what is behind them and light nothing; one bundle shines and dims as one.
 *
 * ```js
 * import { Scene } from 'three';
 * import { createGlowSprites } from 'roamwright/rendering/light/glow-sprites.js';
 *
 * const scene = new Scene();
 * const bloom = createGlowSprites({ places: [{ size: 6 }, { x: 0.8, y: 0.6, size: 2 }], color: 0x22ff95, parent: scene });
 * bloom.shine(0.4);
 * ```
 *
 * @level part
 * @need a flare, a bloom or a glint in the air or under water, with no lamp in it
 * @module
 */
import { AdditiveBlending, Group, Sprite, SpriteMaterial } from 'three';
import { createLightPoolTexture } from '../towns/ruins-fittings.js';

/** How one falls off from its middle to its edge, unless told: `[share of the way out, share of its light]`. */
export const GLOW_FALLOFF = Object.freeze([
  [0, 1],
  [0.14, 0.58],
  [0.35, 0.23],
  [0.65, 0.045],
  [1, 0],
]);

/**
 * Makes one bundle.
 *
 * @param {object} options Metres.
 * @param {{ x?: number, y?: number, z?: number, size?: number, wide?: number, high?: number }[]} options.places The middle of each, and how large it is,
 *   or how broad and how high.
 * @param {number} [options.color=0xffffff] sRGB hex.
 * @param {number} [options.bright=1] How strong it is at first, 0 to 1.
 * @param {boolean} [options.fog=true] Whether fog takes it.
 * @param {import('three').Texture} [options.map] The shape of one: one from `createLightPoolTexture`, shared between bundles; its own, if not said.
 * @param {string} [options.name='Glow in the air']
 * @param {import('three').Object3D} [options.parent] What it is added to.
 * @returns {{ group: Group, shine: (share: number) => void, map: import('three').Texture, dispose: () => void }} `shine` makes all of it so strong, and at 0 it is
 *   not drawn; `dispose` leaves a `map` it was given to its owner.
 */
export function createGlowSprites({ places, color = 0xffffff, bright = 1, fog = true, map, name = 'Glow in the air', parent }) {
  const own = map ?? createLightPoolTexture({ size: 128, falloff: GLOW_FALLOFF }),
    material = new SpriteMaterial({ map: own, color, fog, blending: AdditiveBlending, depthWrite: false }),
    group = new Group();
  group.name = name;
  for (const { x = 0, y = 0, z = 0, size = 1, wide = size, high = size } of places) {
    const sprite = new Sprite(material);
    sprite.position.set(x, y, z);
    sprite.scale.set(wide, high, 1);
    group.add(sprite);
  }
  const shine = share => {
    material.opacity = share;
    group.visible = share > 0;
  };
  shine(bright);
  parent?.add(group);
  return {
    group,
    shine,
    map: own,
    dispose() {
      group.removeFromParent();
      material.dispose();
      if (!map) own.dispose();
    },
  };
}
