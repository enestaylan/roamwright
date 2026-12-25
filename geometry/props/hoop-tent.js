/**
 * A round tent of hides on bent poles, as people build who carry it on their backs: poles stuck in the ground in a ring, bent in at the shoulder and
 * tied together at the crown, and hides hung between them, open at the front. One that has been burnt and thrown down shows its poles.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { hoopTent } from 'roamwright/geometry/props/hoop-tent.js';
 *
 * const into = new GeometryBuilder();
 * hoopTent(into, { wide: 3.9, high: 2.5 });
 * hoopTent(into, { wide: 3.9, high: 2.5, burnt: 0.45, gone: 0.3, fallen: 0.8, seed: 3 });
 * ```
 *
 * @level part
 * @need a round tent of hides, a wigwam or a bender, whole, burnt or fallen in
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { catenaryCanvas } from '../cloth/catenary-canvas.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from './craft.js';
import { limb } from './limb.js';

/** Joints: `door`, the middle of its opening, towards +z; `crown`; `solids`. */
export const hoopTent = definePart(
  'hoopTent',
  {
    wide: [3.9, 0.8, 30, 'm'],
    high: [2.5, 0.5, 15, 'm'],
    shoulder: [0.52, 0.1, 0.95], // how high the poles bend in, a share of that
    poles: [14, 5, 60],
    pole: [0.086, 0.01, 0.6, 'm'],
    door: [2, 0, 20], // how many of the spaces between them are left open
    sag: [0.055, 0, 1, 'm'], // how far a hide hangs in between two
    burnt: [0, 0, 1], // the share of it that a fire has blackened, beside its door
    gone: [0, 0, 1], // the share of its hides that are gone, most of them where it burnt
    fallen: [0, 0, 1], // how far it has come down: 1 flat on the ground
    hide: [0xaa7e59],
    inside: [0x69503c],
    wood: [0x84624a],
    char: [0x3b2a23],
    vary: [0.14, 0, 1],
  },
  (into, own) => {
    const { wide, high, shoulder, poles, pole, door, sag, burnt, gone, fallen, vary, detail } = own,
      chance = mulberry32(own.seed),
      [hide, inside, wood, char] = [own.hide, own.inside, own.wood, own.char].map(value => C(value)),
      black = hide.map((value, k) => lerp(value, char[k], 0.85)),
      shade = color => color.map(value => value * (1 + (chance() - 0.5) * 2 * vary)),
      up = high * lerp(1, 0.13, fallen),
      crown = [fallen * wide * 0.3 * (chance() < 0.5 ? -1 : 1), up, wide * 0.03],
      round = Array.from({ length: poles }, (_, i) => {
        const angle = ((i + door / 2) / poles) * TAU, // the first and the last stand either side of the opening
          [x, z] = [(Math.sin(angle) * wide) / 2, (Math.cos(angle) * wide) / 2],
          share = i / poles,
          stands = high * shoulder * lerp(1, 0.12, fallen) * (1 + (chance() - 0.5) * 0.2);
        return { foot: [x, -0.05, z], bend: [x * 0.88, stands, z * 0.88], charred: burnt > 0 && share < burnt };
      }),
      panes = poles - door;
    within(into, 'wood', own, builder => {
      for (const { foot, bend, charred } of round) {
        const tone = shade(charred ? char : wood),
          sides = detail ? 4 : 6;
        limb(builder, [foot, bend], { thick: pole, tip: 0.85, sides, chance }, tone);
        if (!charred || chance() > 0.7) limb(builder, [bend, bend.map((value, k) => lerp(value, crown[k], 0.55) + (k === 1 ? up * 0.05 : 0)), crown], { thick: pole * 0.85, tip: 0.6, sides, chance }, tone); // prettier-ignore
      }
    });
    within(into, 'cloth', own, builder => {
      for (let i = 0; i < panes; i++) {
        const [here, next] = [round[i], round[i + 1]],
          charred = here.charred && next.charred;
        if (chance() < gone * (charred ? 1.4 : 0.55)) continue;
        const color = shade(charred ? black : hide);
        catenaryCanvas(builder, [here.bend, next.bend, next.foot, here.foot], {
          rows: detail ? 2 : 4,
          columns: 3,
          sag,
          color,
          back: inside,
          seed: own.seed + i,
        });
        if (charred) continue; // its roof has gone with the fire
        const over = (u, v) =>
          crown.map((value, k) => lerp(value, lerp(here.bend[k], next.bend[k], u), v) + (k === 1 ? up * 0.06 * Math.sin(v * Math.PI) : 0));
        sampleSurface(builder, detail ? 2 : 3, detail ? 3 : 6, over, color, { back: inside });
      }
    });
    const front = (door / poles) * Math.PI * wide;
    return {
      door: standAt(own, [0, 0, wide / 2], front, high * shoulder),
      crown: standAt(own, crown, pole, pole),
      solids: [{ ...standAt(own, [0, 0, 0], wide, wide), round: true }],
    };
  },
);
