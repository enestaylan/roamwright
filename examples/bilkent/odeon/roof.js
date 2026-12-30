/**
 * The Odeon's roof: the great arch over the stage, the six ribs that run back from it to the rear wall, the stretched skin and the cloths under it, the girders the lamps hang from, and
 * the net of glass between the arch and the front.
 * @module
 */
import { clothBuilder } from 'roamwright/geometry/cloth/hung-cloth.js';
import { ribbedRoof } from 'roamwright/geometry/cloth/ribbed-roof.js';
import { layTruss } from 'roamwright/geometry/towns/lattice-truss.js';
import { layTube } from 'roamwright/geometry/builder/city-tube.js';
import { ARCH, RIBS, STONE, LEVELS, archAt } from './figures.js';

const STEEL = { surface: 'metal', colour: 0xa9b0b4, wear: 0.35 },
  RIB_FOOT = 18.6, // metres: where a rib leaves the cone of tubes that bears it
  WALL_TOP = 16.6,
  RIG = { x0: -15, x1: 1.5, half: 14.5, y: 15.2 }, // the square of girders
  FLAP = 45.3; // where the skin's end meets the arch

const mix = (a, b, share) => a + (b - a) * share;

// From its foot a rib climbs steeply and then lies flatter towards the arch.
function ribLine({ foot: [fx, fz], meets }, parts = 20) {
  const [ax, ay, az] = archAt(meets);
  return Array.from({ length: parts + 1 }, (_, i) => {
    const share = i / parts;
    return [
      mix(fx, ax - 1.4, share),
      mix(RIB_FOOT, ay - 0.5, 1 - (1 - share) ** 1.75) + 1.1 * Math.sin(Math.PI * share),
      mix(fz, az, share),
    ];
  });
}

/**
 * The arch, its ribs with the cones of tubes they stand on, and the square of girders.
 *
 * @param {ReturnType<import('./mason.js').createMason>} mason What they are built into.
 */
export function buildSteel(mason) {
  const { faces, slender, use, box } = mason,
    { half, middle, deep, wide } = ARCH,
    line = Array.from({ length: 73 }, (_, i) => archAt(middle - half + (2 * half * i) / 72));
  layTruss(faces, { ...{ laceInto: slender, line, deep, wide, bay: 3.3, chord: 0.17, lace: 0.075, sides: 8, steel: STEEL }, taper: share => 0.35 + 0.65 * Math.min(1, 9 * Math.min(share, 1 - share)) }); // prettier-ignore
  for (const z of [middle - half, middle + half])
    box(ARCH.foot - 1.7, ARCH.foot + 1.7, z - 1.6, z + 1.6, -9, ARCH.y + 0.1, {
      stuff: { ...STONE, surface: 'concrete', colour: 0xaaa59a },
    });
  for (const rib of RIBS) {
    const points = ribLine(rib),
      [x, y, z] = points[0],
      out = Math.hypot(x, z);
    layTruss(slender, { ...{ line: points, deep: 1.7, wide: 1.25, bay: 1.9, chord: 0.085, lace: 0.036, steel: STEEL }, taper: share => Math.min(1, 0.45 + share * 5) }); // prettier-ignore
    // four tubes spread from one point of the wall to bear it, stayed outward
    use(STEEL, slender);
    const foot = [x * (45.4 / out), WALL_TOP, z * (45.4 / out)],
      [ox, oz] = [x / out, z / out];
    for (const [across, along] of [
      [-1.3, -1],
      [1.3, -1],
      [-1, 1.6],
      [1, 1.6],
    ])
      // prettier-ignore
      layTube(slender, [foot, [x - oz * across - ox * along, y + 0.35 + along * 0.4, z + ox * across - oz * along]], 0.07, { sides: 6 });
    slender.turned(foot, [[0.3, -0.3], [0.3, 0.05], [0.12, 0.2]], { sides: 12 }); // prettier-ignore
    layTube(slender, [[x, y, z], [x + ox * 4.5, WALL_TOP - 3.2, z + oz * 4.5]], 0.035, { sides: 5 }); // prettier-ignore
  }
  buildRig(mason);
}

// The square of girders over the first rows: lamps in pairs, black boxes that speak, all on cables from the arch and the ribs.
function buildRig({ slender, use }) {
  const { x0, x1, half, y } = RIG,
    corners = [[x0, -half], [x0, half], [x1, half], [x1, -half]], // prettier-ignore
    grey = { surface: 'metal', colour: 0x8d9395, wear: 0.4 },
    black = { surface: 'metal', colour: 0x1d1f21, wear: 0.4 };
  corners.forEach(([ax, az], i) => {
    const [bx, bz] = corners[(i + 1) % 4],
      long = Math.hypot(bx - ax, bz - az),
      [wx, wz] = [(bx - ax) / long, (bz - az) / long];
    layTruss(slender, { line: [[ax, y, az], [bx, y, bz]], wide: 0.75, deep: 0.8, bay: 0.95, chord: 0.045, lace: 0.02, steel: grey }); // prettier-ignore
    use(black, slender);
    for (let u = 2; u < long - 1; u += 2.6)
      for (const off of [-0.2, 0.2]) {
        const [px, pz] = [ax + wx * (u + off), az + wz * (u + off)],
          [ix, iz] = [-(px + 7) * 0.05 + 0.25, -pz * 0.012];
        layTube(slender, [[px, y - 0.9, pz], [px + ix, y - 1.3, pz + iz]], 0.12, { sides: 9 }); // prettier-ignore
        layTube(slender, [[px, y - 0.75, pz], [px, y - 0.95, pz]], 0.025, { sides: 4 }); // prettier-ignore
      }
    if (i % 2 === 0) for (const u of [long * 0.3, long * 0.7]) slender.bar([ax + wx * u - 0.8, y - 1.3, az + wz * u], [ax + wx * u + 0.8, y - 1.3, az + wz * u], 0.42); // prettier-ignore
    // and what it hangs from
    use({ ...black, colour: 0x3a3d40 }, slender);
    layTube(slender, [[ax, y, az], [ax + (ax < -10 ? -4 : 3), ax < -10 ? 25 : archAt(az)[1] - 3.6, az]], 0.03, { sides: 4 }); // prettier-ignore
  });
}

/** @returns {{ skin: ReturnType<typeof clothBuilder>, sheets: ReturnType<typeof clothBuilder> }} The stretched skin and the cloths that hang under it, with tags the wind reads. */
export function buildCloth() {
  const [skin, sheets] = [clothBuilder(), clothBuilder()],
    end = ([fx, fz], side) =>
      Array.from({ length: 21 }, (_, i) => {
        const share = i / 20,
          [ax, ay, az] = archAt(FLAP * side);
        return [mix(fx, ax - 0.8, share), mix(RIB_FOOT, ay, share) - 0.5 * Math.sin(Math.PI * share), mix(fz, az, share)];
      }),
    lines = [end(RIBS[0].foot, 1), ...RIBS.map(rib => ribLine(rib)), end(RIBS.at(-1).foot, -1)],
    bays = lines.length - 1;
  ribbedRoof(skin, {
    ...{ ribs: lines, colour: 0xe4dac8, dip: 1.3, over: 0.25, bow: 3.4, bowEnd: 1.4, seed: 7 },
    bows: Array.from({ length: bays }, (_, i) => (i === 0 || i === bays - 1 ? 0 : 3.6)),
  });
  ribbedRoof(sheets, {
    ...{ ribs: lines.slice(1, -1), dip: 1.3, over: 0.25, bow: 3.4, seed: 11, skin: false },
    sheets: [
      // long strips in rows by the arch, loops of cloth behind them
      { rows: 6, from: 0.74, to: 0.985, wide: 0.8, long: 2.3, ragged: 0.4, gap: 0.55, under: 0.5, colour: 0xe3cc9e, missing: 0.12 },
      {
        kind: 'swags',
        rows: 19,
        from: 0.2,
        to: 0.73,
        wide: 2.5,
        long: 1.9,
        sag: 1.3,
        gap: 0.1,
        under: 0.7,
        colour: 0xe6d1a6,
        missing: 0.04,
      },
    ],
  });
  return { skin, sheets };
}

const PANE_CELL = 1.5, // metres of its mesh
  NODES = [-FLAP + 1, -27, -9.4, 9.4, 27, FLAP - 1];

/** @returns {{ position: Float32Array, normal: Float32Array, uv: Float32Array, index: Uint32Array, edge: number[][] }} The net from the arch down to its free edge, `uv` in metres. */
export function glassNet() {
  const wide = NODES.at(-1) * 2,
    columns = Math.ceil(wide / PANE_CELL),
    down = 8,
    position = [],
    uv = [],
    index = [];
  // held by a node every eighteen metres, it hangs up in a bow between them
  const lower = z => {
      let i = 1;
      while (i + 1 < NODES.length && z > NODES[i]) i++;
      const share = (z - NODES[i - 1]) / (NODES[i] - NODES[i - 1]),
        near = 1 - Math.abs(z) / NODES.at(-1);
      return [mix(9.6, 17.6, Math.min(1, near * 1.6)), 15.4 + 1.9 * 4 * share * (1 - share), z];
    },
    edge = [];
  for (let i = 0; i <= columns; i++) {
    const z = -wide / 2 + (wide * i) / columns,
      [ax, ay] = archAt(z),
      top = [ax + 1.4, ay - 1.2, z],
      foot = lower(z),
      long = Math.hypot(foot[0] - top[0], foot[1] - top[1]);
    edge.push(foot);
    for (let k = 0; k <= down; k++) {
      const share = k / down;
      position.push(
        mix(top[0], foot[0], share) + Math.sin(Math.PI * share) * 0.9,
        mix(top[1], foot[1], share) - Math.sin(Math.PI * share) * 1.1,
        z,
      );
      uv.push(z + wide, long * (1 - share));
    }
  }
  for (let i = 0; i < columns; i++)
    for (let k = 0; k < down; k++) {
      const a = i * (down + 1) + k;
      index.push(a, a + 1, a + down + 1, a + 1, a + down + 2, a + down + 1);
    }
  return { position: new Float32Array(position), uv: new Float32Array(uv), index: new Uint32Array(index), edge };
}

/**
 * The cables along the net's edge and the stays that tie its nodes to the front's walls.
 *
 * @param {ReturnType<import('./mason.js').createMason>} mason What they are built into.
 */
export function buildStays(mason) {
  const { slender, use } = mason;
  const { edge } = glassNet();
  use({ surface: 'metal', colour: 0x4a4e50, wear: 0.4 }, slender);
  layTube(slender, edge, 0.045, { sides: 6 });
  for (const z of NODES.slice(1, -1)) {
    const [x, y] = edge.reduce((best, point) => (Math.abs(point[2] - z) < Math.abs(best[2] - z) ? point : best)),
      node = [x, y - 0.35, z];
    slender.turned([x, y - 0.5, z], [[0.02, 0], [0.16, 0.12], [0.16, 0.3], [0.02, 0.42]], { sides: 10 }); // prettier-ignore
    for (const to of [[10, LEVELS.stage + 12, z * 1.02], [12.5, 12.5, z + 1.6], [12.5, 12.5, z - 1.6]]) layTube(slender, [node, to], 0.03, { sides: 5 }); // prettier-ignore
  }
}
