/**
 * The works of a mine (`createMineProps`), bound to a world's unit shapes: the frame its works stand in (`frame`: a drift's mouth,
 * `u` metres out of it toward the tip, `v` over its floor, `w` across it); the timbering down a drift (`propTimbering`: sets of two
 * legs and a cap, each a little out of true, with lagging boards overhead); the rail track out to the tip (`propTrack`: sleepers and
 * two iron straps, laid on the ground as it lies); an ore tub on four iron wheels, heaped through the world's own ore
 * (`propOreTub`); a head-frame over a shaft's mouth with its winding wheel, rope and windlass (`propHeadFrame`); and a timber
 * watch-tower (`propWatchTower`). Every dimension is in metres in {@link MINE_PROPS_DEFAULTS}, so a world reads and changes them
 * by name. Worker-safe.
 * @module
 */

import * as THREE from 'three';
import { dim } from '../math/color.js';
import { C, TRS, defaultUnitShapes, stick } from './primitives.js';

/** Default proportions and materials of a mine's works (metres, sRGB hex, linear RGB and radians). */
export const MINE_PROPS_DEFAULTS = Object.freeze({
  timber: 0x4a3828, // sRGB hex of the mine's wet, dark timber
  timberJitter: 0.14, // how much each beam's tone varies
  plank: 0x5a4632, // sRGB hex of an ore tub's planks
  iron: Object.freeze([0.05, 0.045, 0.04]), // linear RGB of the straps, the wheels and the winding wheel
  rope: 0x8a7a5a, // sRGB hex of a winding rope
  timbering: Object.freeze({
    sets: 5, // sets of props down a drift
    first: -0.4, // metres from the mouth to the first set (inside the drift)
    step: 2.3, // metres between the sets
    legInset: 0.9, // metres each leg stands in from the drift's wall
    leg: 0.36, // a leg's section
    legHeight: 4.1, // a set's legs
    lean: 0.05, // radians each leg leans, out of true
    capRise: 3.95, // metres over the floor the cap lies
    cap: 0.4, // the cap's section
    capShort: 1, // metres a cap falls short of the drift's full width
    capSkew: 0.03, // radians a cap is turned, out of true
    laggingBack: 1.1, // metres further in the lagging boards lie
    laggingRise: 4.3, // metres over the floor they lie
    laggingAcross: 1.7, // metres either side of the middle, a board's middle
    board: Object.freeze([3.2, 0.07, 2.3]), // a lagging board's length, thickness and reach across
    boardShade: 0.8, // how much a board's tone is dimmed
  }),
  track: Object.freeze({
    from: -8, // metres from the mouth the track begins (inside the drift)
    sleeper: 1.1, // metres from one sleeper to the next
    sleeperSize: Object.freeze([1.7, 0.1, 0.24]), // a sleeper's length across, thickness and width along
    sleeperLift: 0.02, // metres a sleeper lies over the ground
    sleeperSkew: 0.08, // radians a sleeper is turned, out of true
    sleeperShade: 0.7, // how much a sleeper's tone is dimmed
    railLength: 4.4, // metres: each iron strap's length
    rail: 0.07, // a strap's section
    railRise: 0.11, // metres a strap lies over its sleepers
    gauge: 0.5, // metres from the track's middle to a strap
    railOver: 0.02, // metres a strap runs past its sleepers
  }),
  tub: Object.freeze({
    floor: Object.freeze([0.22, 1.2, 0.1, 1.9]), // the floor's rise over the rails, width, thickness and length
    side: Object.freeze([0.3, 0.56, 0.07, 0.72, 1.9, 0.14]), // a side's rise, offset, thickness, height, length and lean
    end: Object.freeze([0.93, 0.3, 1.16, 0.72, 0.07, 0.1]), // an end's offset, rise, width, height, thickness and lean
    wheel: Object.freeze([0.6, 0.24, 0.5, 0.44, 0.07, 0.44]), // a wheel's place along and across, its rise, radius and width
    axle: Object.freeze([0.93, 0.3, 0.56, 0.1, 0.74, 0.05]), // an axle box's place and size
    heapAlong: 0.32, // metres between the lumps of the load along the tub
    heapAcross: 0.27, // metres between them across
    heapRise: 1.04, // metres the load stands over the rails at its middle
    heapFall: 0.045, // metres it falls per place from the middle
    heapScatter: 0.1, // metres a lump wanders from its place
    lump: Object.freeze([0.17, 0.09]), // a lump's size and how much it varies
  }),
  headFrame: Object.freeze({
    crown: Object.freeze([2.2, 9.2, 1.2]), // the crown's place out of the mouth, its height and half width
    leg: Object.freeze([7, 0, 3.6]), // a raking leg's foot: out of the mouth, over the floor, half width apart
    legRadius: 0.2,
    back: Object.freeze([-0.6, 4.4, 3.4]), // a back stay's foot
    backRadius: 0.18,
    brace: Object.freeze([5, 3.6, 2.7, 0.6, 6.2, 2.6]), // a brace's foot and head
    braceRadius: 0.12,
    beam: Object.freeze([2.2, 9.1, 0, 3.2, 0.32, 0.32]), // the crown beam
    wheel: Object.freeze([2.2, 8.2]), // the winding wheel's place: out of the mouth, its height
    wheelSize: Object.freeze([0.9, 0.09]), // its ring and rim
    spokes: 6,
    spokeStep: 1.047, // radians between the spokes, a sixth of a turn as the wheel was drawn
    rope: Object.freeze([1.3, 3.1]), // where the rope leaves the wheel, down the drift and out to the windlass
    ropeRadius: 0.035,
    ropeDown: Object.freeze([-7, 2.2, 0]), // the rope's end down the drift
    ropeOut: Object.freeze([11, 0.9, 4.5]), // the rope's end at the windlass
    windlass: Object.freeze([11, 0, 4.5, 0.9, 0.3, 1.2]), // the windlass's trestles: out of the mouth, over the floor, across, apart, section, height
    drum: Object.freeze([11, 0.65, 5.4, 0.5, 1.8]), // its drum: out, over, across to the starting trestle, diameter, length
  }),
  tower: Object.freeze({
    timber: 0x54402c, // sRGB hex of a watch-tower's timber
    height: 7.5, // metres: its platform over the ground
    foot: Object.freeze([1.9, 0.3]), // metres out from the middle each leg stands at the ground, and how far it is buried
    head: Object.freeze([1.25, 2.3]), // metres out from the middle each leg reaches the roof, and the roof's rise over the platform
    legRadius: 0.14,
    brace: Object.freeze([1.8, 0.6, 1.5, 3.8, 1.55]), // a brace's foot (out, rise) and head (out, rise, across)
    braceRadius: 0.07,
    railRise: 0.9, // metres the platform's rail stands over it
    railInset: 1.3, // metres in from the middle each rail lies
    rail: Object.freeze([0.08, 0.1, 2.7]), // a rail's section and length
    platform: Object.freeze([3.1, 0.14]), // the platform's width and thickness
    roof: Object.freeze([3.9, 0.1, 0.14]), // the roof's width, thickness and tilt
    roofShade: 0.8, // how much the roof's tone is dimmed
    ladder: Object.freeze([0.28, 2.5, 1.6]), // its rails' half spacing, foot out from the middle, head in from it
    ladderRadius: 0.045,
    rung: Object.freeze([0.5, 0.06, 0.6, 0.05]), // rungs every so far, each leaning in a little, with its width and section
    rungs: 14, // rungs up the ladder
  }),
});

let sharedWheel = null;
// The winding wheel's ring, made once and shared by every head-frame on a page.
const wheelGeometry = () =>
  (sharedWheel ??= new THREE.TorusGeometry(MINE_PROPS_DEFAULTS.headFrame.wheelSize[0], MINE_PROPS_DEFAULTS.headFrame.wheelSize[1], 6, 18));

/**
 * Create a mine's prop builders, bound to a world's shapes, colour and transform.
 *
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`: `box`, `cyl16` and, through `stick`, `cyl6`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @returns {{ frame: Function, propTimbering: Function, propTrack: Function, propOreTub: Function, propHeadFrame: Function, propWatchTower: Function }}
 *   The mine's prop builders, each documented at its definition.
 */
export function createMineProps({ shapes = defaultUnitShapes(), color = C, transform = TRS } = {}) {
  const D = MINE_PROPS_DEFAULTS,
    iron = D.iron;

  /**
   * A drift's mouth and the frame its works stand in.
   *
   * @param {{ x: number, y: number, z: number, ahead: [number, number], yaw?: number }} mouth - The mouth's place (its floor at
   *   `y`), `ahead` the way out of it toward the tip (a unit vector), and `yaw` the frame's turn where it is not the way's own.
   * @returns {{ at: (u: number, v: number, w: number) => [number, number, number], put: (b: object, u: number, v: number, w: number, sx: number, sy: number, sz: number, col: number[], ry?: number, rz?: number) => void, yaw: number }}
   *   `at(u, v, w)`: a point `u` metres out of the mouth, `v` over its floor, `w` across it; `put`: a box of that size and colour
   *   there, turned `ry` and `rz` from the frame; `yaw`: the frame's turn.
   */
  function frame({ x, y, z, ahead, yaw }) {
    const [fx, fz] = ahead,
      turned = yaw ?? Math.atan2(fx, fz);
    const at = (u, v, w) => [x + fx * u + fz * w, y + v, z + fz * u - fx * w];
    const put = (b, u, v, w, sx, sy, sz, col, ry = 0, rz = 0) =>
      b.add(shapes.box, col, transform(...at(u, v, w), sx, sy, sz, turned + ry, 0, rz));
    return { at, put, yaw: turned };
  }

  /**
   * The timbering down a drift: sets of two legs and a cap, each a little out of true, with lagging boards overhead. Each beam's
   * tone is drawn from `random` as it is set, so a world's other draws keep their order.
   *
   * @param {object} wd - The timber builder.
   * @param {{ put: Function }} drift - The drift's frame (`frame`).
   * @param {() => number} random - The random source the tones draw from.
   * @param {{ half: number, sets?: number }} options - The drift's half width in metres, and how many sets stand down it.
   * @returns {void}
   */
  function propTimbering(wd, { put }, random, { half, sets = D.timbering.sets }) {
    const T = D.timbering,
      beam = () => color(D.timber, D.timberJitter, random);
    for (let k = 0; k < sets; k++) {
      const u = T.first - k * T.step;
      for (const sg of [-1, 1]) put(wd, u, 0, sg * (half - T.legInset), T.leg, T.legHeight, T.leg, beam(), 0, sg * -T.lean);
      put(wd, u, T.capRise, 0, 2 * half - T.capShort, T.cap, T.cap, beam(), 0, (random() - 0.5) * T.capSkew);
      for (const sg of [-1, 1])
        put(wd, u - T.laggingBack, T.laggingRise, sg * T.laggingAcross, T.board[0], T.board[1], T.board[2], dim(beam(), T.boardShade));
    }
  }

  /**
   * The rail track out of a drift: sleepers every so often, two iron straps on them, laid on the ground as it lies.
   *
   * @param {object} gb - The iron builder.
   * @param {object} wd - The timber builder.
   * @param {{ at: Function, put: Function }} drift - The drift's frame (`frame`).
   * @param {() => number} random - The random source the sleepers' tones draw from.
   * @param {{ run: number, lift: (u: number) => number, from?: number, turn?: number }} options - How far out the track runs (metres),
   *   the ground's height over the floor at `u` metres out, where the track begins, and how far a sleeper is turned from across the
   *   track (radians; a sleeper lies across it, under both straps).
   * @returns {void}
   */
  function propTrack(gb, wd, { put }, random, { run, lift, from = D.track.from, turn = 0 }) {
    const K = D.track,
      beam = () => color(D.timber, D.timberJitter, random);
    for (let u = from; u < run; u += K.sleeper)
      put(
        wd,
        u,
        lift(u) + K.sleeperLift,
        0,
        K.sleeperSize[0],
        K.sleeperSize[1],
        K.sleeperSize[2],
        dim(beam(), K.sleeperShade),
        turn + (random() - 0.5) * K.sleeperSkew,
      );
    for (let u = from; u < run; u += K.railLength) {
      const v = (lift(u) + lift(u + K.railLength)) / 2; // a strap lies level on its sleepers: the floor rises a few centimetres along one
      for (const sg of [-1, 1])
        put(gb, u + K.railLength / 2, v + K.railRise, sg * K.gauge, K.rail, K.rail, K.railLength + K.railOver, iron);
    }
  }

  /**
   * An ore tub on its four iron wheels, heaped with ore: it stands at the frame's origin, its length along the frame's way.
   *
   * @param {object} wd - The timber builder (its planks and axle boxes).
   * @param {{ at: Function, yaw: number }} place - The tub's frame (`frame` at the tub's place on the rails).
   * @param {() => number} random - The random source the planks' tones and the load draw from.
   * @param {{ heap: (x: number, y: number, z: number, size: number, random: () => number) => void }} options - How the world lays a
   *   lump of its own ore at a point of the given size.
   * @returns {void}
   */
  function propOreTub(wd, { at, yaw }, random, { heap }) {
    const B = D.tub,
      plank = () => color(D.plank, D.timberJitter, random);
    wd.box(...at(0, B.floor[0], 0), B.floor[1], B.floor[2], B.floor[3], plank(), yaw);
    for (const sg of [-1, 1]) {
      wd.add(shapes.box, plank(), transform(...at(0, B.side[0], sg * B.side[1]), B.side[2], B.side[3], B.side[4], yaw, 0, sg * -B.side[5]));
      wd.add(shapes.box, plank(), transform(...at(sg * B.end[0], B.end[1], 0), B.end[2], B.end[3], B.end[4], yaw, sg * B.end[5]));
      for (const e of [-1, 1]) {
        wd.add(
          shapes.cyl16,
          iron,
          transform(...at(e * B.wheel[0], B.wheel[1], sg * B.wheel[2]), B.wheel[3], B.wheel[4], B.wheel[3], yaw, 0, Math.PI / 2),
        );
        wd.box(...at(e * B.axle[0], B.axle[1], sg * B.axle[2]), B.axle[3], B.axle[4], B.axle[5], iron, yaw);
      }
    }
    for (let u = -2; u <= 2; u++)
      for (let w = -1; w <= 1; w++) {
        const fill = B.heapRise - B.heapFall * (Math.abs(u) + Math.abs(w));
        heap(...at(u * B.heapAlong + (random() - 0.5) * B.heapScatter, fill, w * B.heapAcross), B.lump[0] + random() * B.lump[1], random);
      }
  }

  /**
   * The head-frame over a shaft's mouth: two raking legs each side, a crown beam, the winding wheel and its rope down the drift and
   * out to a windlass on two trestles.
   *
   * @param {object} gb - The iron builder (the wheel, its spokes).
   * @param {object} wd - The timber builder (the frame, the windlass) and the rope.
   * @param {{ at: Function, put: Function, yaw: number }} drift - The shaft's frame (`frame`).
   * @param {() => number} random - The random source the beams' tones draw from.
   * @param {{ drumAcross?: number }} [options] - Where the drum starts across the drift, in metres. It extends toward the track.
   * @returns {void}
   */
  function propHeadFrame(gb, wd, { at, put, yaw }, random, { drumAcross = D.headFrame.drum[2] } = {}) {
    const F = D.headFrame,
      beam = () => color(D.timber, D.timberJitter, random),
      rope = color(D.rope);
    const crown = sg => at(F.crown[0], F.crown[1], sg * F.crown[2]);
    for (const sg of [-1, 1]) {
      stick(wd, at(F.leg[0], F.leg[1], sg * F.leg[2]), crown(sg), F.legRadius, beam());
      stick(wd, at(F.back[0], F.back[1], sg * F.back[2]), crown(sg), F.backRadius, beam());
      stick(wd, at(F.brace[0], F.brace[1], sg * F.brace[2]), at(F.brace[3], F.brace[4], sg * F.brace[5]), F.braceRadius, beam());
    }
    put(wd, F.beam[0], F.beam[1], F.beam[2], F.beam[3], F.beam[4], F.beam[5], beam());
    gb.add(wheelGeometry(), iron, transform(...at(F.wheel[0], F.wheel[1], 0), 1, 1, 1, yaw + Math.PI / 2));
    for (let k = 0; k < F.spokes; k++)
      stick(
        gb,
        at(F.wheel[0], F.wheel[1], 0),
        at(F.wheel[0] + Math.cos(k * F.spokeStep) * F.wheelSize[0], F.wheel[1] + Math.sin(k * F.spokeStep) * F.wheelSize[0], 0),
        0.03,
        iron,
      );
    stick(wd, at(F.rope[0], F.wheel[1], 0), at(...F.ropeDown), F.ropeRadius, rope);
    stick(wd, at(F.rope[1], F.wheel[1], 0), at(...F.ropeOut), F.ropeRadius, rope); // and down to the windlass
    for (const sg of [-1, 1])
      put(wd, F.windlass[0], F.windlass[1], F.windlass[2] + sg * F.windlass[3], F.windlass[4], F.windlass[5], F.windlass[4], beam());
    wd.add(shapes.cyl16, beam(), transform(...at(F.drum[0], F.drum[1], drumAcross), F.drum[3], F.drum[4], F.drum[3], yaw, 0, Math.PI / 2));
  }

  /**
   * A timber watch-tower: four raking legs, braces, a railed platform under a plank roof, and its ladder.
   *
   * @param {object} wd - The timber builder.
   * @param {{ x: number, y: number, z: number }} at - The middle of the tower's foot, on the ground.
   * @param {() => number} random - The random source the beams' tones draw from.
   * @param {{ height?: number }} [options] - The platform's height over the ground in metres.
   * @returns {void}
   */
  function propWatchTower(wd, { x, y, z }, random, { height: H = D.tower.height } = {}) {
    const W = D.tower,
      beam = () => color(W.timber, D.timberJitter, random);
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      stick(
        wd,
        [x + sx * W.foot[0], y - W.foot[1], z + sz * W.foot[0]],
        [x + sx * W.head[0], y + H + W.head[1], z + sz * W.head[0]],
        W.legRadius,
        beam(),
      );
      stick(
        wd,
        [x + sx * W.brace[0], y + W.brace[1], z + sz * W.brace[0]],
        [x - sx * W.brace[2], y + W.brace[3], z + sz * W.brace[4]],
        W.braceRadius,
        beam(),
      );
      wd.box(x + sx * W.railInset, y + H + W.railRise, z, W.rail[0], W.rail[1], W.rail[2], beam());
      wd.box(x, y + H + W.railRise, z + sz * W.railInset, W.rail[2], W.rail[1], W.rail[0], beam());
    }
    wd.box(x, y + H, z, W.platform[0], W.platform[1], W.platform[0], beam());
    wd.add(shapes.box, dim(beam(), W.roofShade), transform(x, y + H + W.head[1], z, W.roof[0], W.roof[1], W.roof[0], 0, 0, W.roof[2]));
    for (const sg of [-1, 1])
      stick(wd, [x + sg * W.ladder[0], y, z + W.ladder[1]], [x + sg * W.ladder[0], y + H + 0.2, z + W.ladder[2]], W.ladderRadius, beam());
    for (let k = 1; k <= W.rungs; k++)
      wd.box(x, y + k * W.rung[0], z + W.ladder[1] - k * W.rung[1], W.rung[2], W.rung[3], W.rung[3], beam());
  }

  return { frame, propTimbering, propTrack, propOreTub, propHeadFrame, propWatchTower };
}
