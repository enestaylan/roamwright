/**
 * An arm at the edge of a table, a bench or a counter: what a pose, an act or a gesture asks of it is kept, but it goes over the
 * edge and not through it, or hangs before it. An arm sent over waits at the edge until it is high enough, so that how fast it
 * rises changes when it is over and never how deep it is in the wood; one that comes back is over the edge again before it drops.
 * Lengths are figure units unless named metres.
 *
 * @level part
 * @module
 */
import { Quaternion, Vector3 } from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { gather, toward } from './arm-lift.js';
import { fadeTurn, newArmPlaces, paceElbow, paceTurn, placeElbow, readArm, readTips, turnArmTo } from './arm-over-edge.js';
import { cupStands } from './cup-in-hand.js';
import { HAND_LIES } from './figure-fingers.js';
import { offTop } from '../../geometry/props/furniture-tops.js';

/** How thick an arm is about its joints, sleeve and all, figure units: the least each stays over a top. */
export const ARM_THICK = Object.freeze({ elbow: 0.05, wrist: HAND_LIES, tips: 0.014 });
const DROPS = 0.12, // how far under a top the hand of an arm over it must want to be for it to come back from there
  SWAYS = 0.02, // how far past an edge the fingers of a hand that hangs beside it may go
  PULLED = 2.4, // metres a second a hand comes out from under a top
  LACKING = 0.04, // how far an arm on its way over may still be under the top before it waits for that at the edge
  RAMP = [0.16, 1.4], // a hand on its way over an edge rises from this far before it, by so much for each metre
  SHOULDER_OVER = [0.1, 0.02], // how far over a top a shoulder must be for its arm to go over the edge, and to stay over it
  FOLDED = 0.6, // how near its shoulder a hand is brought at the least, the arm's length being 1
  LEAN = 0.05, // metres an elbow must hang in toward the body before it rises on that side
  CLEAR = 0.02, // how far an arm that comes back goes past the edge
  TRIES = 3, // how often an arm is bent again until what it is held out of is clear of it
  RATES = { aside: 16, swing: 18, drawn: 5, over: 13, turn: 26, leaves: 9 }; // a second: how fast each goes to its place

const _arm = newArmPlaces(),
  { shoulder: _s, elbow: _e, wrist: _w, tips: _t } = _arm,
  _near = new Vector3(), // where the elbow would be,
  _elbow = new Vector3(), // where it goes,
  _bend = new Vector3(), // and where it was
  _posedArm = new Quaternion(),
  _posedFore = new Quaternion(),
  _off = { x: 0, z: 0, far: 0 },
  _in = { x: 0, z: 0, far: 0 },
  _need = { up: 0, elbow: 0, back: 0, x: 0, z: 0, top: 0, of: null, reaches: false };

/**
 * An arm nothing has been asked of yet.
 * @returns {object} What is kept of it from one frame to the next.
 */
export const newArmAtEdge = () => ({
  lies: 0, // how far it lies on a table, and whether an act has it
  sent: false,
  sentFor: 0, // seconds that act has had it, before this frame
  stands: 0, // metres its hand must be over a top for the cup in it to stand there, 0 without one
  above: null, // the top it was last shown over: it leaves it over the edge, not down through it
  under: null, // the top its hand or its finger ends are under: it does not rise through it
  bound: null, // the top an act sends it over, from the edge on: it does not turn back under it halfway up
  clears: false, // its wrist was shown over that top, and not still on its way up at the edge
  past: 0, // metres its hand was shown past that top's edge
  over: 0, // how far it goes over an edge and not before it, 0 to 1
  up: 0, // metres the wrist and the elbow are lifted, and the wrist held back (x, z)
  elbow: 0,
  speed: { up: 0, elbow: 0, backX: 0, backZ: 0 }, // metres a second those four go
  drops: false, // it comes back from over an edge to hang, until nothing is in its way: it does not turn back halfway
  aside: 0, // metres the wrist goes out beside the body, where it has no room before it
  backX: 0,
  backZ: 0,
  handX: NaN, // where its hand lies on a table: along the body and across it, metres
  handZ: NaN,
  shownW: new Vector3(), // its wrist and the ends of its fingers as last shown
  shownT: new Vector3(),
  bend: new Vector3(), // the elbow last shown, from the shoulder
  armTurn: new Quaternion(), // how far the upper arm and the forearm were turned from their pose
  foreTurn: new Quaternion(),
});

/**
 * Tells that something sends an arm where it goes this frame, as an act does: over an edge, and not before it.
 * @param {object} a The figure.
 * @param {boolean} left Whether it is the left arm.
 */
export function sendArm(a, left) {
  if (a.near) a.near.arms[left ? 0 : 1].sent = true;
}

// How far a wrist stays over a top, metres: a cup in the hand reaches farther down than the wrist.
const wristOver = (own, size) => Math.max(ARM_THICK.wrist * size, own.stands);

// How far before an edge a point is, metres, less than 0 past it: `from` is where the body at (x, z) is from that edge (offTop).
const outside = (from, p, x, z) => from.far + (p.x - x) * from.x + (p.z - z) * from.z;

// How far a point of an arm must rise to be over a top, metres: past the edge by its own thickness, and before it on the way up
// to that, if its arm is on its way over (`ramp`: from how far before). One under the top is clear of it, unless its arm is over it.
function riseOf(it, p, thick, ramp, above) {
  const { far } = offTop(it, p.x, p.z, _in),
    before = Math.max(0, far - thick);
  if (before > ramp || (!above && far < thick && p.y < it.under - thick)) return 0;
  return Math.max(0, it.top + thick - before * RAMP[1] - p.y);
}

// What keeps one arm out of the tops about it, into _need: how far the wrist and the elbow must rise to go over, or how far
// the hand must come back to stay before the edge (metres). A hand still on its way down from over the top stays before it too,
// though it will hang under it.
function needOf(near, own, x, z, size) {
  const thickE = ARM_THICK.elbow * size,
    thickW = wristOver(own, size),
    thickT = ARM_THICK.tips * size;
  _need.up = _need.elbow = _need.back = 0;
  for (let i = 0; i < near.tops.length; i++) {
    const it = near.tops[i],
      above = own.above === it || own.bound === it,
      ramp = own.sent || own.lies > 0.3 || own.over > 0.5 ? RAMP[0] * size : 0,
      body = offTop(it, x, z, _off),
      deepE = outside(body, _e, x, z),
      deepW = outside(body, _w, x, z),
      deepT = outside(body, _t, x, z);
    let up = Math.max(riseOf(it, _w, thickW, ramp, above), riseOf(it, _t, thickT, ramp, above)),
      lift = own.sent || deepE < thickE ? riseOf(it, _e, thickE, ramp, above) : 0,
      back = up > 0 || lift > 0 || own.up > 0.01 * size ? Math.max(0, thickW - deepW, thickT - deepT, thickE - deepE) : 0;
    // where the forearm crosses the edge
    if (deepE > 0 && deepW < 0) {
      const share = deepE / (deepE - deepW),
        thick = lerp(thickE, thickW, share),
        at = lerp(_e.y, _w.y, share),
        short = it.top + thick - (at + lift * (1 - share) + up * share);
      offTop(it, lerp(_e.x, _w.x, share), lerp(_e.z, _w.z, share), _in);
      if (_in.far < thick && (above || at > it.under - thick) && short > 0) {
        const part = (1 - share) * (1 - share) + share * share;
        lift += (short * (1 - share)) / part;
        up += (short * share) / part;
        back = Math.max(back, thickW - deepW);
      }
    }
    if (up <= _need.up && lift <= _need.elbow && back <= _need.back) continue;
    _need.up = Math.max(_need.up, up);
    _need.elbow = Math.max(_need.elbow, lift);
    _need.back = Math.max(_need.back, back);
    _need.x = body.x;
    _need.z = body.z;
    _need.top = it.top;
    _need.of = it;
    _need.reaches = deepW < 0 || deepT < 0;
  }
  return _need.up > 0 || _need.elbow > 0 || _need.back > 0;
}

// An arm whose pose hangs clear again, while the arm itself is still over the top it was sent over: it keeps its height until it
// has come back over the edge.
function stillOver(own, x, z) {
  const it = own.above;
  if (!it || own.sent || own.lies > 0.3 || !(own.past > 0) || own.up < 1e-3) return false;
  offTop(it, x, z, _off);
  _need.up = own.up;
  _need.elbow = own.elbow;
  _need.back = 0;
  _need.x = _off.x;
  _need.z = _off.z;
  _need.top = it.top;
  _need.of = it;
  _need.reaches = false;
  own.drops = true;
  return true;
}

// Turns an arm to its wrist and near its elbow's place, the wrist higher where that elbow would hang under where it must be.
function bendArm(arm, fore, own, swing) {
  for (let tries = 0; tries < TRIES; tries++) {
    const short = placeElbow(_arm, _near, own.elbow > 1e-3 ? _near.y : -Infinity, _elbow);
    if (short < 0.002) break;
    _w.y += short;
  }
  paceElbow(_arm, own.bend, swing, _elbow);
  turnArmTo(arm, fore, _s, _elbow, _w);
}
function tuckedUnder(it, wrist, tips, size) {
  return (
    (wrist.y < it.under - ARM_THICK.wrist * size && offTop(it, wrist.x, wrist.z, _in).far < 0) ||
    (tips.y < it.under - ARM_THICK.tips * size && offTop(it, tips.x, tips.z, _in).far < 0)
  );
}

// Whether an arm's hand or finger ends are under a top, or have risen into it from there: until they are out before its edge.
const stillUnder = (it, was, size) =>
  tuckedUnder(it, _w, _t, size) ||
  (was && ((_w.y < it.top && offTop(it, _w.x, _w.z, _in).far < 0) || (_t.y < it.top && offTop(it, _t.x, _t.z, _in).far < 0)));

// A hand on its way up at an edge points along its raised forearm, further on than it hung: what of it would be in the wood is
// held back at once, and let go again as the rest of what holds it back is.
function backOut(near, own, { x, z }, size, pull) {
  let moved = false;
  for (let i = 0; i < near.tops.length; i++) {
    const it = near.tops[i],
      body = offTop(it, x, z, _off),
      deep = Math.max(
        depthPast(it, body, _w, wristOver(own, size), own.bound === it, x, z, isBeside(it, own.shownW) ? Infinity : pull),
        depthPast(it, body, _t, ARM_THICK.tips * size, own.bound === it, x, z, isBeside(it, own.shownT) ? Infinity : pull),
      );
    if (deep <= 0) continue;
    moved = true;
    // fingers that only graze the top are lifted onto it: that is the shorter way
    const lift = it.top + Math.max(wristOver(own, size) - _w.y, ARM_THICK.tips * size - _t.y);
    if (lift > 0 && lift < Math.min(deep, LACKING * size)) {
      own.up += lift;
      _w.y += lift;
      _t.y += lift;
      continue;
    }
    const goesX = body.x * deep,
      goesZ = body.z * deep;
    own.backX += goesX;
    own.backZ += goesZ;
    _w.x += goesX;
    _w.z += goesZ;
    _t.x += goesX;
    _t.z += goesZ;
    _near.x += goesX;
    _near.z += goesZ;
  }
  return moved;
}

const isBeside = (it, p) => !!it && offTop(it, p.x, p.z, _in).far > 0;

// How far past an edge a point `thick` about it is, no more than `pull` where it was past it already; 0 where it is clear of it.
// What hangs under a top is clear of it unless its arm is bound over.
function depthPast(it, body, p, thick, bound, x, z, pull) {
  if (p.y > it.top + thick || (!bound && p.y < it.under - thick) || offTop(it, p.x, p.z, _in).far > thick) return 0;
  return Math.min(thick - outside(body, p, x, z), pull);
}

// An arm that was shown over a top is not let down into it, however fast its pose goes there: that takes from its way and adds none.
function holdOver(own, size, first) {
  const it = own.above;
  if (!it) return false;
  const hand = Math.max(riseOf(it, _w, wristOver(own, size), 0, true), riseOf(it, _t, ARM_THICK.tips * size, 0, true)),
    elbow = first ? riseOf(it, _elbow, ARM_THICK.elbow * size, 0, true) : 0; // once: it may be as high as the arm lets it
  if (hand < 1e-3 && elbow < 1e-3) return false;
  own.up += hand;
  _w.y += hand;
  own.elbow += elbow;
  _near.y += elbow;
  return true;
}

/**
 * Lifts an arm over an edge or holds it before it, by what it takes.
 * @param {object} a The figure, with what stands about it (`near`, figure-at-furniture.js).
 * @param {number} dt Seconds.
 * @param {boolean} left Whether it is the left arm.
 */
export function keepArmAtEdge(a, dt, left) {
  const near = a.near,
    own = near.arms[left ? 0 : 1],
    arm = left ? a.armL : a.armR,
    fore = left ? a.foreL : a.foreR,
    hand = left ? a.handL : a.handR,
    size = a.group.scale.y;
  if (!hand) return;
  own.stands = cupStands(a, left);
  const still = own.up + own.elbow + Math.abs(own.backX) + Math.abs(own.backZ) + own.aside < 1e-4;
  if (still && !near.tops.length) return;
  readArm(_arm, arm, fore, hand, size);
  const { x, z } = a.group.position,
    needs = near.tops.length > 0 && (needOf(near, own, x, z, size) || stillOver(own, x, z));
  if (!needs && still) {
    own.bend.subVectors(_e, _s);
    own.armTurn.identity();
    own.foreTurn.identity();
    own.sentFor = own.sent ? own.sentFor + dt : 0;
    noteAbove(near, own, size);
    return;
  }
  const k = near.fresh ? 1 : dt;
  // over it, if it is sent somewhere or is about as high already; else it hangs before it. One that was over it and wants to
  // hang comes back over the edge first and drops then.
  if (needs) {
    own.drops = !own.sent && own.lies <= 0.3 && (own.drops || (!!own.above && _need.up > DROPS * size));
    const high = own.lies > 0.3 || (!own.drops && (!!own.above || _w.y > _need.top)),
      over = _s.y > _need.top + SHOULDER_OVER[own.over > 0.5 ? 1 : 0] * size && (own.sent || high) ? 1 : 0;
    own.over += (over - own.over) * (still || near.fresh ? 1 : Math.min(1, dt * RATES.over));
  } else own.drops = false;
  // One that comes to a top from the side goes over it; one that hung under it already and only rises into it stays below.
  // One whose hand or finger ends are still under the wood comes out from under it first.
  const under = needs && own.under === _need.of,
    comes = own.sent || (!own.drops && (under || (_need.reaches && (own.bound === _need.of || isBeside(_need.of, own.shownW)))));
  own.bound = needs && comes && _need.back > 0 && _s.y > _need.top ? _need.of : null;
  const tucked = !!own.bound && tuckedUnder(own.bound, own.shownW, own.shownT, size); // its fingers are still under the wood: they come out before it rises
  const asked = own.above ? Math.max(_need.back, Math.hypot(own.backX, own.backZ) + own.past + CLEAR * size) : _need.back,
    lifts = own.above ? 1 : own.over,
    holds = (at, to) => (own.above ? at + (to - at) * Math.min(1, k * RATES.drawn) : toward(at, to, own.bound ? k : k / 2));
  own.up = gather(own, 'up', toward(own.up, tucked ? own.up : needs ? _need.up * lifts : 0, k), k);
  own.elbow = gather(own, 'elbow', toward(own.elbow, tucked ? own.elbow : needs ? _need.elbow * lifts : 0, k), k);
  // what it still lacks in height keeps it that much further before the edge: a quick act waits for its arm, however slow that rises
  const lacks = needs ? Math.max(0, _need.up * lifts - own.up, _need.elbow * lifts - own.elbow) : 0,
    waits = own.clears ? 0 : asked * sstep(0, LACKING * size, lacks),
    back = needs ? lerp(asked, waits, own.over) : 0;
  own.backX = gather(own, 'backX', holds(own.backX, back * _need.x), k);
  own.backZ = gather(own, 'backZ', holds(own.backZ, back * _need.z), k);
  _w.x += own.backX;
  _w.z += own.backZ;
  _w.y += own.up;
  // with no room between the edge and the body a hand goes out beside it, and not to its own shoulder
  const least = FOLDED * (_arm.upper + _arm.lower),
    closer = least - _w.distanceTo(_s);
  own.aside +=
    (clamp((2 * closer) / least, 0, 1) * Math.min(least, 2 * Math.hypot(own.backX, own.backZ)) - own.aside) * Math.min(1, k * RATES.aside);
  _w.addScaledVector(_arm.outward, own.aside);
  _near.set(_e.x + own.backX, _e.y + own.elbow, _e.z + own.backZ);
  _arm.outward.multiplyScalar(LEAN).add(own.bend); // the side it is on, or out from the body
  const swing = near.fresh ? Math.PI : dt * RATES.swing;
  _bend.copy(own.bend);
  _posedArm.copy(arm.quaternion);
  _posedFore.copy(fore.quaternion);
  bendArm(arm, fore, own, swing);
  readTips(hand, _t);
  for (let tries = 0; tries < TRIES; tries++) {
    if (!(own.clears ? holdOver(own, size, !tries) : own.bound && backOut(near, own, a.group.position, size, tries ? 0 : PULLED * dt)))
      break;
    own.bend.copy(_bend);
    bendArm(arm, fore, own, swing);
    readTips(hand, _t);
  }
  const most = near.fresh ? Math.PI : dt * RATES.turn,
    late = paceTurn(arm.quaternion, _posedArm, own.armTurn, most);
  if (paceTurn(fore.quaternion, _posedFore, own.foreTurn, most) || late) {
    readTips(hand, _t);
    _w.setFromMatrixPosition(hand.matrixWorld);
  }
  own.sentFor = own.sent ? own.sentFor + dt : 0;
  noteAbove(near, own, size);
}

function noteAbove(near, own, size) {
  const { above: was, clears: cleared } = own;
  own.above = null;
  own.past = 0;
  own.clears = false;
  own.shownW.copy(_w);
  own.shownT.copy(_t);
  for (let i = 0; i < near.tops.length && !own.above; i++) {
    const it = near.tops[i];
    if (stillUnder(it, own.under === it, size)) own.under = it;
    else if (own.under === it) own.under = null;
    if (_w.y < it.under || _s.y < it.top || own.under === it) continue;
    own.past = -Math.min(offTop(it, _t.x, _t.z, _in).far, offTop(it, _w.x, _w.z, _in).far);
    // fingers that sway to the edge of a top they hang beside are not on their way over it
    if (own.past > (it === was || _w.y > it.top ? 0 : SWAYS * size)) own.above = it;
    own.clears = !!own.above && (cleared || Math.min(_w.y, _t.y) > it.top);
  }
}

/**
 * Lets one arm go from an edge no faster than an arm moves, as something else takes its hand.
 * @param {object} a The figure, with what stands about it (`near`).
 * @param {number} dt Seconds.
 * @param {boolean} left Whether it is the left arm.
 */
export function leaveEdge(a, dt, left) {
  const own = a.near.arms[left ? 0 : 1];
  fadeTurn((left ? a.armL : a.armR).quaternion, own.armTurn, dt * RATES.leaves);
  fadeTurn((left ? a.foreL : a.foreR).quaternion, own.foreTurn, dt * RATES.leaves);
}
