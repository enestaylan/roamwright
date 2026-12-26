/**
 * The arms and packs a crowd's people wear about them, as pieces of gear (crowd-dress.js): what hangs at a belt, lies across a back or is
 * strapped to an arm, each to be known by its outline. Sizes are of a grown figure, metres; the back is behind (-z), the sword's hand at +x.
 *
 * @level whole
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { loft } from './figure-sculpt.js';
import { loinPelt, shortPelt, shoulderPelt } from './crowd-pelts.js';
import { C, TRS, stick } from '../builder/primitives.js';
import { forgeBlade } from '../props/forged-blade.js';
import { buildTool, toolOf } from '../props/build-tool.js';
import { buildPutAway, inHand } from './carried-tools.js';
import { HAND_L, HAND_R } from '../bodies/figure-bones.js';

const BACK = -0.215, // how far behind the middle lies what is slung over a cloak or a pelt
  HIP = 0.17, // how far out from the middle a hip carries a scabbard
  WOOD = 0x5a4431,
  STEEL = 0x9fa2a6,
  SHOULDER = 2; // the left upper arm, which hangs whatever the elbow does

/** A strap across the breast, from the right shoulder to the left hip: what is slung on the back hangs by it. */
const strap = (builder, kit) => stick(builder, [0.13, 1.45, 0.1], [-0.12, 1.12, 0.165], 0.022, kit.belt);

/**
 * A tool on somebody of a crowd: in the hand, or put away as its row's `hold` says.
 *
 * @param {import('../builder/builder.js').GB} builder The crowd figure's builder.
 * @param {object} kit What every piece of gear is given (crowd-dress.js): `sx`, how far out the arms hang, metres; `low`, whether the figure
 *   is one seen from afar; `iron` and `belt`, the colors of its metal and its leather; `kinds`, the world's own list of kinds.
 * @param {object} carried
 * @param {string} carried.tool Its name: one of the engine's (props/tool-kinds.js), or a world's own.
 * @param {'hand' | 'hip' | 'belt' | 'back'} [carried.on='hand'] Where it is carried. All else is what is told of the tool (buildTool).
 */
export function carriedInCrowd(builder, kit, { tool: name, on = 'hand', ...own }) {
  const { sx, low, iron, belt } = kit,
    tool = toolOf(name, kit.kinds),
    { hold } = tool,
    detail = low ? 1 : 0,
    tagged = (hex, tag) => {
      const color = C(hex);
      builder.tags?.set(color, tag);
      return color;
    },
    stuffs = {
      wood: C(WOOD),
      steel: tagged(STEEL, kit.plateTag),
      leather: belt,
      iron,
      metal: iron,
      cloth: tagged(kit.dyeColor, kit.linenTag),
    };
  if (on === 'hand') {
    for (const side of hold.both ? [1, -1] : [hold.left || hold.flat ? -1 : 1])
      buildTool(builder, tool, { ...own, at: inHand(hold, { sx }, side), bone: side > 0 ? HAND_R : HAND_L, detail }, { stuffs });
    return;
  }
  if (!PLACES.includes(on)) throw new Error(`A crowd carries nothing on "${on}": a tool is on its ${PLACES.join(', ')} or in its hand`);
  for (const side of on === 'belt' && hold.both ? [1, -1] : [1])
    buildPutAway(builder, tool, {
      place: on,
      bearer: { sx, hipX: HIP, backZ: BACK, cloaked: true },
      bones: { worn: 0, tool: 0, back: 0 },
      side,
      detail,
      stuffs,
      own,
    });
  if (on === 'back') strap(builder, kit);
}
const PLACES = ['hip', 'belt', 'back'];

/** A quiver of hide at the right shoulder blade. */
function quiver(builder, { low, belt }) {
  const hide = C(0x6a4c33),
    [x, y, z] = [0.13, 1.02, BACK + 0.012];
  stick(builder, [x + 0.02, y - 0.03, z], [x + 0.075, y + 0.44, z], 0.088, hide);
  stick(builder, [x + 0.07, y + 0.4, z], [x + 0.077, y + 0.45, z], 0.096, belt);
  const shafts = low ? 3 : 7;
  for (let i = 0; i < shafts; i++) {
    const [dx, dz] = [0.026 * Math.sin(i * 2.4), 0.024 * Math.cos(i * 2.4)],
      foot = [x + 0.075 + dx, y + 0.42, z + dz],
      top = [x + 0.09 + dx * 1.3, y + 0.56 + 0.02 * Math.sin(i * 5), z + dz * 1.2];
    stick(builder, foot, top, 0.007, C(0xa08a62));
    stick(builder, [top[0] - 0.006, top[1] - 0.055, top[2]], top, 0.026, C(i % 3 ? 0x2a2622 : 0xb5ab98));
  }
}

/** A crossbow's case of quarrels at the right hip. */
function quarrelCase(builder, kit) {
  builder.add(kit.shapes.box, C(0x553f2c), TRS(0.215, 0.84, 0.03, 0.07, 0.2, 0.12));
}

// One feather, its shaft pale and its vane black, from `foot` to `tip`.
function feather(builder, foot, tip, low, flat = [0, 0.59, 0.807]) {
  stick(builder, foot, tip, 0.006, C(0x8a8274));
  // the vane, broadest past its middle and turned to be seen from before and behind
  forgeBlade(
    builder,
    [
      [0.16, 0.008],
      [0.45, 0.034],
      [0.8, 0.038],
      [1.04, 0.004],
    ].map(([along, broad]) => [...foot.map((v, k) => lerp(v, tip[k], along)), broad]),
    { steel: C(0x1b1a20), flat, thick: 0.005, steps: low ? 1 : 3 },
  );
}

// A shield slung from the left shoulder, so that it stands upright however the arm is bent; `tall` and `broad`, bent round its bearer in so many staves; `rib` bands cross it.
function bentShield(builder, kit, { tall, broad, colour, tag = 0, rib, ribs = 0, foot = 0.42, bend = 0.62 }) {
  const staves = kit.low ? 3 : 7,
    x = -kit.sx - 0.115,
    face = C(colour),
    radius = broad / (2 * Math.sin(bend));
  builder.bone = SHOULDER;
  builder.tv = tag;
  for (let i = 0; i < staves; i++) {
    const a = lerp(-bend, bend, (i + 0.5) / staves);
    builder.add(
      kit.shapes.box,
      face,
      TRS(x - radius * (Math.cos(a) - Math.cos(bend)), foot, 0.03 + radius * Math.sin(a), 0.014, tall, (2.08 * radius * bend) / staves, a),
    );
  }
  builder.tv = 0;
  for (let r = 0; r < ribs; r++) {
    const y = foot + tall * ((r + 0.5) / ribs);
    for (let i = 0; i < staves; i++) {
      const a = lerp(-bend, bend, (i + 0.5) / staves);
      builder.add(
        kit.shapes.box,
        C(rib),
        TRS(
          x - 0.008 - radius * (Math.cos(a) - Math.cos(bend)),
          y,
          0.03 + radius * Math.sin(a),
          0.014,
          0.024,
          (2.08 * radius * bend) / staves,
          a,
        ),
      );
    }
  }
  if (!ribs)
    builder.add(kit.shapes.sph, kit.iron, TRS(x - radius * (1 - Math.cos(bend)) - 0.012, foot + tall * 0.5, 0.03, 0.05, 0.13, 0.13));
}

/** A tall shield of planks in its bearer's colour, bent round him. */
const towerShield = (builder, kit) => bentShield(builder, kit, { tall: 1.02, broad: 0.6, colour: kit.dyeColor, foot: 0.32 });

/** A shield of woven withies, light and tawny. */
const wickerShield = (builder, kit) =>
  bentShield(builder, kit, {
    tall: 0.74,
    broad: 0.52,
    colour: 0xa88a58,
    tag: kit.linenTag,
    rib: 0x74592f,
    ribs: kit.low ? 3 : 7,
    foot: 0.5,
    bend: 0.5,
  });

/** A round shield of rawhide, its rim bound with fur-dark hide and hung with two feathers. */
function hideShield(builder, kit) {
  const x = -kit.sx - 0.1,
    y = 0.88;
  builder.bone = HAND_L;
  builder.tv = kit.leatherTag;
  builder.add(kit.shapes.cyl16, C(0x9b8460), TRS(x, y, 0.02, 0.56, 0.018, 0.56, 0, 0, Math.PI / 2));
  builder.add(kit.shapes.cyl16, C(0x45352a), TRS(x + 0.006, y, 0.02, 0.61, 0.012, 0.61, 0, 0, Math.PI / 2));
  builder.add(kit.shapes.cyl16, C(kit.dyeColor), TRS(x - 0.012, y, 0.02, 0.24, 0.012, 0.24, 0, 0, Math.PI / 2));
  builder.tv = 0;
  if (kit.low) return;
  for (const z of [-0.07, 0.1]) feather(builder, [x - 0.02, y - 0.24, z], [x - 0.035, y - 0.46, z - 0.01], false, [1, 0, 0]);
}

/** Feathers bound into the hair behind, black at the tip. */
function feathers(builder, { low }) {
  builder.bone = 1;
  for (const [x, lean, long] of low
    ? [[0.05, 0.16, 0.2]]
    : [
        [0.05, 0.16, 0.2],
        [0.03, 0.02, 0.17],
      ]) {
    const foot = [x, 1.71, -0.115],
      tip = [x + lean * long, 1.71 + long * 0.75, -0.115 - long * 0.55];
    feather(builder, foot, tip, low);
  }
}

/** Quills bristling out of the hair all over the crown and down behind it, dark with pale tips. */
function quills(builder, { low, shapes }) {
  builder.bone = 1;
  const rows = low
    ? [
        [0.55, 5],
        [1.15, 7],
      ]
    : [
        [0.25, 5],
        [0.65, 9],
        [1.05, 12],
        [1.45, 11],
      ];
  for (const [lean, count] of rows)
    for (let i = 0; i < count; i++) {
      const round = ((i + 0.5 * (lean > 1 ? 1 : 0)) / count) * 2 * Math.PI,
        [x, y, z] = [Math.sin(lean) * Math.sin(round), Math.cos(lean), Math.sin(lean) * Math.cos(round)];
      if (z > 0.55) continue; // none hangs before the face
      const foot = [0.082 * x, 1.7 + 0.085 * y, -0.012 + 0.1 * z],
        long = 0.1 + 0.035 * Math.sin(i * 7 + lean * 9),
        at = share => [foot[0] + x * long * share, foot[1] + y * long * share, foot[2] + (z - 0.25) * long * share];
      stick(builder, foot, at(0.7), 0.0085, C(0x1d1714), shapes.cyl6);
      stick(builder, at(0.7), at(1), 0.006, C(0xb9ab8c), shapes.cone6);
    }
}

/** Teeth and small bones knotted to the ends of braids, over the breast on either side. */
function braidBones(builder, { low, shapes }) {
  const bone = C(0xcfc3a4);
  for (const side of [-1, 1])
    for (let i = 0; i < (low ? 1 : 3); i++)
      builder.add(
        shapes.sph,
        bone,
        TRS(side * (0.085 + 0.022 * i), 1.385 - 0.028 * i, 0.128 - 0.012 * i, 0.013, 0.05, 0.013, 0, 0.3, side * 0.35),
      );
}

/** Tusks that rise from the lower jaw past the upper lip. */
function tusks(builder, { shapes }) {
  builder.bone = 1;
  for (const side of [-1, 1]) {
    builder.add(shapes.cyl6, C(0xc9bd9a), TRS(side * 0.02, 1.588, 0.1, 0.009, 0.018, 0.009, 0, 0.12, -side * 0.1));
    builder.add(shapes.cone6, C(0xd9d0b4), TRS(side * 0.022, 1.605, 0.102, 0.0085, 0.02, 0.0085, 0, 0, side * 0.05));
  }
}

/** A blanket roll and a small pack, high on the back. */
function backpack(builder, kit) {
  const { low, leatherTag, belt } = kit,
    hide = C(0x5b4a38),
    roll = C(0x6d6655);
  builder.tv = leatherTag;
  loft(
    builder,
    0,
    0,
    BACK - 0.05,
    [
      [1.05, 0.02, 0.02, 0, 0, hide, 0],
      [1.06, 0.145, 0.075, 0, 0, hide, 0],
      [1.2, 0.16, 0.092, 0, 0, hide, 0],
      [1.35, 0.14, 0.075, 0, 0, hide, 0],
      [1.37, 0.02, 0.02, 0, 0, hide, 0],
    ],
    low ? 6 : 12,
  );
  builder.tv = 0;
  stick(builder, [-0.23, 1.44, BACK - 0.03], [0.23, 1.44, BACK - 0.03], 0.125, roll);
  for (const s of [-1, 1]) {
    stick(builder, [s * 0.13, 1.44, BACK - 0.096], [s * 0.13, 1.09, BACK - 0.13], 0.018, belt);
    stick(builder, [s * 0.115, 1.46, 0.075], [s * 0.15, 1.18, 0.13], 0.03, belt);
  }
}

/** The pieces, by the names a look's `gear` calls them by (`CROWD_GEAR`, crowd-dress.js). */
export const CROWD_ARMS = Object.freeze({
  quiver,
  quarrelCase,
  towerShield,
  wickerShield,
  hideShield,
  feathers,
  braidBones,
  quills,
  shoulderPelt,
  shortPelt,
  loinPelt,
  tusks,
  backpack,
});
