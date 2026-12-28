/**
 * People at a table, a bench, a counter, a bed or a rail: the trunk stands off its edge, and an arm lies on it, hangs before it
 * or goes over it, but never through it. Who sits at a table their arms can lie on has their forearms on it, the elbows further
 * out the higher it stands for them; at one too high, too low or too far off, the hands stay in the lap. What an act or a
 * gesture asks of an arm is kept, lifted over the edge or held before it by no more than it takes.
 *
 * It works on the body as the frame has posed it, so it serves every pose, and costs nothing where no furniture is near.
 * Lengths are figure units unless named metres; a place's tops are furniture-tops.js's.
 *
 * @level part
 * @module
 */
import { Vector3 } from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { ARM_THICK, keepArmAtEdge, leaveEdge, newArmAtEdge } from './arm-at-edge.js';
import { newArmPlaces, placeElbow, readArm, turnArmTo } from './arm-over-edge.js';
import { groundCounts, keepArmOverGround, leaveGround, standsOnGround } from './arm-over-ground.js';
import { bendTooFar } from './bend-at-edge.js';
import { cupStands } from './cup-in-hand.js';
import { HAS_LEFT, HAS_RIGHT } from './figure-act-moments.js';
import { FOREARM, HIPS, SHOULDERS, UPPER_ARM } from '../../geometry/bodies/figure-bones.js';
import { LEGS_FREE, POSE_LIE } from '../bodies/figure-pose-table.js';
import { offTop, topsWithin } from '../../geometry/props/furniture-tops.js';
import { levelHand } from './hand-level.js';
import { LyingFloor } from './lying-floor.js';

const REACH = 1.1, // how far from somebody a top counts,
  LOWEST = 0.3, // how high over the floor it is at least, below which it is a step,
  HIGHEST = 1.5, // and at the most, above which it is over the head
  BEFORE = 0.1, // how far before its edge the ground tells whether it is a step
  SEEN = 40, // metres from the eye beyond which nobody is looked after
  MOVED = 0.02, // metres somebody goes, or radians they turn, before what stands about them is looked up again
  LIES_FROM = 0.8, // how far down on the ground somebody is from whom on they lie, 0 to 1,
  LOOKS_AGAIN = 0.4, // seconds after which it is anyway: a table can come and go with what it is shown with
  OWN_SEAT = [0.12, 0.1], // metres by which the top somebody sits on may differ from their seat's height, and be off their middle,
  SITS_IN = 0.2; // and by which one they sit in the middle of may, on ground that falls away under it
const HIP_ABOVE_SEAT = 0.092,
  LIES_FLAT = 0.15, // radians a wrist bends for its hand to lie flat on a table
  AHEAD = 0.75, // how far before somebody seated a table's edge may be for it to be theirs
  ON = 0.02, // how far past the edge a wrist must come for the arm to lie on the table, and how far short of that it stays there
  OFF = -0.02,
  RAISED = [0.12, 1.1], // the cosine of the upper arm's rise with the forearm on the table: as high as a shoulder lets it, as low as a stoop does
  ELBOWS_OUT = [0.12, 0.85], // radians the elbows go out, at a table as high as they hang and at one near the shoulders
  HANDS_APART = [0.09, 0.08], // from the body's middle to each wrist's place at rest, and how much one person's differ from another's
  HAND_STAYS = 0.045, // how far its place may stray from under a hand before the hand is moved
  TRUNK = 0.125, // from the spine to the front of the clothes,
  CLEAR = 0.02, // and how far that stays off an edge
  UNDER_HIPS = 0.2, // how far under the hips of one on their feet a top is no matter of their trunk's, figure units
  STANDS_OFF = 0.3, // metres a body is set back at the most: one put further in is misplaced
  SET_BACK = 0.9, // metres a second a body is set back or let go again at the most: its feet stand meanwhile
  WALKS = 0.3, // metres a second from which somebody goes: the edge of what they pass puts them aside, never back the way they came
  RATES = { away: 12, trunk: 6, unbend: 20, hand: 5 }; // a second: how fast each goes to its place

const _arm = newArmPlaces(),
  _left = new Vector3(),
  _right = new Vector3(),
  _hips = new Vector3(),
  _near = new Vector3(),
  _elbow = new Vector3(),
  _about = { x: 0, z: 0, reach: 0, low: 0, high: 0 },
  _off = { x: 0, z: 0, far: 0 };

const newNear = () => ({
  tops: [], // those within reach
  of: null, // the place's list they are from, how long it was, and where the body stood
  count: 0,
  next: 0, // seconds until it is looked up again
  x: NaN,
  z: NaN,
  yaw: 0,
  seat: null,
  table: null, // the top before a seat, how far its edge is before the hips (metres), and whether the arms lie on it
  edge: Infinity,
  lies: false,
  offX: 0, // metres the body is set back
  offZ: 0,
  wasX: NaN, // where it was a frame ago
  wasZ: NaN,
  unbent: 0, // radians the chest is brought back up before an edge
  fresh: true, // no frame of it shown yet: everything is at its place at once
  arms: [newArmAtEdge(), newArmAtEdge()],
});

/**
 * @param {object} options
 * @param {function(): ?import('../../geometry/props/furniture-tops.js').FurnitureTop[]} [options.tops] The tops of the place shown.
 * @param {(x: number, z: number) => number} [options.ground] The ground's height, which arms are kept out of too.
 * @param {function(object): ?{y: number, table: number}} options.placedSeat The seat somebody has here (figure-seat.js).
 * @param {function(object, boolean): number} options.onTable How far an arm lies on the table, 0 to 1 (figure-seat.js).
 * @param {function(object): boolean} [options.holdsArm] Whether something else has an arm.
 * @returns {{ meet: function(object, object): void, tableAt: function(object, object): number, room: function(object): number,
 *   standOff: function(object, object): void, layArms: function(object, object): void, keepClear: function(object, number): void }} `meet` finds what stands about somebody,
 *   first in a frame; `tableAt(a, seat)` is the height of the table their arms lie on, 0 for none; `room(a)` how far before their
 *   seat they can stand, figure units; `standOff` sets the placed body back from an edge; `layArms` lays the arms on a
 *   table at the end of the pose; `keepClear(a, dt)` keeps them out of the wood once everything else has turned them (limb-ease.js too).
 */
export function createFigureAtFurniture({ tops = () => null, ground = null, placedSeat, onTable, holdsArm = () => false }) {
  // The table before a seat, and whether somebody of this size lays their arms on it from there.
  function findTable(near, a, seat, size) {
    const sin = Math.sin(a.yaw),
      cos = Math.cos(a.yaw);
    near.table = null;
    near.edge = Infinity;
    for (let i = 0; i < near.tops.length; i++) {
      const it = near.tops[i],
        edge = it.thin ? Infinity : edgeBefore(it, a.x, a.z, sin, cos);
      if (edge < AHEAD * size && edge < near.edge) {
        near.table = it;
        near.edge = edge;
      }
    }
    if (!near.table) {
      near.lies = false;
      return;
    }
    const shoulder = a.y + seat.y + (HIP_ABOVE_SEAT + SHOULDERS - HIPS) * size,
      rise = (shoulder - near.table.top) / size - ARM_THICK.elbow,
      cosine = rise / UPPER_ARM,
      ahead = Math.sqrt(Math.max(0, 1 - cosine * cosine)) * UPPER_ARM * Math.cos(elbowsOut(cosine)) + 0.96 * FOREARM,
      past = ahead - near.edge / size;
    near.lies = cosine > RAISED[0] && cosine < RAISED[1] && past > (near.lies ? OFF : ON);
  }

  function letGo(near) {
    near.tops.length = near.count = 0;
    near.of = near.seat = near.table = null;
    near.edge = Infinity;
    near.lies = false;
  }

  // The floor at the head of a stair is as high as a table to whoever is still some steps under it: the ground before it, which rises to
  // it, tells them apart. `_off` is the way from the top to them.
  function climbsTo(it, a, far) {
    if (!ground) return false;
    const on = Math.max(far - BEFORE, 0);
    return it.top - ground(a.x - _off.x * on, a.z - _off.z * on) < LOWEST;
  }

  function meet(a, work) {
    const all = work.human && !a.mount && !a.falls && !(a.dist > SEEN) && a.cur[POSE_LIE] < 0.2 ? tops() : null;
    if (!all?.length) {
      // who lies down, falls or mounts is let go of the edge, no more suddenly than they were set back from it
      if (a.near?.tops.length) letGo(a.near);
      return;
    }
    const near = (a.near ??= newNear()),
      seat = work.sitting || a.seated > 0.05 ? placedSeat(a) : null, // one who rises has the table until they are up
      went = Math.hypot(a.x - near.x, a.z - near.z);
    near.next -= work.dt;
    if (
      near.of === all &&
      near.count === all.length &&
      near.seat === seat &&
      went < MOVED &&
      Math.abs(a.yaw - near.yaw) < MOVED &&
      near.next > 0
    )
      return;
    near.next = LOOKS_AGAIN;
    if (!(went < 0.5)) near.fresh = true;
    const { size } = work;
    _about.x = a.x;
    _about.z = a.z;
    _about.reach = REACH * size;
    _about.low = a.y + LOWEST;
    _about.high = a.y + HIGHEST * size;
    const n = topsWithin(all, _about, near.tops);
    near.of = all;
    near.count = all.length;
    near.x = a.x;
    near.z = a.z;
    near.yaw = a.yaw;
    near.seat = seat;
    // what somebody sits on, or stands in the middle of, is not before them
    let kept = 0;
    for (let i = 0; i < n; i++) {
      const it = near.tops[i],
        { far } = offTop(it, a.x, a.z, _off);
      const rise = Math.abs(it.top - a.y - seat?.y);
      if (seat ? (rise < OWN_SEAT[0] && far < OWN_SEAT[1]) || (rise < SITS_IN && far < 0) : far < -STANDS_OFF / 2) continue;
      if (!seat && climbsTo(it, a, far)) continue;
      near.tops[kept++] = it;
    }
    near.tops.length = kept;
    if (seat && kept) findTable(near, a, seat, size);
    else {
      near.table = null;
      near.edge = Infinity;
      near.lies = false;
    }
  }

  const tableAt = (a, seat) => (a.near?.table ? (a.near.lies ? a.near.table.top - a.y : 0) : seat.table || 0);
  const room = a => (a.near?.table ? Math.max(0, a.near.edge / a.group.scale.y - TRUNK - CLEAR) : Infinity);

  // The trunk is a line from the hips to the shoulders: it stands off where it passes the top, and the hips do too.
  function standOff(a, work) {
    const near = a.near;
    if (!near) return;
    const bend = near.tops.length ? bendTooFar(a, near.tops, work.size) : 0;
    near.unbent += (bend - near.unbent) * (near.fresh ? 1 : Math.min(1, work.dt * (bend > near.unbent ? RATES.unbend : RATES.trunk)));
    a.chest.rotation.x -= near.unbent;
    let offX = 0,
      offZ = 0;
    if (near.tops.length) {
      const { size } = work,
        deep = (TRUNK * girthOf(a) + CLEAR) * size;
      a.armL.parent.updateWorldMatrix(true, false);
      _left.setFromMatrixPosition(a.armL.matrixWorld.multiplyMatrices(a.armL.parent.matrixWorld, a.armL.matrix));
      _right.setFromMatrixPosition(a.armR.matrixWorld.multiplyMatrices(a.armR.parent.matrixWorld, a.armR.matrix));
      _left.add(_right).multiplyScalar(0.5);
      a.pelvis.updateWorldMatrix(true, false);
      _hips.setFromMatrixPosition(a.pelvis.matrixWorld);
      for (let i = 0; i < near.tops.length; i++) {
        const it = near.tops[i];
        // a seat is under the hips of one on their feet: who walks up to a chair to sit down is not pushed away from it
        if (it.thin || (!work.sitting && it.top < _hips.y - UNDER_HIPS * size)) continue;
        for (let at = 0; at < 2; at++) {
          const y = at ? Math.max(it.under, _hips.y) : Math.min(it.top, _left.y), // the shoulders themselves where they are down beside it
            share = clamp((y - _hips.y) / Math.max(0.05, _left.y - _hips.y), 0, 1);
          if (y > it.top || y > _left.y || y < it.under) continue;
          offTop(it, lerp(_hips.x, _left.x, share) + offX, lerp(_hips.z, _left.z, share) + offZ, _off);
          const short = deep - _off.far;
          if (short <= 0) continue;
          offX += _off.x * short;
          offZ += _off.z * short;
        }
      }
      const goX = a.x - near.wasX,
        goZ = a.z - near.wasZ,
        gone = Math.hypot(goX, goZ),
        back = gone > WALKS * work.dt ? (offX * goX + offZ * goZ) / gone : 0;
      if (back < 0) {
        offX -= (back * goX) / gone;
        offZ -= (back * goZ) / gone;
      }
      const all = Math.hypot(offX, offZ);
      if (all > STANDS_OFF) {
        offX *= STANDS_OFF / all;
        offZ *= STANDS_OFF / all;
      }
    }
    const goes = Math.hypot(offX, offZ) > Math.hypot(near.offX, near.offZ) ? RATES.away : RATES.trunk,
      left = Math.hypot(offX - near.offX, offZ - near.offZ),
      k = near.fresh ? 1 : Math.min(1, work.dt * goes, (work.dt * SET_BACK) / Math.max(left, 1e-6));
    near.wasX = a.x;
    near.wasZ = a.z;
    near.offX += (offX - near.offX) * k;
    near.offZ += (offZ - near.offZ) * k;
    a.group.position.x += near.offX;
    a.group.position.z += near.offZ;
  }

  // Lays an arm on the table before a seat, as far as nothing else has it.
  function layArm(a, work, left) {
    const near = a.near,
      own = near.arms[left ? 0 : 1],
      arm = left ? a.armL : a.armR,
      fore = left ? a.foreL : a.foreR,
      hand = left ? a.handL : a.handR;
    own.sent = !!work.act && work.act[left ? HAS_LEFT : HAS_RIGHT] > 0.02;
    own.lies = hand && near.table && near.lies ? layShare(a, work, left) : 0;
    if (own.lies < 0.001) {
      own.handX = NaN;
      return;
    }
    const { lies } = own;
    readArm(_arm, arm, fore, hand, work.size);
    const { shoulder, elbow, wrist } = _arm;
    const rest = restOn(own, a, work, left);
    _near.copy(elbow).lerp(rest.elbow, lies);
    wrist.lerp(rest.wrist, lies);
    placeElbow(_arm, _near, lies > 0.5 ? _near.y : -Infinity, _elbow);
    turnArmTo(arm, fore, shoulder, _elbow, wrist);
    // the palm turns down onto the wood however the elbow stands out, and once it is there the hand lies flat, though the arm slopes
    levelHand(fore, hand, left ? 'left back' : 'right back', lies, LIES_FLAT * sstep(0.9, 1, lies));
  }

  function layArms(a, work) {
    if (!a.near || !work.human) return;
    layArm(a, work, true);
    layArm(a, work, false);
  }

  function keepClear(a, dt) {
    if (!a.armL || !a.armR) return; // a beast has none
    const { near } = a,
      loaded = a.carryingProp && a.pose === 'carry'; // both hands go where the load has its grips; a thing in one hand goes with it
    const free = !a.link && !a.hosting && !loaded && !a.falls,
      seen = !(a.dist > SEEN),
      down = free && !a.mount && a.cur?.[POSE_LIE] > LIES_FROM,
      onGround = !!ground && seen && standsOnGround(a, ground),
      share = seen ? groundCounts(a, dt, free && !a.mount && !LEGS_FREE[a.pose] && (down || onGround)) : 0;
    if (free) {
      let floor = null;
      if (down && share > 0) (floor = a.lyingFloor ??= new LyingFloor()).find(a, dt, tops(), onGround ? ground : null);
      const height = floor?.at ?? ground;
      for (let side = 0; side < 2; side++) {
        const left = side === 0;
        if (holdsArm(left ? a.armL : a.armR)) continue;
        if (near) keepArmAtEdge(a, dt, left);
        if (share > 0 && height) keepArmOverGround(a, dt, left, height, floor);
      }
    } else if (!a.falls) {
      for (let side = 0; side < 2; side++) {
        if (near) leaveEdge(a, dt, side === 0);
        leaveGround(a, dt, side === 0);
      }
    }
    if (near) near.fresh = false;
  }

  // How far an arm is left to the table: not by an act, a hand that speaks or holds something, a gesture or a blow.
  function layShare(a, work, left) {
    const { act, held, speaks } = work;
    const holds = left ? a.gripL?.r || work.bladeBoth || held?.left || held?.both : a.gripR?.r || work.seatBlade;
    if (work.gesture || (holds && !cupStands(a, left))) return 0;
    const acts = act ? act[left ? HAS_LEFT : HAS_RIGHT] : 0,
      said = speaks ? a.gesDraw.speech[left ? 'upL' : 'upR'] : 0,
      hit = work.blow ? work.blow.w * (left ? work.blow.lw : 1) : 0;
    return work.seated * onTable(a, left) * (1 - acts) * (1 - said) * (1 - hit);
  }

  const _rest = { elbow: new Vector3(), wrist: new Vector3() };
  // Where an arm at rest lies: the elbow at the table's height, ahead of the shoulder and out from it; the hand flat before the body.
  function restOn(own, a, work, left) {
    const { near } = a,
      { shoulder, upper, lower } = _arm,
      { size } = work,
      sin = Math.sin(a.yaw),
      cos = Math.cos(a.yaw),
      other = left ? a.armR : a.armL,
      x = a.group.position.x,
      z = a.group.position.z;
    _right.setFromMatrixPosition(other.matrixWorld.multiplyMatrices(other.parent.matrixWorld, other.matrix));
    // the body's own two ways: ahead, and across toward this arm
    const across = Math.sign((shoulder.x - _right.x) * cos - (shoulder.z - _right.z) * sin) || 1,
      ox = cos * across,
      oz = -sin * across,
      high = near.table.top + ARM_THICK.elbow * size,
      cosine = clamp((shoulder.y - high) / upper, 0, 1),
      level = Math.max(0.05 * upper, Math.sqrt(1 - cosine * cosine) * upper),
      out = elbowsOut(cosine);
    _rest.elbow.set(
      shoulder.x + level * (Math.cos(out) * sin + Math.sin(out) * ox),
      high,
      shoulder.z + level * (Math.cos(out) * cos + Math.sin(out) * oz),
    );
    const apart = (HANDS_APART[0] + HANDS_APART[1] * ((a.seed * (left ? 5.3 : 8.7)) % 1)) * size,
      side = (_rest.elbow.x - x) * ox + (_rest.elbow.z - z) * oz,
      in_ = clamp(side - apart, -0.8 * lower, 0.8 * lower),
      far = (_rest.elbow.x - x) * sin + (_rest.elbow.z - z) * cos + Math.sqrt(lower * lower - in_ * in_);
    // a hand at rest stays where it lies while the body sways, until its place has gone from under it
    if (Number.isNaN(own.handX) || near.fresh) {
      own.handX = far;
      own.handZ = side - in_;
    } else {
      const strays = Math.hypot(far - own.handX, side - in_ - own.handZ),
        k = Math.min(1, work.dt * RATES.hand) * sstep(0.4 * HAND_STAYS, HAND_STAYS, strays / size);
      own.handX += (far - own.handX) * k;
      own.handZ += (side - in_ - own.handZ) * k;
    }
    _rest.wrist.set(
      x + own.handX * sin + own.handZ * ox,
      near.table.top + Math.max(ARM_THICK.wrist * size, cupStands(a, left)),
      z + own.handX * cos + own.handZ * oz,
    );
    return _rest;
  }

  return { meet, tableAt, room, standOff, layArms, keepClear };
}

/**
 * Whether a hand of somebody's lies on the table before them with its palm down.
 * @param {object} a - The figure.
 * @param {boolean} left - Which hand.
 * @returns {boolean}
 */
export const handLies = (a, left) => !!a.near && a.near.arms[left ? 0 : 1].lies > 0.5 && !cupStands(a, left);

const elbowsOut = cosine => lerp(ELBOWS_OUT[1], ELBOWS_OUT[0], sstep(0.15, 0.85, cosine));

// How much deeper than a slim body this one is, belly and all.
function girthOf(a) {
  const look = a.def?.look;
  return look ? Math.max(0.85, look.w || 1) + 2.2 * Math.max(0, (look.belly || 0) - 0.03) : 1;
}

/**
 * How far before a point a top's edge is, along a heading.
 * @returns {number} Metres; Infinity where the way ahead misses it. Less than 0 inside it.
 */
function edgeBefore(it, x, z, sin, cos) {
  const dx = x - it.x,
    dz = z - it.z,
    px = dx * it.c - dz * it.s,
    pz = dx * it.s + dz * it.c,
    vx = sin * it.c - cos * it.s,
    vz = sin * it.s + cos * it.c;
  let from = -Infinity,
    to = Infinity;
  for (let i = 0; i < 2; i++) {
    const p = i ? pz : px,
      v = i ? vz : vx,
      h = i ? it.hz : it.hx;
    if (Math.abs(v) < 1e-6) {
      if (Math.abs(p) > h) return Infinity;
      continue;
    }
    const one = (-h * Math.sign(v) - p) / v,
      two = (h * Math.sign(v) - p) / v;
    from = Math.max(from, one);
    to = Math.min(to, two);
  }
  return from > to || to < 0 ? Infinity : from;
}
