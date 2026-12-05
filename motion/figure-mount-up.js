/**
 * Getting into the saddle and down from it. A rider mounts from the near side: turns to the horse, sets the near foot in the stirrup
 * with both hands on the saddle, rises on that leg until they stand in the stirrup, leaning over the horse's back, swings the
 * far leg over the croup and settles into the seat; getting down is the same the other way round. The horse stands in the
 * world meanwhile, not carried by its rider's figure, and a rider who has got down leaves it standing there (`a.beside`) until
 * they mount again or the scene ends.
 *
 * The way up is a row of moments (KEYS, at the shares AT of the whole), each a place beside or over the horse and the limbs'
 * angles there; between them the figure eases from one to the next. Before the rider is astride (ASTRIDE_FROM) the figure is
 * posed as someone on foot, after it as a rider (figure-pose.js), and these moments are laid over either as far as `hold`
 * says: wholly through the middle, where the one gives way to the other, not at all at the ends. Lengths are metres beside
 * the horse and figure units in the body; angles radians.
 * @module
 */
import { TAU, clamp, lerp, sstep } from '../math/scalar.js';
import { TRUNK } from './figure-pose-table.js';
import { saddleHips } from './figure-seat.js';
import { carryHorse, standHorse } from './figure-mount.js';

const UP_TAKES = 2.7, // seconds to mount, and to get down
  DOWN_TAKES = 2.3,
  ASTRIDE_FROM = 0.45, // the share of the way up from which the rider is in the saddle's keeping
  AT = [0, 0.2, 0.45, 0.7, 0.88, 1], // on the ground; a foot in the stirrup; standing in it; a leg over the croup; coming down into the seat; seated
  KEYS = {
    side: [-0.62, -0.6, -0.38, -0.12, 0, 0], // to the near side of the horse's middle (less is nearer side)
    ahead: [0.12, 0.12, 0.08, 0.02, 0, 0], // forward of the saddle
    turn: [1.2, 1.2, 0.95, 0.3, 0, 0], // turned toward the horse from the way it faces
    up: [0, 0, 0.3, 0.24, 0.05, 0], // metres the figure is lifted: above its standing height, then above its seat
    lean: [0, 0.12, 0.38, 0.3, 0.1, 0], // the trunk forward, over the horse's back
    thighL: [0, -1.3, -0.3, -0.75, -1.1, -1.1], // the near leg: up to the stirrup, straightening as it lifts the body, then bent astride
    kneeL: [0, 1.45, 0.4, 0.9, 0.9, 0.9],
    outL: [0, 0, -0.05, -0.3, -0.5, -0.55],
    thighR: [0, 0.05, 0.3, 0.75, -0.5, -1.1], // the far leg: pushing off, trailing, swung back and out over the croup, down astride
    kneeR: [0, 0.1, 0.25, 0.5, 0.8, 0.9],
    outR: [0, 0, 0.1, 1.3, 0.9, 0.55],
    hold: [0, 1, 1, 1, 0.5, 0], // how far these moments are laid over the pose under them, and the hands on the saddle
    hands: [0, 1, 1, 1, 0.4, 0],
  },
  HANDS = { arm: [-1.05, -0.9], fore: [-0.7, -0.85], out: 0.14 }, // both hands on the saddle, the near one on the pommel: upper arms and elbows [near, far], and how far out
  TRAILING_FOOT = 0.25, // the far foot hangs a little while it is in the air
  FOOT_BENDS = [-0.8, 1.2],
  COMES_TO = 0.2; // the share of the way up over which a rider who stood elsewhere beside the horse comes to the stirrup

// A row of KEYS at share u of the way up: a curve through its moments that does not halt at each (Catmull and Rom's).
function keyed(row, u) {
  let i = 0;
  while (i < AT.length - 2 && u >= AT[i + 1]) i++;
  const t = (u - AT[i]) / (AT[i + 1] - AT[i]),
    before = row[Math.max(0, i - 1)],
    from = row[i],
    to = row[i + 1],
    after = row[Math.min(AT.length - 1, i + 2)];
  return from + 0.5 * t * (to - before + t * (2 * before - 5 * from + 4 * to - after + t * (3 * (from - to) + after - before)));
}
/**
 * The rider gets down: the horse stays where it stands.
 * @param {object} a - A mounted actor (`mount`); `mounting` is set while it lasts.
 */
function getDown(a) {
  if (!a.mount || a.mounting) return;
  const horse = a.mount;
  a.steed ??= horse;
  standHorse(a, horse);
  horse.x = a.x;
  horse.z = a.z;
  horse.yaw = a.yaw;
  a.move = null;
  a.mounting = { u: 1, up: false, side: 0, ahead: 0, turn: 0, side0: 0, ahead0: 0, turn0: 0 };
}
/**
 * The rider mounts the horse that stands beside them (`a.beside`), from wherever beside it they are.
 * @param {object} a - The actor; `mounting` is set while it lasts.
 */
function getUp(a) {
  const horse = a.beside;
  if (!horse || a.mounting) return;
  const cy = Math.cos(horse.yaw),
    sy = Math.sin(horse.yaw),
    dx = a.x - horse.x,
    dz = a.z - horse.z,
    turn = a.yaw - horse.yaw;
  a.mounting = {
    u: 0,
    up: true,
    side: 0,
    ahead: 0,
    turn: 0,
    side0: dx * cy - dz * sy,
    ahead0: dx * sy + dz * cy,
    turn0: turn - Math.round(turn / TAU) * TAU,
  };
  // from here on the rider's place is the horse's, and the figure is set beside it
  a.x = a.px = horse.x;
  a.z = a.pz = horse.z;
  a.yaw = horse.yaw;
  a.turn = NaN;
  a.move = null;
}
// The way is done: in the saddle the figure carries the horse again; on the ground the rider's place is where they stand.
function finish(a, m) {
  a.mounting = null;
  if (m.up) carryHorse(a, a.mount);
  else {
    const cy = Math.cos(a.yaw),
      sy = Math.sin(a.yaw);
    a.x = a.px = a.x + m.side * cy + m.ahead * sy;
    a.z = a.pz = a.z - m.side * sy + m.ahead * cy;
    a.yaw += m.turn;
    a.turn = NaN;
  }
}
/**
 * One frame of the way up or down, laid over the figure as the frame's steps have posed it (after the arms are placed, before
 * the body is): the legs, the feet, the hands on the saddle, the trunk's lean and the figure's height.
 * @param {object} a - The actor.
 * @param {object} w - The frame's work record (figure-pose.js).
 * @param {number} dt - Seconds since the last frame.
 */
function mounting(a, w, dt) {
  const m = a.mounting;
  if (!m) return;
  if (a.pose === 'dead') {
    a.mounting = null; // killed on the way: the body falls where it is, and the horse stands (figure-mount.js)
    return;
  }
  m.u = clamp(m.u + (m.up ? dt / UP_TAKES : -dt / DOWN_TAKES), 0, 1);
  const u = m.u,
    astride = u >= ASTRIDE_FROM;
  if (astride && !a.mount) {
    a.mount = a.beside; // the saddle takes its rider,
    a.beside = null;
  } else if (!astride && a.mount) {
    a.beside = a.mount; // or lets them go
    a.mount = null;
  }
  const horse = a.mount || a.beside,
    hold = clamp(keyed(KEYS.hold, u), 0, 1),
    hands = clamp(keyed(KEYS.hands, u), 0, 1),
    come = m.up ? sstep(0, COMES_TO, u) : 1,
    thighL = keyed(KEYS.thighL, u),
    kneeL = keyed(KEYS.kneeL, u),
    lean = keyed(KEYS.lean, u) - a.cur[TRUNK];
  m.side = lerp(m.side0, keyed(KEYS.side, u), come);
  m.ahead = lerp(m.ahead0, keyed(KEYS.ahead, u), come);
  m.turn = lerp(m.turn0, keyed(KEYS.turn, u), come);
  w.lean = lerp(w.lean, lean, hold);
  w.rise = lerp(w.rise, saddleHips(horse, w.size) * sstep(ASTRIDE_FROM, 1, u) + keyed(KEYS.up, u) / w.size, hold);
  a.legL.rotation.x = lerp(a.legL.rotation.x, thighL, hold);
  a.shinL.rotation.x = lerp(a.shinL.rotation.x, kneeL, hold);
  a.legL.rotation.z = lerp(a.legL.rotation.z, keyed(KEYS.outL, u), hold);
  a.legR.rotation.x = lerp(a.legR.rotation.x, keyed(KEYS.thighR, u), hold);
  a.shinR.rotation.x = lerp(a.shinR.rotation.x, keyed(KEYS.kneeR, u), hold);
  a.legR.rotation.z = lerp(a.legR.rotation.z, keyed(KEYS.outR, u), hold);
  // the near sole lies level in the stirrup; the far foot hangs
  a.footL.rotation.x = lerp(a.footL.rotation.x, clamp(-(a.cur[TRUNK] + w.lean + thighL + kneeL), FOOT_BENDS[0], FOOT_BENDS[1]), hold);
  a.footR.rotation.x = lerp(a.footR.rotation.x, TRAILING_FOOT, hold);
  a.armL.rotation.x = lerp(a.armL.rotation.x, HANDS.arm[0], hands);
  a.armR.rotation.x = lerp(a.armR.rotation.x, HANDS.arm[1], hands);
  a.armL.rotation.z = lerp(a.armL.rotation.z, HANDS.out, hands);
  a.armR.rotation.z = lerp(a.armR.rotation.z, -HANDS.out, hands);
  a.foreL.rotation.x = lerp(a.foreL.rotation.x, HANDS.fore[0], hands);
  a.foreR.rotation.x = lerp(a.foreR.rotation.x, HANDS.fore[1], hands);
}
/**
 * Sets the figure beside or over its horse once the body is placed, and ends the way when it is done.
 * @param {object} a - The actor.
 */
function placeMounting(a) {
  const m = a.mounting;
  if (!m) return;
  const g = a.group,
    cy = Math.cos(a.yaw),
    sy = Math.sin(a.yaw);
  g.position.x += m.side * cy + m.ahead * sy;
  g.position.z += -m.side * sy + m.ahead * cy;
  g.rotation.y += m.turn;
  if (m.up ? m.u >= 1 : m.u <= 0) finish(a, m);
}

export { getDown, getUp, mounting, placeMounting };
