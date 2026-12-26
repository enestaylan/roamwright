/**
 * A cut-off head that has not stopped living: it blinks in its own time, wherever it is carried or has come to rest. The shape is `severHead`'s
 * (geometry/people/severed-head.js) and is made once for all of the same `name`.
 *
 * ```js
 * import { createBlinkingHead } from 'roamwright/rendering/people/blinking-head.js';
 *
 * const head = createBlinkingHead({ skin: 0x8a7a70, hair: 0x2a2220 }, { name: 'the oracle', eyes: 0xc9c3ae, smile: 0xcfc8b4, material, nth: 2 });
 * scene.add(head.group);
 * head.update(seconds); // since it was shown
 * ```
 *
 * @level whole
 * @need a severed head, a mask or an oracle's head that looks about and blinks
 * @module
 */
import { Group, Mesh } from 'three';
import { GB } from '../../geometry/builder/builder.js';
import { severHead, severedLids } from '../../geometry/people/severed-head.js';

const shapes = new Map(),
  BLINK = 0.16; // seconds a lid is down

/**
 * @param {{ head?: object, skin: number, hair: number }} look Whose it is, as `severHead` takes it.
 * @param {object} options What `severHead` takes besides, `name` and `eyes` among them, and:
 * @param {import('three').Material} options.material What it is drawn with; it reads the colours of the corners.
 * @param {number} [options.nth=1] Which of several it is: each blinks at a time of its own.
 * @param {boolean} [options.twice=false] It blinks twice, one after the other.
 * @returns {{ group: Group, update: (seconds: number) => void }} `update` is told how long it has been seen.
 */
export function createBlinkingHead(look, { material, nth = 1, twice = false, ...options }) {
  if (!shapes.has(options.name)) {
    const [head, lids] = [new GB(), new GB()];
    severHead(head, look, { preset: 'man', shut: 0, ...options });
    severedLids(lids, look, { preset: 'man', ...options });
    shapes.set(options.name, [head.build(), lids.build()]);
  }
  const group = new Group(),
    [, lids] = shapes.get(options.name).map(shape => {
      const mesh = new Mesh(shape, material);
      group.add(mesh);
      return mesh;
    }),
    every = 2.1 + nth * 0.34;
  function update(seconds) {
    const since = (seconds + nth * 0.77) % every;
    lids.visible = since < BLINK || (twice && since > BLINK * 2.1 && since < BLINK * 3);
  }
  update(0);
  return { group, update };
}
