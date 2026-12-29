/**
 * Angular quarry fragments and ground-seated tips of ore or spoil.
 *
 * ```js
 * const { oreTip } = createQuarryOre({ oreTones: [0xb04c29, 0x8c3a20] });
 * oreTip(into, groundAt, 5, 8, 3, mulberry32(17)); // three metres across at (5, 8)
 * ```
 *
 * @level part
 * @need a tip of ore or of spoil beside a mine
 * @module
 */
import * as THREE from 'three';
import { TAU } from '../../math/numbers/scalar.js';
import { dim } from '../../math/numbers/color.js';
import { C } from '../builder/primitives.js';

const ORE_TONES = [0x805941, 0x98664d, 0x6f4e40];
const HOST_TONES = [0xb3a08b, 0x9e917d, 0xc3b39b];

const aVertex = new THREE.Vector3(),
  bVertex = new THREE.Vector3(),
  cVertex = new THREE.Vector3(),
  normal = new THREE.Vector3();
function fracture(rock, a, b, c, color) {
  THREE.Triangle.getNormal(aVertex.fromArray(a), bVertex.fromArray(b), cVertex.fromArray(c), normal);
  for (const point of [a, b, c])
    rock.raw(point[0] + rock.ox, point[1] + rock.oy, point[2] + rock.oz, normal.x, normal.y, normal.z, ...color);
}

function chip(rock, x, y, z, size, rng, tone) {
  const rind = C(tone[Math.floor(rng() * tone.length)], 0.14, rng),
    fresh = dim(rind, 1.25),
    yaw = rng() * TAU,
    width = size * (0.36 + 0.6 * rng()),
    height = size * (0.25 + 0.78 * rng()),
    corners = 4 + Math.floor(rng() * 3),
    shear = (rng() - 0.5) * size * 0.48,
    rim = [],
    top = [];
  for (let i = 0; i < corners; i++) {
    const a = ((i + rng() * 0.65) * TAU) / corners,
      u = Math.cos(a) * size,
      v = Math.sin(a) * width,
      dx = u * Math.cos(yaw) - v * Math.sin(yaw),
      dz = v * Math.cos(yaw) + u * Math.sin(yaw),
      cut = 0.48 + 0.48 * rng();
    rim.push([x + dx, y - height * 0.32, z + dz]);
    top.push([x + dx * cut + shear * Math.cos(yaw), y + height * (0.6 + 0.45 * Math.cos(a)), z + dz * cut + shear * Math.sin(yaw)]);
  }
  for (let i = 0; i < corners; i++) {
    const j = (i + 1) % corners,
      face = i === 1 ? fresh : rind;
    fracture(rock, rim[i], top[i], rim[j], face);
    fracture(rock, top[i], top[j], rim[j], face);
    if (i > 0 && i < corners - 1) fracture(rock, top[0], top[j], top[i], fresh);
  }
}

function tip(rock, ground, x, z, radius, rng, fines, hostShare, buildChip) {
  const yaw = rng() * TAU,
    peak = radius * (0.38 + rng() * 0.11);
  const at = (r, a) => {
    const u = r * radius * (Math.cos(a) + 0.12 * Math.cos(2 * a)),
      v = r * radius * 0.73 * Math.sin(a),
      px = x + u * Math.cos(yaw) - v * Math.sin(yaw),
      pz = z + v * Math.cos(yaw) + u * Math.sin(yaw);
    return [px, ground(px, pz) + peak * Math.max(0, 1 - r), pz];
  };
  const apex = at(0, 0);
  for (let i = 0; i < 14; i++) fracture(rock, apex, at(1, (TAU * (i + 1)) / 14), at(1, (TAU * i) / 14), fines);
  // One overlapping layer of angular fragments backed with fines, then the sparse apron.
  for (let ring = 0; ring <= 6; ring++) {
    const count = ring ? ring * (ring === 6 ? 2 : 6) : 1;
    const offset = rng();
    for (let i = 0; i < count; i++) {
      const r = (ring + rng() * 0.6) / 5.55,
        p = at(r, (TAU * (i + offset + rng() * 0.45)) / count),
        size = radius * (0.064 + rng() * 0.094) * (ring === 6 ? 0.66 : 1);
      buildChip(rock, ...p, size, rng, rng() < hostShare);
    }
  }
}

/**
 * Bind the ore and host rock palettes for a quarry. Both types show fresh cleavage faces
 * through a weathered rind. Ore tips carry less host rock than spoil tips.
 *
 * @param {object} [options]
 * @param {number[]} [options.oreTones] Ore rind colours, as sRGB hex.
 * @param {number[]} [options.hostTones] Host rock rind colours, as sRGB hex.
 * @param {number} [options.oreFines=0x835d49] Colour of the fines beneath ore fragments, as sRGB hex.
 * @param {number} [options.spoilFines=0xa2927b] Colour of the fines beneath spoil fragments, as sRGB hex.
 * @param {number} [options.oreHostShare=0.15] Probability that a chip in an ore tip is host rock.
 * @param {number} [options.spoilHostShare=0.8] Probability that a chip in a spoil tip is host rock.
 * @returns {{oreChip: Function, oreTip: Function}}
 */
export function createQuarryOre({
  oreTones = ORE_TONES,
  hostTones = HOST_TONES,
  oreFines = 0x835d49,
  spoilFines = 0xa2927b,
  oreHostShare = 0.15,
  spoilHostShare = 0.8,
} = {}) {
  /**
   * Append a chip with a nominal radius at a point in the builder's local frame, all in metres.
   * Use the caller's random source so the chip can share a seeded stream with the cart that carries it.
   * @param {object} builder Geometry builder receiving the fragment.
   * @param {number} x The centre's X.
   * @param {number} y The centre's Y.
   * @param {number} z The centre's Z.
   * @param {number} size Nominal radius.
   * @param {() => number} random Seeded source in [0, 1).
   * @param {boolean} [hostRock=false] Use the host rock palette for this chip.
   */
  function oreChip(builder, x, y, z, size, random, hostRock = false) {
    chip(builder, x, y, z, size, random, hostRock ? hostTones : oreTones);
  }

  /**
   * Append a tip with an uneven footprint and an apron of smaller chips.
   * @param {object} builder Geometry builder receiving the tip.
   * @param {(x: number, z: number) => number} ground Ground elevation in the builder's local frame.
   * @param {number} x The centre's X in metres.
   * @param {number} z The centre's Z in metres.
   * @param {number} radius Nominal radius in metres.
   * @param {() => number} random Seeded source in [0, 1).
   * @param {boolean} [spoil=false] Use the spoil fines and host rock mix.
   */
  function oreTip(builder, ground, x, z, radius, random, spoil = false) {
    tip(builder, ground, x, z, radius, random, C(spoil ? spoilFines : oreFines), spoil ? spoilHostShare : oreHostShare, oreChip);
  }

  return { oreChip, oreTip };
}
