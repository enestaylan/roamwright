// Reads how smoothly a posed four-legged animal walks: whether any joint changes its speed at a corner, when in a stride each joint gives, and how
// the body rolls, turns and nods over its legs. For the test that holds every kind to it, and by hand (node test/walk-lab.js [kind ...]).
import { BONE } from '../motion/animals/quadruped-rig.js';
import { KINDS, beast, legAngles } from './beast-lab.js';

const FRAME = 1 / 60, // seconds, as a visitor sees it
  FINE = 4, // steps of the clock in one, so that a corner is not missed between two
  DEG = 180 / Math.PI,
  JOINTS = ['upper', 'middle', 'lower', 'fetlock'];

/** How a bone is turned in the world: its heading, its roll (left side up) and its pitch (nose down), degrees. */
function turnOf(bone) {
  const e = bone.matrixWorld.elements,
    size = Math.hypot(e[0], e[1], e[2]);
  return { yaw: Math.atan2(e[8], e[10]) * DEG, roll: Math.asin(e[1] / size) * DEG, pitch: -Math.asin(e[9] / size) * DEG };
}

/**
 * Walks an animal straight on at `u` (speed against its leg's length) and reads a few strides of it.
 * @returns {{ joints: object[], trunk: object, seconds: number }} For each leg and joint: `corner`, the most its speed changes in one frame, against the
 *   greatest speed of any joint of that leg; `most`, when in the stride, from footfall on, it is bent the most. For the chest, the haunch and the head: `yaw`, `roll` and
 *   `pitch`, how far each goes, degrees, and `at`, when in the left hind foot's stride it is greatest.
 */
export function walkOf(kind, u = 0.45, { strides = 4, turn = 0 } = {}) {
  const b = beast(kind),
    { rig } = b,
    speed = u * Math.sqrt(9.81 * rig.leg),
    dt = FRAME / FINE,
    legs = [0, 1, 2, 3].map(() => ({ falls: [], rows: [] })),
    trunk = { chest: [], hips: [], head: [] };
  for (let i = 0; i < 4 / dt; i++) b.step(dt, speed, turn);
  const seconds = rig.stride / speed;
  for (let t = 0; t < seconds * (strides + 1); t += dt) {
    b.step(dt, speed, turn);
    legs.forEach((one, k) => {
      if (one.was && !rig.legs[k].air) one.falls.push(t);
      one.was = rig.legs[k].air;
      one.rows.push(legAngles(rig, k, b.at.yaw));
    });
    for (const [name, bone] of [['chest', BONE.chest], ['hips', BONE.hips], ['head', BONE.head]]) {
      const now = turnOf(rig.bones[bone]);
      now.yaw = ((((now.yaw - b.at.yaw * DEG) % 360) + 540) % 360) - 180;
      trunk[name].push(now);
    } // prettier-ignore
  }
  const first = legs[2].falls[0],
    n = Math.round(seconds / dt),
    joints = legs.map(({ rows, falls }) => {
      const read = {},
        fastest = Math.max(...JOINTS.flatMap(name => rows.slice(FINE).map((row, i) => Math.abs(row[name] - rows[i][name]) / FRAME)));
      for (const name of JOINTS) {
        const speeds = rows.slice(FINE).map((row, i) => (row[name] - rows[i][name]) / FRAME);
        let corner = 0,
          when = 0;
        for (let i = FINE; i < speeds.length; i++) {
          const jump = Math.abs(speeds[i] - speeds[i - FINE]);
          if (jump > corner) [corner, when] = [jump, i];
        }
        const from = Math.round(falls[0] / dt),
          round = rows.slice(from, from + n).map(row => row[name]),
          least = round.indexOf(Math.min(...round));
        read[name] = { corner: corner / fastest, when: ((((when * dt + dt * FINE - falls[0]) / seconds) % 1) + 1) % 1, most: least / n };
      }
      return read;
    }),
    parts = {};
  for (const [name, rows] of Object.entries(trunk)) {
    const from = Math.round(first / dt),
      round = rows.slice(from, from + n);
    parts[name] = {};
    for (const way of ['yaw', 'roll', 'pitch']) {
      const all = round.map(row => row[way]),
        top = Math.max(...all);
      parts[name][way] = { goes: top - Math.min(...all), at: all.indexOf(top) / n };
    }
  }
  return { joints, trunk: parts, seconds };
}

if (import.meta.url === `file://${process.argv[1]}`)
  for (const kind of process.argv.length > 2 ? process.argv.slice(2) : KINDS) {
    const { joints, trunk } = walkOf(kind, +(process.env.U ?? 0.45));
    console.log(kind);
    for (const k of [0, 2])
      console.log(`  ${k ? 'hind' : 'fore'} ${JOINTS.map(j => `${j} corner ${joints[k][j].corner.toFixed(2)} at ${joints[k][j].when.toFixed(2)}, most bent ${joints[k][j].most.toFixed(2)}`).join('; ')}`); // prettier-ignore
    console.log(`  ${Object.entries(trunk).map(([part, ways]) => `${part} ${Object.entries(ways).map(([way, { goes, at }]) => `${way} ${goes.toFixed(1)}@${at.toFixed(2)}`).join(' ')}`).join('; ')}`); // prettier-ignore
  }
