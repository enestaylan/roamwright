/**
 * A stand that a club, a charity or a party of friends sets up in a square for a day: tables in a row under cloths with its name, leaflets on them, chairs behind, banners that roll out of their cases
 * at its sides, a tent over it or none, a loudspeaker, feather flags. Its parts are those of `stand-parts.js`; it tells where those who keep it stand and sit, and where those stop who ask. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildClubStand } from 'roamwright/geometry/towns/club-stand.js';
 *
 * const faces = new CityFaces();
 * const { keepers, visitors } = buildClubStand(
 *   faces,
 *   { name: 'CHESS SOCIETY', cloth: 0x1f3f2f, tent: null, rollUps: [{ print: { words: [{ text: 'PLAY', at: 0.7, high: 0.1 }] } }] },
 *   { x: 4, z: -2, turn: 0.3 },
 * );
 * keepers[0]; // { x, z, turn, seated }
 * ```
 *
 * @level whole
 * @need a club's stand on a campus, an information stand in a square, a table of a fair with people at it
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { standTurned } from '../builder/city-frame.js';
import { STAND_PARTS } from './stand-parts.js';

/**
 * @typedef {object} ClubStand
 * @property {string} [name=''] Its name on the cloth: capitals and digits. @property {string} [says=''] A smaller line under it.
 * @property {number} [tables=1] How many, side by side. @property {number[]} [size=[1.6, 0.7]] Of each, `[long, deep]`, metres.
 * @property {number} [cloth=0x1f3f7a] The colour of the cloths, sRGB. @property {number} [ink=0xf4f2ea] What the name is printed in.
 * @property {number} [heaps=4] Heaps of leaflets on each table. @property {number[]} [papers] Their colours, sRGB.
 * @property {number} [chairs=2] Folding chairs behind them. @property {number} [chair=0xe6e4dc] Their colour, sRGB.
 * @property {object | null} [tent=null] A tent over it, as `marketTent` takes it; `{}` for a plain white one.
 * @property {object[]} [rollUps=[]] Banners beside its tables, the first at the right, the next at the left, then behind; each as `rollUp` takes it.
 * @property {object[]} [flags=[]] Feather flags before its corners, as `featherFlag` takes them. @property {boolean} [speaker=false] A loudspeaker on its tripod at the right.
 */

/**
 * Where such a stand has what: its parts, its people and what others walk round. Building it needs no more than this, and who sends people to it needs none of its faces.
 *
 * @param {ClubStand} stand
 * @param {object} [at] Where it stands: `x` and `z` of the middle of its tables, metres, and as {@link buildClubStand} takes it.
 * @param {number} [at.x=0] Metres. @param {number} [at.z=0] Metres. @param {number} [at.turn=0] Radians. @param {number} [at.pick=0.4] 0 to 1, its chance.
 * @returns {{ parts: { kind: string, row: object, where: { u: number, out: number, turn?: number } }[], keepers: { x: number, z: number, turn: number, seated: boolean }[], visitors: { x: number, z:
 *   number, turn: number }[], blocks: { x: number, z: number, r: number }[], size: number[] }} In the world but for `where`: the parts by their kinds in `STAND_PARTS`, those who keep it, the seated
 *   first, where people stop at it, round places nobody walks through, and how much ground it takes, `[along, across]`.
 */
export function planClubStand(stand, { x = 0, z = 0, turn = 0, pick = 0.4 } = {}) {
  const { name = '', says = '', tables = 1, size = [1.6, 0.7], cloth = 0x1f3f7a, ink = 0xf4f2ea, heaps = 4, papers } = stand,
    { chairs = 2, chair = 0xe6e4dc, tent = null, rollUps = [], flags = [], speaker = false } = stand,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    [long, deep] = [tables * size[0] + (tables - 1) * 0.04, size[1]],
    random = mulberry32(Math.floor(pick * 9973) + 17),
    askew = amount => (random() - 0.5) * amount,
    parts = [],
    put = (kind, row, where) => void parts.push({ kind, row: { pick: random(), ...row }, where }),
    at = (u, out) => ({ x: x + cos * u + sin * out, z: z - sin * u + cos * out }),
    seats = Array.from({ length: chairs }, (_, i) => ({
      u: chairs > 1 ? (i / (chairs - 1) - 0.5) * Math.min(long - 0.6, chairs * 0.8) : 0,
      out: -deep / 2 - 0.42 + askew(0.12),
      turn: askew(0.5),
    })),
    shelter = [Math.max(3, long + 0.7), 3];
  if (tent) put('marketTent', { size: shelter, ...tent }, { u: 0, out: -0.75 });
  const words = [
      { text: name, at: says ? 0.52 : 0.4, high: 0.13, colour: ink },
      ...(says ? [{ text: says, at: 0.26, high: 0.065, colour: ink }] : []),
    ],
    middles = Array.from({ length: tables }, (_, i) => (i - (tables - 1) / 2) * (size[0] + 0.04));
  middles.forEach((u, i) => {
    const print = name && i === Math.floor((tables - 1) / 2) ? { words } : null;
    put('fairTable', { size, cloth, print, heaps, papers }, { u, out: askew(0.04), turn: askew(0.03) });
  });
  for (const seat of seats) put('foldingSeat', { colour: chair }, seat);
  const beside = [
    { u: long / 2 + 0.75, out: 0.06, turn: -0.18 },
    { u: -long / 2 - 0.75, out: 0.02, turn: 0.2 },
    { u: long * 0.22, out: -deep / 2 - 1.3, turn: 0.03 },
    { u: -long * 0.26, out: -deep / 2 - 1.24, turn: -0.05 },
  ];
  rollUps.slice(0, beside.length).forEach((row, i) => put('rollUp', row, beside[i]));
  flags
    .slice(0, 2)
    .forEach((row, i) => put('featherFlag', row, { u: (i ? -1 : 1) * (long / 2 + (rollUps.length > i ? 1.9 : 1.1)), out: 0.5 }));
  if (speaker) put('speaker', {}, { u: long / 2 + 1.25, out: -0.7, turn: 0.35 });
  const standing = (u, out, way) => ({ ...at(u, out), turn: turn + way }),
    KEPT = { rollUp: 0.5, featherFlag: 0.45, speaker: 0.5 }, // metres about each
    legs = tent ? [-1, 1].flatMap(su => [-1, 1].map(so => ({ ...at((su * shelter[0]) / 2, -0.75 + (so * shelter[1]) / 2), r: 0.25 }))) : [];
  return {
    parts,
    keepers: [
      ...seats.map(({ u, out, turn: own }) => ({ ...standing(u, out, own), seated: true })),
      { ...standing(-long / 2 - 0.2, tent ? 1.25 : 0.62, 0.5), seated: false }, // (before the leg of a tent, not in it)
      { ...standing(long * 0.1, -deep / 2 - 0.95, 0.1), seated: false },
    ],
    visitors: [0.24, -0.1, -0.38].map((share, i) => standing(long * share, deep / 2 + 0.6 + (i % 2) * 0.25, Math.PI + askew(0.4))),
    blocks: [
      ...middles.flatMap(u => [-0.36, 0, 0.36].map(share => ({ ...at(u + share * size[0], 0), r: deep / 2 + 0.15 }))),
      ...parts.flatMap(({ kind, where: { u, out } }) => (KEPT[kind] ? [{ ...at(u, out), r: KEPT[kind] }] : [])),
      ...legs,
    ],
    size: [long + (rollUps.length ? 2.6 : 0.4) + (flags.length ? 1.6 : 0), tent ? 3.2 : 2.6],
  };
}

/**
 * Builds one.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {ClubStand} stand
 * @param {object} [at]
 * @param {number} [at.x=0] The middle of its tables, metres. @param {number} [at.y=0] @param {number} [at.z=0]
 * @param {number} [at.turn=0] Which way it looks at who comes by, radians: 0 to the south (+z), a quarter turn to the east.
 * @param {number} [at.pick=0.4] 0 to 1, its chance.
 * @returns {ReturnType<typeof planClubStand>} Where its people are, and the rest.
 */
export function buildClubStand(faces, stand, { x = 0, y = 0, z = 0, turn = 0, pick = 0.4 } = {}) {
  const plan = planClubStand(stand, { x, z, turn, pick }),
    [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  faces.place({ x, y, z, ax: cos, az: -sin, nx: sin, nz: cos });
  for (const { kind, row, where } of plan.parts) standTurned(faces, where, () => STAND_PARTS[kind](faces, row));
  return plan;
}
