/**
 * What lies about a village's houses (`layVillage`): each house's trodden mud toward its road, and a fenced yard behind it, of stakes
 * and wattle or rails, with a woodpile, a hen coop on legs or a cabbage and bean patch, sometimes a line of washing, and a water
 * barrel by the door. Worker-safe: it fills a house kit's builders and lays colliders, and makes no meshes.
 *
 * @level place
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { pickR } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

/** The yards' colours: fence timber, the trodden mud (from dry to dark, and its puddles), a coop's roof, a patch's soil and its greens. */
export const YARD_PALETTE = {
  timber: [0x5a4a38, 0x4a3c2e, 0x6a5842],
  mudDry: [0.165, 0.12, 0.075],
  mudDark: [0.225, 0.16, 0.098],
  puddle: [0.1, 0.088, 0.07],
  coopRoof: 0x4f4335,
  soil: 0x3a2c20,
  greens: [0x4a6a2c, 0x5a7a34, 0x3c5a26],
};
// The value noise's seeds of the mud's outline and of its colour
const MUD_EDGE_SEED = 6203,
  MUD_SEED = 6202;

/**
 * The trodden mud and fenced yard of every house of a village, drawn from the village's yard stream.
 * @param {object} village - What `layVillage` hands its hooks: its `homes`, `keepOut`, `hens`, `yardRandom`, `kit`, `builder`,
 * `shapes`, `transform`, `color`, `noise`, `woodpile`, `ground`, `space`, `addBox` and `palette` ({@link YARD_PALETTE}).
 */
export function layVillageYards(village) {
  const { homes, keepOut, ground: groundAt, kit, builder: builders, color: colourOf, noise, space, addBox } = village;
  const palette = { ...YARD_PALETTE, ...village.palette };
  const yardRandom = village.yardRandom,
    between = (a, b) => a + yardRandom() * (b - a),
    timber = () => colourOf(pickR(yardRandom, palette.timber), 0.15, yardRandom);
  const hit = (x, z, r, not) =>
    homes.some(o => o !== not && Math.hypot(o.x - x, o.z - z) < r + Math.max(o.w, o.d) / 2) ||
    keepOut.some(o => Math.hypot(o[0] - x, o[1] - z) < r + o[2]);
  for (const home of homes) {
    const cos = Math.cos(home.rot),
      sin = Math.sin(home.rot),
      worldAt = (lx, lz) => [home.x + lx * cos + lz * sin, home.z - lx * sin + lz * cos],
      side = home.side,
      yardDepth = between(4.2, 6),
      yardWidth = home.w + between(0.6, 2.4);
    const mudLength = Math.max(2.5, home.off - home.d / 2 - 1.8),
      noiseShift = yardRandom() * 40;
    // the trodden mud from the door toward the road, ragged at its edges, darker and puddled where the noise says
    kit.kitAt(
      builders,
      home.x,
      home.y,
      home.z,
      home.rot,
      0,
      B => {
        sampleSurface(
          B.cloth,
          10,
          6,
          (u, v) => {
            const lx = (u - 0.5) * (home.w + 2) * (1 - 0.35 * v) * (0.8 + 0.4 * noise(u * 3 + noiseShift, v * 3, MUD_EDGE_SEED)),
              lz = -side * (home.d / 2 + 0.1 + v * mudLength),
              [wx, wz] = worldAt(lx, lz);
            return [
              lx,
              groundAt(wx, wz) - home.y + (u === 0 || u === 1 || v === 1 ? -0.14 : 0.03 + 0.03 * Math.sin(u * 19) * (v > 0.3 ? 1 : 0)),
              lz,
            ];
          },
          (u, v) => {
            const [wx, wz] = worldAt((u - 0.5) * home.w, -side * (home.d / 2 + v * mudLength)),
              n = noise(wx * 0.6, wz * 0.6, MUD_SEED),
              e = Math.min(u, 1 - u, 1 - v) * 4;
            const [dry, dark] = [palette.mudDry, palette.mudDark];
            return n > 0.8
              ? [...palette.puddle]
              : dim([lerp(dry[0], dark[0], n), lerp(dry[1], dark[1], n), lerp(dry[2], dark[2], n)], 0.92 + 0.16 * Math.min(1, 1 - e));
          },
          { flip: side > 0 },
        );
      },
      yardRandom,
    );
    const [yx, yz] = worldAt(0, side * (home.d / 2 + yardDepth / 2));
    if (hit(yx, yz, Math.max(yardDepth, yardWidth) / 2, home)) continue;
    kit.kitAt(
      builders,
      home.x,
      home.y,
      home.z,
      home.rot,
      0,
      (B, R) => fencedYard(village, palette, home, worldAt, yardDepth, yardWidth, B, R, timber),
      yardRandom,
    );
    for (const [ax, az, bx, bz] of [
      [-yardWidth / 2, (side * home.d) / 2, -yardWidth / 2, side * (home.d / 2 + yardDepth)],
      [-yardWidth / 2, side * (home.d / 2 + yardDepth), yardWidth / 2, side * (home.d / 2 + yardDepth)],
    ]) {
      const [wa, za] = worldAt(ax, az),
        [wb, zb] = worldAt(bx, bz),
        L = Math.hypot(wb - wa, zb - za);
      addBox(space, (wa + wb) / 2, (za + zb) / 2, L / 2, 0.12, Math.atan2(-(zb - za), wb - wa));
    }
  }
}

// One house's yard, in the house's frame (its door toward -side): three fenced sides (a gate in the third), a woodpile in its far
// corner, a coop with its hens or a patch, maybe a line of washing across it, and a barrel by the back door.
function fencedYard(village, palette, home, worldAt, yardDepth, yardWidth, builders, random, timber) {
  const { ground: groundAt, kit, shapes, transform: placed, color: colourOf, hens } = village;
  const side = home.side,
    z0 = (side * home.d) / 2,
    z1 = side * (home.d / 2 + yardDepth),
    groundUnder = (lx, lz) => {
      const [wx, wz] = worldAt(lx, lz);
      return groundAt(wx, wz) - home.y;
    },
    wattle = random() < 0.5,
    fenceColour = timber();
  const fence = (ax, az, bx, bz, gap) => {
    const length = Math.hypot(bx - ax, bz - az),
      n = Math.max(2, Math.round(length / 1.15));
    for (let k = 0; k <= n; k++) {
      const t = k / n,
        lx = lerp(ax, bx, t),
        lz = lerp(az, bz, t);
      if (gap && Math.abs(t - 0.5) < 0.18) continue;
      builders.wood.box(
        lx,
        groundUnder(lx, lz) - 0.25,
        lz,
        0.1,
        1.45 + random() * 0.15,
        0.1,
        fenceColour,
        random() * 0.3,
        (random() - 0.5) * 0.08,
        (random() - 0.5) * 0.08,
      );
    }
    const ry = Math.atan2(-(bz - az), bx - ax),
      middleX = (ax + bx) / 2,
      middleZ = (az + bz) / 2,
      foot = groundUnder(middleX, middleZ);
    if (wattle) {
      for (let k = 0; k < 3; k++)
        builders.wood.add(
          shapes.box,
          dim(fenceColour, 1.1 + 0.1 * k),
          placed(middleX, foot + 0.15 + k * 0.33, middleZ, length, 0.3, 0.07, ry, 0, (random() - 0.5) * 0.03),
        );
    } else
      for (const hh of [0.45, 1.05])
        builders.wood.add(
          shapes.box,
          dim(fenceColour, 1.1),
          placed(middleX, foot + hh, middleZ, length, 0.09, 0.05, ry, 0, (random() - 0.5) * 0.04),
        );
  };
  fence(-yardWidth / 2, z0, -yardWidth / 2, z1, false);
  fence(-yardWidth / 2, z1, yardWidth / 2, z1, false);
  fence(yardWidth / 2, z1, yardWidth / 2, z0, true);
  const middleZ = (z0 + z1) / 2,
    r = random();
  kit.kitPush(-yardWidth / 2 + 1.1, groundUnder(-yardWidth / 2 + 1.1, z1 - side * 0.8), z1 - side * 0.8, side > 0 ? Math.PI : 0);
  village.woodpile(builders, random, 6 + ((random() * 5) | 0));
  kit.kitPop();
  if (r < 0.5) {
    const cx = yardWidth / 2 - 1.2,
      cz = z1 - side * 1.1,
      cy = groundUnder(cx, cz); // a hen coop on legs, its birds about the yard
    builders.wood.box(cx, cy + 0.4, cz, 1.4, 0.8, 1.0, dim(fenceColour, 1.15));
    builders.roof.add(shapes.box, colourOf(palette.coopRoof, 0.2, random), placed(cx, cy + 1.2, cz, 1.6, 0.07, 1.25, 0, side * 0.25));
    for (const sx of [-0.6, 0.6]) for (const sz of [-0.4, 0.4]) builders.wood.box(cx + sx, cy - 0.1, cz + sz, 0.07, 0.5, 0.07, fenceColour);
    // the hens scratch about the middle of the yard
    hens.push([...worldAt(0, middleZ), 3 + ((random() * 3) | 0), Math.min(yardWidth - 2, yardDepth - 1.5) / 2]);
  } else {
    const px = yardWidth / 2 - 1.6,
      pz = middleZ,
      py = groundUnder(px, pz); // a cabbage and bean patch
    builders.cloth.add(shapes.box, colourOf(palette.soil), placed(px, py - 0.1, pz, 2.2, 0.16, yardDepth - 1.4));
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < Math.floor(yardDepth - 1.6); b++)
        builders.cloth.add(
          kit.lump,
          colourOf(pickR(random, palette.greens), 0.15, random),
          placed(px - 0.7 + a * 0.7, py + 0.1, pz - (yardDepth - 2) / 2 + b + 0.3, 0.42, 0.3, 0.42, random() * 6),
        );
  }
  if (random() < 0.55) {
    const ay = groundUnder(-yardWidth / 2 + 0.5, middleZ) + 1.9,
      by = groundUnder(yardWidth / 2 - 0.5, middleZ) + 1.9;
    for (const [lx, ly] of [
      [-yardWidth / 2 + 0.5, ay],
      [yardWidth / 2 - 0.5, by],
    ])
      builders.wood.box(lx, ly - 2.1, middleZ, 0.09, 2.15, 0.09, fenceColour);
    kit.propWashing(builders, random, { ax: -yardWidth / 2 + 0.5, ay, az: middleZ, bx: yardWidth / 2 - 0.5, by, bz: middleZ });
  }
  kit.kitBarrel(builders, kit.facePut(0, 0, 0), -home.w / 2 + 0.5, z0 + side * 0.55, 0.95, random);
}
