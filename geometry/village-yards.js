// What lies about a village's houses (`layVillage`): each house's trodden mud toward its road, and a fenced yard behind it, of
// stakes and wattle or rails, with a woodpile, a hen coop on legs or a cabbage and bean patch, sometimes a line of washing, and a
// water barrel by the door. Worker-safe: it fills a house kit's builders and lays colliders, and makes no meshes.
import { dim } from '../math/color.js';
import { pickR } from '../math/random.js';
import { lerp } from '../math/scalar.js';
import { sampleSurface } from './sampled-surface.js';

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
  const { homes, keepOut, ground: Y, kit, builder: SB, color: C, noise, space: sp, addBox } = village;
  const palette = { ...YARD_PALETTE, ...village.palette };
  const yr = village.yardRandom,
    yf = (a, b) => a + yr() * (b - a),
    tim = () => C(pickR(yr, palette.timber), 0.15, yr);
  const hit = (x, z, r, not) =>
    homes.some(o => o !== not && Math.hypot(o.x - x, o.z - z) < r + Math.max(o.w, o.d) / 2) ||
    keepOut.some(o => Math.hypot(o[0] - x, o[1] - z) < r + o[2]);
  for (const h of homes) {
    const cs = Math.cos(h.rot),
      sn = Math.sin(h.rot),
      W_ = (lx, lz) => [h.x + lx * cs + lz * sn, h.z - lx * sn + lz * cs],
      s = h.side,
      YD = yf(4.2, 6),
      YW = h.w + yf(0.6, 2.4);
    const ML = Math.max(2.5, h.off - h.d / 2 - 1.8),
      sd = yr() * 40;
    // the trodden mud from the door toward the road, ragged at its edges, darker and puddled where the noise says
    kit.kitAt(
      SB,
      h.x,
      h.y,
      h.z,
      h.rot,
      0,
      B => {
        sampleSurface(
          B.cloth,
          10,
          6,
          (u, v) => {
            const lx = (u - 0.5) * (h.w + 2) * (1 - 0.35 * v) * (0.8 + 0.4 * noise(u * 3 + sd, v * 3, MUD_EDGE_SEED)),
              lz = -s * (h.d / 2 + 0.1 + v * ML),
              [wx, wz] = W_(lx, lz);
            return [lx, Y(wx, wz) - h.y + (u === 0 || u === 1 || v === 1 ? -0.14 : 0.03 + 0.03 * Math.sin(u * 19) * (v > 0.3 ? 1 : 0)), lz];
          },
          (u, v) => {
            const [wx, wz] = W_((u - 0.5) * h.w, -s * (h.d / 2 + v * ML)),
              n = noise(wx * 0.6, wz * 0.6, MUD_SEED),
              e = Math.min(u, 1 - u, 1 - v) * 4;
            const [dry, dark] = [palette.mudDry, palette.mudDark];
            return n > 0.8
              ? [...palette.puddle]
              : dim([lerp(dry[0], dark[0], n), lerp(dry[1], dark[1], n), lerp(dry[2], dark[2], n)], 0.92 + 0.16 * Math.min(1, 1 - e));
          },
          { flip: s > 0 },
        );
      },
      yr,
    );
    const [yx, yz] = W_(0, s * (h.d / 2 + YD / 2));
    if (hit(yx, yz, Math.max(YD, YW) / 2, h)) continue;
    kit.kitAt(SB, h.x, h.y, h.z, h.rot, 0, (B, R) => fencedYard(village, palette, h, W_, YD, YW, B, R, tim), yr);
    for (const [ax, az, bx, bz] of [
      [-YW / 2, (s * h.d) / 2, -YW / 2, s * (h.d / 2 + YD)],
      [-YW / 2, s * (h.d / 2 + YD), YW / 2, s * (h.d / 2 + YD)],
    ]) {
      const [wa, za] = W_(ax, az),
        [wb, zb] = W_(bx, bz),
        L = Math.hypot(wb - wa, zb - za);
      addBox(sp, (wa + wb) / 2, (za + zb) / 2, L / 2, 0.12, Math.atan2(-(zb - za), wb - wa));
    }
  }
}

// One house's yard, in the house's frame (its door toward -side): three fenced sides (a gate in the third), a woodpile in its far
// corner, a coop with its hens or a patch, maybe a line of washing across it, and a barrel by the back door.
function fencedYard(village, palette, h, W_, YD, YW, B, R, tim) {
  const { ground: Y, kit, shapes: U, transform: TRS, color: C, hens } = village;
  const s = h.side,
    z0 = (s * h.d) / 2,
    z1 = s * (h.d / 2 + YD),
    hy = (lx, lz) => {
      const [wx, wz] = W_(lx, lz);
      return Y(wx, wz) - h.y;
    },
    wattle = R() < 0.5,
    fc = tim();
  const side_ = (ax, az, bx, bz, gap) => {
    const L = Math.hypot(bx - ax, bz - az),
      n = Math.max(2, Math.round(L / 1.15));
    for (let k = 0; k <= n; k++) {
      const t = k / n,
        lx = lerp(ax, bx, t),
        lz = lerp(az, bz, t);
      if (gap && Math.abs(t - 0.5) < 0.18) continue;
      B.wood.box(lx, hy(lx, lz) - 0.25, lz, 0.1, 1.45 + R() * 0.15, 0.1, fc, R() * 0.3, (R() - 0.5) * 0.08, (R() - 0.5) * 0.08);
    }
    const ry = Math.atan2(-(bz - az), bx - ax),
      mx_ = (ax + bx) / 2,
      mz_ = (az + bz) / 2,
      y_ = hy(mx_, mz_);
    if (wattle) {
      for (let k = 0; k < 3; k++)
        B.wood.add(U.box, dim(fc, 1.1 + 0.1 * k), TRS(mx_, y_ + 0.15 + k * 0.33, mz_, L, 0.3, 0.07, ry, 0, (R() - 0.5) * 0.03));
    } else for (const hh of [0.45, 1.05]) B.wood.add(U.box, dim(fc, 1.1), TRS(mx_, y_ + hh, mz_, L, 0.09, 0.05, ry, 0, (R() - 0.5) * 0.04));
  };
  side_(-YW / 2, z0, -YW / 2, z1, false);
  side_(-YW / 2, z1, YW / 2, z1, false);
  side_(YW / 2, z1, YW / 2, z0, true);
  const zc = (z0 + z1) / 2,
    r = R();
  kit.kitPush(-YW / 2 + 1.1, hy(-YW / 2 + 1.1, z1 - s * 0.8), z1 - s * 0.8, s > 0 ? Math.PI : 0);
  village.woodpile(B, R, 6 + ((R() * 5) | 0));
  kit.kitPop();
  if (r < 0.5) {
    const cx = YW / 2 - 1.2,
      cz = z1 - s * 1.1,
      cy = hy(cx, cz); // a hen coop on legs, its birds about the yard
    B.wood.box(cx, cy + 0.4, cz, 1.4, 0.8, 1.0, dim(fc, 1.15));
    B.roof.add(U.box, C(palette.coopRoof, 0.2, R), TRS(cx, cy + 1.2, cz, 1.6, 0.07, 1.25, 0, s * 0.25));
    for (const sx of [-0.6, 0.6]) for (const sz of [-0.4, 0.4]) B.wood.box(cx + sx, cy - 0.1, cz + sz, 0.07, 0.5, 0.07, fc);
    // the hens scratch about the middle of the yard
    hens.push([...W_(0, zc), 3 + ((R() * 3) | 0), Math.min(YW - 2, YD - 1.5) / 2]);
  } else {
    const px = YW / 2 - 1.6,
      pz = zc,
      py = hy(px, pz); // a cabbage and bean patch
    B.cloth.add(U.box, C(palette.soil), TRS(px, py - 0.1, pz, 2.2, 0.16, YD - 1.4));
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < Math.floor(YD - 1.6); b++)
        B.cloth.add(
          kit.lump,
          C(pickR(R, palette.greens), 0.15, R),
          TRS(px - 0.7 + a * 0.7, py + 0.1, pz - (YD - 2) / 2 + b + 0.3, 0.42, 0.3, 0.42, R() * 6),
        );
  }
  if (R() < 0.55) {
    const ay = hy(-YW / 2 + 0.5, zc) + 1.9,
      by = hy(YW / 2 - 0.5, zc) + 1.9;
    for (const [lx, ly] of [
      [-YW / 2 + 0.5, ay],
      [YW / 2 - 0.5, by],
    ])
      B.wood.box(lx, ly - 2.1, zc, 0.09, 2.15, 0.09, fc);
    kit.propWashing(B, R, { ax: -YW / 2 + 0.5, ay, az: zc, bx: YW / 2 - 0.5, by, bz: zc });
  }
  kit.kitBarrel(B, kit.facePut(0, 0, 0), -h.w / 2 + 0.5, z0 + s * 0.55, 0.95, R);
}
