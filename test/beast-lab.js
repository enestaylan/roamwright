// Reads the joints and the feet of a posed four-legged animal over its stride, as a gait laboratory does: for the tests that hold every kind to
// measured gaits, and by hand (node test/beast-lab.js [kind ...]) to see the numbers.
import { BufferGeometry, Group, SkinnedMesh, Vector3 } from 'three';
import { HABITS, jointsAt } from '../geometry/animals/animal-horse-body.js';
import { horseLandmarks } from '../geometry/animals/horse-landmarks.js';
import { WITHERS, horseBuild } from '../geometry/animals/horse-breeds.js';
import { canineRig } from '../geometry/animals/canine-body.js';
import { cattleJoints } from '../geometry/animals/cattle-body.js';
import { cattleBuild } from '../geometry/animals/cattle-breeds.js';
import { NO_ANIMAL_OPTIONS } from '../geometry/animals/animal-options.js';
import { horsePose } from '../motion/animals/animal-bearing.js';
import { caninePose } from '../motion/animals/animal-canine-bearing.js';
import { CATTLE_HABITS } from '../motion/animals/cattle-habits.js';
import { createSway } from '../motion/animals/creature-sway.js';
import { BONE, LEGS, bindRig, makeRig } from '../motion/animals/quadruped-rig.js';
import { SOLE } from '../motion/animals/quadruped-legs.js';

export const DT = 1 / 120;
const DEG = 180 / Math.PI,
  HORSES = ['horse', 'fineHorse', 'draughtHorse', 'mule', 'ass'],
  CATTLE = ['cow', 'ox', 'sheep', 'goat', 'reindeer', 'bison', 'camel'],
  BARE = new BufferGeometry(); // a skeleton without its skin: the lab reads bones alone

/** Every kind the lab can walk, by the name `beast` takes. */
export const KINDS = [...HORSES, ...CATTLE, 'wolf', 'hound', 'streetDog', 'arcticFox', 'cat', 'bear', 'rat', 'ape', 'boar'];

/** An animal on its skeleton at the origin: `step(dt, speed, turn)` moves it on by its own heading, metres and radians a second. */
export function beast(kind, seed = 0.41) {
  const at = { x: 0, y: 0, z: 0, yaw: 0, t: 0 };
  if (HORSES.includes(kind) || CATTLE.includes(kind)) {
    const mesh = new SkinnedMesh(BARE),
      horse = HORSES.includes(kind),
      p = horse ? horseBuild(kind) : cattleBuild(kind, NO_ANIMAL_OPTIONS),
      { joints, feet } = horse ? jointsAt(horseLandmarks(p), p, WITHERS * p.size) : cattleJoints(p),
      rig = makeRig(joints, feet, horse ? HABITS : CATTLE_HABITS[p.kind]);
    bindRig(mesh, rig);
    rig.seed = seed;
    rig.ph = 0;
    const H = {
      mesh,
      rig,
      near: BARE,
      far: BARE,
      s: new Float32Array(6),
      grazeBend: [0.9, 0.3, 0.2, 0.3],
      sway: createSway(),
      maneSide: 1,
      cud: !horse,
    };
    return { kind, rig, at, group: mesh, H, scale: 1, step: (dt, speed, turn = 0, ground = null) => {
      go(at, dt, speed, turn, ground);
      mesh.position.set(at.x, at.y, at.z);
      mesh.rotation.y = at.yaw;
      mesh.updateMatrixWorld(true);
      horsePose(H, dt, at.t, speed, ground ? { x: at.x, y: at.y, z: at.z, yaw: at.yaw, turn: NaN, spin: turn, fixY: null } : null, ground);
      mesh.updateMatrixWorld(true);
    } }; // prettier-ignore
  }
  const { rig } = canineRig({ breed: kind, h: 1 }, NO_ANIMAL_OPTIONS),
    group = new Group(),
    mesh = new SkinnedMesh(BARE),
    actor = { rig, group, pose: 'idle', seed, x: 0, y: 0, z: 0, yaw: 0, fixY: null };
  bindRig(mesh, rig);
  group.add(mesh);
  rig.ph = 0;
  return { kind, rig, at, group, actor, scale: 1, step: (dt, speed, turn = 0, ground = () => 0) => {
    go(at, dt, speed, turn, ground);
    Object.assign(actor, { x: at.x, y: at.y, z: at.z, yaw: at.yaw });
    group.position.set(at.x, at.y, at.z);
    group.rotation.y = at.yaw;
    caninePose(actor, dt, at.t, null, ground);
    group.updateMatrixWorld(true);
  } }; // prettier-ignore
}

function go(at, dt, speed, turn, ground) {
  at.yaw += turn * dt;
  at.x += Math.sin(at.yaw) * speed * dt;
  at.z += Math.cos(at.yaw) * speed * dt;
  at.y = ground ? ground(at.x, at.z) : 0;
  at.t += dt;
}

const placeOf = (bone, out = new Vector3()) => out.setFromMatrixPosition(bone.matrixWorld);

/**
 * Where the middle of a foot's sole is in the world, by its own bone. While the foot rolls on over its heel or off over its toe that end of it
 * stands on the ground, and it is that end's place that is told, so much further back or on; without `rolls` always the middle.
 */
export function soleOf(rig, k, out = new Vector3(), rolls = true) {
  const leg = rig.legs[k],
    foot = rig.joints[leg.bone + 3],
    end = leg.air || !rolls ? 0 : (leg.heel > 0 ? 1 : leg.toe > 0 ? -1 : 0) * (leg.habit.sole ?? SOLE) * rig.leg,
    { matrixWorld } = rig.bones[leg.bone + 3],
    { elements: root } = rig.bones[0].parent.matrixWorld;
  out.set(leg.fx - foot[0], -foot[1], leg.fz - foot[2] + end).applyMatrix4(matrixWorld);
  out.x -= root[8] * end;
  out.y -= root[9] * end;
  out.z -= root[10] * end;
  return out;
}

/**
 * A leg's joints in degrees, measured as the gait papers do: the elbow and the hock on the front of the leg, the wrist, the stifle and the
 * fetlocks behind it; a wrist or a fetlock past 180 is bent back under weight. `line`: the whole leg from its top joint to the
 * sole, forward of plumb.
 */
export function legAngles(rig, k, yaw) {
  const leg = rig.legs[k],
    ahead = new Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
    places = [0, 1, 2, 3].map(i => placeOf(rig.bones[leg.bone + i])).concat(soleOf(rig, k, new Vector3(), false)),
    slopes = [0, 1, 2, 3].map(i => {
      const d = places[i + 1].clone().sub(places[i]);
      return Math.atan2(-d.dot(ahead), Math.hypot(d.y, d.x * ahead.z - d.z * ahead.x) * Math.sign(-d.y || 1)) * DEG;
    }),
    whole = places[4].clone().sub(places[0]),
    line = Math.atan2(whole.dot(ahead), -whole.y) * DEG;
  const [a1, a2, a3, a4] = slopes;
  return leg.hind
    ? { upper: -a1, middle: 180 - (a2 - a1), lower: 180 - (a2 - a3), fetlock: 180 - (a4 - a3), line }
    : { upper: -a1, middle: 180 - (a1 - a2), lower: 180 - (a3 - a2), fetlock: 180 - (a4 - a3), line };
}

/** The four feet as the gait tables name them. */
export const FEET = ['fore left', 'fore right', 'hind left', 'hind right'];

/**
 * Runs an animal straight on at `speed` metres a second and reads one mean stride of each leg, footfall to footfall:
 * its duty, the least and most of each joint standing and swinging, the order of the footfalls against the left hind's, and how far the
 * trunk and the head rise and fall; `slip` is the most a standing sole moves and `gap` the most it is off the ground, in leg lengths.
 */
export function strideOf(kind, speed, { seconds = 6, warm = 3 } = {}) {
  const b = beast(kind),
    { rig } = b,
    legs = FEET.map(() => ({ falls: [], down: 0, count: 0, held: null, joints: {} })),
    rise = { withers: [], croup: [], poll: [] },
    curve = FEET.map(() => []);
  const gaps = [0, 0, 0, 0];
  let slip = 0,
    gap = 0,
    stride = 0;
  for (let i = 0; i < seconds / DT; i++) {
    b.step(DT, speed);
    if (i * DT < warm) continue;
    rise.withers.push(placeOf(rig.bones[BONE.scapula]).y);
    rise.croup.push(placeOf(rig.bones[LEGS[2]]).y);
    rise.poll.push(placeOf(rig.bones[BONE.head]).y);
    stride = rig.stride ?? (rig.gait.travel * rig.leg) / rig.gait.duty;
    legs.forEach((one, k) => {
      const leg = rig.legs[k],
        angles = legAngles(rig, k, b.at.yaw);
      if (!leg.air) {
        const sole = soleOf(rig, k);
        gaps[k] = Math.max(gaps[k], Math.abs(sole.y) / rig.leg);
        gap = Math.max(gap, gaps[k]);
        if (!one.held) {
          one.held = sole;
          if (one.swung) one.falls.push(b.at.t); // the first is seen half gone
        } else slip = Math.max(slip, Math.hypot(sole.x - one.held.x, sole.z - one.held.z) / rig.leg);
      } else {
        one.held = null;
        one.swung = true;
      }
      if (!one.falls.length) return;
      one.count++;
      if (!leg.air) one.down++;
      curve[k].push([one.falls.at(-1), b.at.t, leg.air, angles]);
      for (const name in angles) {
        const j = (one.joints[name] ??= { stand: [999, -999], swing: [999, -999] }),
          into = leg.air ? j.swing : j.stand;
        into[0] = Math.min(into[0], angles[name]);
        into[1] = Math.max(into[1], angles[name]);
      }
    });
  }
  const span = list => Math.max(...list) - Math.min(...list),
    turn = (legs[2].falls.at(-1) - legs[2].falls[0]) / (legs[2].falls.length - 1);
  return {
    kind,
    speed,
    leg: rig.leg,
    froude: (speed * speed) / (9.81 * rig.leg),
    seconds: turn,
    stride: stride / rig.leg,
    duty: legs.map(one => {
      // whole strides only
      const n = one.falls.length - 1,
        rows = curve[legs.indexOf(one)].filter(([, t]) => t < one.falls[n] - 1e-9 && t >= one.falls[0] - 1e-9);
      return rows.filter(([, , air]) => !air).length / rows.length;
    }),
    order: legs.map(one => ((((one.falls[1] - legs[2].falls[1]) / turn) % 1) + 1) % 1),
    joints: legs.map(one => one.joints),
    rise: { withers: span(rise.withers) / rig.leg, croup: span(rise.croup) / rig.leg, poll: span(rise.poll) / rig.leg },
    slip,
    gap,
    gaps,
    curve,
  };
}

/** One joint of one leg at each twentieth of its stride, from footfall to footfall. */
export function jointCurve({ curve, seconds }, k, name, steps = 20) {
  const rows = curve[k],
    from = rows.find(([fall]) => fall > rows[0][0])?.[0] ?? rows[0][0];
  return Array.from({ length: steps }, (_, i) => {
    const t = from + (i / steps) * seconds;
    return rows.reduce((best, row) => (Math.abs(row[1] - t) < Math.abs(best[1] - t) ? row : best))[3][name];
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const two = v => v.toFixed(2),
    whole = v => String(Math.round(v)).padStart(4);
  for (const kind of process.argv.length > 2 ? process.argv.slice(2) : KINDS) {
    const leg = beast(kind).rig.leg;
    for (const u of [0.45, 0.9, 1.5, 2.6]) {
      const s = strideOf(kind, u * Math.sqrt(9.81 * leg));
      console.log(`\n${kind} at ${two(s.speed)} m/s (u ${u}): stride ${two(s.stride)} legs, ${two(s.seconds)} s; duty ${s.duty.map(two).join(' ')}; falls ${s.order.map(two).join(' ')}`); // prettier-ignore
      console.log(`  withers ${s.rise.withers.toFixed(3)} croup ${s.rise.croup.toFixed(3)} poll ${s.rise.poll.toFixed(3)}; slip ${s.slip.toFixed(4)} gap ${s.gaps.map(g => g.toFixed(3)).join(' ')}`); // prettier-ignore
      for (const k of [0, 2]) {
        console.log(`  ${FEET[k]}: ${Object.entries(s.joints[k]).map(([name, j]) => `${name} ${whole(j.stand[0])}-${whole(j.stand[1])} |${whole(j.swing[0])}-${whole(j.swing[1])}`).join('; ')}`); // prettier-ignore
      }
      if (process.env.CURVES) for (const k of [0, 2]) for (const name of ['line', 'middle', 'lower', 'fetlock']) console.log(`    ${FEET[k]} ${name.padEnd(8)}${jointCurve(s, k, name).map(whole).join('')}`); // prettier-ignore
    }
  }
}
