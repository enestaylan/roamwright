/**
 * Soft lights and hazes far out in a day's sky, beside its suns and moons (sky-bodies.js): the tail of something that burns as it falls, a veil
 * about the moon. Each is a place in the sky, not on the land: nobody gets nearer to it.
 *
 * ```js
 * import { createSkyWisps } from 'roamwright/rendering/sky/sky-wisps.js';
 *
 * const tail = createSkyWisps({ wisps: [{ color: 0xffb45c, opacity: 0.9, wide: 0.02, high: 0.12, turn: 0.4 }], parent: scene });
 * tail.place(0, 1.2, 0.3); // its bearing and its height in the sky, radians
 * tail.follow(camera.position); // each frame
 * ```
 *
 * @level part
 * @need a comet's tail, a falling star's trail, or a haze about the moon
 * @module
 */
import { AdditiveBlending, Group, Sprite, SpriteMaterial } from 'three';
import { falloffAt, pixelTexture } from '../gpu/textures.js';

const SOFT = [
    [0, 1],
    [0.2, 0.62],
    [0.5, 0.2],
    [1, 0],
  ],
  ACROSS = 128, // pixels
  FAR = 600; // metres off, nearer than any far plane

/**
 * Hangs them in the sky.
 *
 * @param {object} options
 * @param {{ color: number, opacity?: number, wide: number, high: number, turn?: number }[]} options.wisps How bright each is (1), its breadth and its
 *   height in radians, and how far it leans, radians.
 * @param {import('three').Object3D | null} [options.parent=null] Where to add them.
 * @returns {{ group: Group, place: (which: number, bearing: number, up: number) => void, follow: (eye: import('three').Vector3) => void,
 *   dispose: () => void }} `place` sets one at a bearing, from +x towards +z, and a height over the horizon, radians; `follow` keeps all of them
 *   as far from the eye as they were.
 */
export function createSkyWisps({ wisps, parent = null }) {
  const group = new Group(),
    map = pixelTexture(
      ACROSS,
      (u, v, out) => {
        out[0] = out[1] = out[2] = 255;
        out[3] = 255 * falloffAt(SOFT, (Math.hypot(u - 0.5, v - 0.5) * ACROSS - 1) / (ACROSS / 2 - 2));
      },
      { clamp: true },
    ),
    sprites = wisps.map(({ color, opacity = 1, wide, high, turn = 0 }) => {
      const sprite = new Sprite(
        new SpriteMaterial({ map, color, opacity, rotation: turn, blending: AdditiveBlending, depthWrite: false, fog: false }),
      );
      sprite.scale.set(wide * FAR, high * FAR, 1);
      group.add(sprite);
      return sprite;
    });
  parent?.add(group);
  return {
    group,
    place(which, bearing, up) {
      const level = Math.cos(up) * FAR;
      sprites[which].position.set(level * Math.cos(bearing), Math.sin(up) * FAR, level * Math.sin(bearing));
    },
    follow(eye) {
      group.position.copy(eye);
      if (group.parent) group.position.sub(group.parent.position);
    },
    dispose() {
      map.dispose();
      for (const sprite of sprites) sprite.material.dispose();
      group.removeFromParent();
    },
  };
}
