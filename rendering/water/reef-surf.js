/**
 * The surf on a reef in hard weather: short, steep combs with torn white lips, in ranks that rise, run in and break one after another. A lane through the
 * middle may be left open, for a boat. (A sea's own swell at its shore is the water's; one great wave alone is `comber` of geometry/land/comber.js.)
 *
 * ```js
 * import { MeshLambertMaterial } from 'three';
 * import { mulberry32 } from 'roamwright';
 * import { createReefSurf } from 'roamwright/rendering/water/reef-surf.js';
 *
 * const surf = createReefSurf({ material: new MeshLambertMaterial({ vertexColors: true }), lane: 6, random: mulberry32(9) });
 * scene.add(surf.group); // the reef lies along x, the sand towards -z
 * onFrame(seconds => surf.tick(seconds));
 * ```
 *
 * @level part
 * @need breakers over a reef or a bar at a river's mouth
 * @module
 */
import * as THREE from 'three';
import { GB } from '../../geometry/builder/builder.js';
import { C } from '../../geometry/builder/primitives.js';
import { sampleSurface } from '../../geometry/shapes/sampled-surface.js';

const TROUGH = -0.34, // metres a comb's foot lies under the level it stands on
  THICK = 3.2, // metres of one from its back to its face
  TILES = [21, 6]; // corners along one and across it

/**
 * Builds it.
 *
 * @param {object} options Metres.
 * @param {THREE.Material} options.material What it is drawn with: vertex colours.
 * @param {() => number} options.random Repeatable numbers.
 * @param {number} [options.ranks=3] How many break by turns: each is one draw.
 * @param {number} [options.combs=20] How many a rank has, half on either side of the lane.
 * @param {number} [options.lane=6] Half the breadth of the lane, 0 for none.
 * @param {number} [options.reach=27] How far beyond it the combs stand scattered.
 * @param {number} [options.from=22] Where the nearest rank stands, along z; the rest farther out, `apart` from comb to comb.
 * @param {number} [options.apart=4.1]
 * @param {number} [options.round=0.0038] How the reef bends about what lies behind it: metres by the square of those from the lane.
 * @param {[number, number]} [options.long] The shortest and the longest comb.
 * @param {[number, number]} [options.high] The lowest and the highest.
 * @param {{ foam?: number, water?: number }} [options.tones] sRGB hex.
 * @param {number} [options.beat=0.24] How many times a second a rank rises and breaks.
 * @param {number} [options.runs=7] How far it runs in as it does.
 * @returns {{ group: THREE.Group, tick: (dt: number) => void }} `tick` moves it on by so many seconds.
 */
export function createReefSurf({
  material,
  random,
  ranks = 3,
  combs = 20,
  lane = 6,
  reach = 27,
  from = 22,
  apart = 4.1,
  round = 0.0038,
  long = [5, 13],
  high = [0.45, 1.37],
  tones: { foam = 0xb1cdcc, water = 0x395962 } = {},
  beat = 0.24,
  runs = 7,
}) {
  const group = new THREE.Group(),
    drawn = [],
    between = ([least, most]) => least + random() * (most - least);
  for (let i = 0; i < ranks; i++) {
    const crest = new GB();
    for (let n = 0; n < combs; n++) {
      const side = n % 2 ? 1 : -1,
        row = Math.floor(n / 2),
        span = between(long),
        x = side * (lane + span * 0.5 + random() * reach),
        z = from + apart * row + random() * 4 - x * x * round,
        stands = between(high),
        skew = random() * 2.2 - 1.1;
      sampleSurface(
        crest,
        ...TILES,
        (u, v) => {
          const lip = Math.sin(Math.PI * u) * (1 + 0.14 * Math.sin(26 * u + row) + 0.07 * Math.sin(49 * u + z));
          return [
            x + span * (u - 0.5),
            stands * lip * (1 - (v - 0.34) ** 2 * 5) + TROUGH,
            z + v * THICK + u * skew + 0.26 * Math.sin(u * 8 + x),
          ];
        },
        (u, v) => C(v < 0.22 || (v < 0.51 && random() > 0.37) ? foam : water, 0.32, random),
        { blend: true },
      );
    }
    const mesh = new THREE.Mesh(crest.build(), material);
    group.add(mesh);
    drawn.push(mesh);
  }
  let elapsed = 0;
  const tick = dt => {
    elapsed += dt;
    for (let i = 0; i < ranks; i++) {
      const wave = (elapsed * beat + i / ranks) % 1;
      drawn[i].position.set(0, Math.sin(Math.PI * wave) * 1.38 - 1.52, 3 - runs * wave);
    }
  };
  tick(0);
  return { group, tick };
}
