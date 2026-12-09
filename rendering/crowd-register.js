/**
 * Crowd registration: normalizes crowd member specs into monomorphic `CrowdFigure` instances,
 * assigns seeded tints, caches static ground heights, and appends the group to a world's crowd list,
 * either synchronously (`registerCrowd`) or paced across frames (`registerCrowdPaced`).
 * @module
 */

import * as THREE from 'three';
import { createHash } from '../math/random.js';
import { CrowdFigure } from '../motion/crowd-figure.js';

const GROUND_UNKNOWN = { gx: NaN, gz: NaN, gy: 0, gs: null };
const _tint = new THREE.Color();
const defaultHash = createHash(42);

function initCrowdMembers(list, tones, from, to, { space, groundAt, hash }) {
  for (let i = from; i < to; i++) {
    Object.assign(list[i], GROUND_UNKNOWN);
    const t = tones[(hash(i, 5, 31) * tones.length) | 0],
      k = 0.8 + hash(i, 9, 32) * 0.4;
    const dye = _tint.setHex(t).multiplyScalar(k);
    const g = (list[i] = new CrowdFigure(list[i]));
    g.c1 = dye.clone();
    g.dx = g.bx - g.ax;
    g.dz = g.bz - g.az;
    g.len = Math.hypot(g.dx, g.dz);
    g.pathYaw = Math.atan2(g.dx, g.dz);
    if (g.ground === undefined && !g.sp && !g.legs && !g.r && groundAt) {
      g.ground = groundAt(space, g.ax, g.az);
      g.onGround = true;
    }
  }
}

function makeCrowdEntry(list, cx, cz, range, kind, { beasts, space, press, pressShadow, uniform }) {
  return {
    list,
    beasts,
    herd: null,
    lastDistance: 0,
    cx,
    cz,
    range,
    kind,
    uniform,
    festival: kind === 'fete',
    space,
    hours: '',
    near: false,
    press,
    pressShadow,
  };
}

/**
 * Normalizes a list of plain crowd member records into monomorphic `CrowdFigure` instances,
 * assigns seeded tints from `tones`, caches static ground heights via `groundAt`, and appends
 * the resulting crowd group to `crowds`.
 *
 * @param {object[]} crowds Target crowd list.
 * @param {object[]} list Plain crowd member descriptors (mutated in place into `CrowdFigure`s).
 * @param {number[]} tones sRGB hex cloth/coat palette.
 * @param {number} cx Group centre X (metres).
 * @param {number} cz Group centre Z (metres).
 * @param {number} range Active draw radius around `(cx, cz)` (metres).
 * @param {string} kind Crowd kind identifier (`'city'`, `'camp'`, `'herd'`, etc.).
 * @param {object} [options]
 * @param {object|null} [options.beasts=null] Herd look descriptor (`herdLook`), or `null` for people.
 * @param {string} [options.space='world'] Space identifier containing this crowd.
 * @param {((spaceId: string, x: number, z: number) => number)|null} [options.groundAt=null] Ground height sampler for static standers.
 * @param {(x: number, y: number, salt?: number) => number} [options.hash] Seeded 2D hash for tint selection.
 * @param {number} [options.press=0] Group-wide press depth tier (`0` open, `1` front gathering rank, `2` deep packed press).
 * @param {boolean} [options.pressShadow=true] Whether group members cast shadows when rendered in the packed press tier.
 * @param {string} [options.uniform=kind] Whose uniformed looks they wear (`createLookPicker`), keeping their kind's bearing.
 * @returns {object} Registered crowd record.
 */
export function registerCrowd(
  crowds,
  list,
  tones,
  cx,
  cz,
  range,
  kind,
  { beasts = null, space = 'world', groundAt = null, hash = defaultHash, press = 0, pressShadow = true, uniform = kind } = {},
) {
  initCrowdMembers(list, tones, 0, list.length, { space, groundAt, hash });
  const crowd = makeCrowdEntry(list, cx, cz, range, kind, { beasts, space, press, pressShadow, uniform });
  crowds.push(crowd);
  return crowd;
}

/**
 * Async, frame-paced counterpart to {@link registerCrowd} that initializes members (including terrain height queries)
 * `slice` at a time with `breathe()` between slices so large armies never stall a frame during lazy set raises.
 *
 * @param {object[]} crowds Target crowd list.
 * @param {object[]} list Crowd member specs (mutated into `CrowdFigure` instances).
 * @param {number[]} tones Linear/hex garment tones.
 * @param {number} cx Crowd center X in metres.
 * @param {number} cz Crowd center Z in metres.
 * @param {number} range Visibility radius in metres.
 * @param {string} kind Crowd role/kind.
 * @param {object} [options] Same options as {@link registerCrowd}.
 * @param {() => Promise<unknown>} [breathe] Frame-yield callback.
 * @param {number} [slice=1000] Members initialized between `breathe()` checks.
 * @returns {Promise<object>} The registered crowd entry.
 */
export async function registerCrowdPaced(
  crowds,
  list,
  tones,
  cx,
  cz,
  range,
  kind,
  { beasts = null, space = 'world', groundAt = null, hash = defaultHash, press = 0, pressShadow = true, uniform = kind } = {},
  breathe = async () => {},
  slice = 1000,
) {
  const step = Math.max(1, slice | 0);
  for (let i = 0; i < list.length; i += step) {
    initCrowdMembers(list, tones, i, Math.min(list.length, i + step), { space, groundAt, hash });
    if (i + step < list.length) await breathe();
  }
  const crowd = makeCrowdEntry(list, cx, cz, range, kind, { beasts, space, press, pressShadow, uniform });
  crowds.push(crowd);
  return crowd;
}
