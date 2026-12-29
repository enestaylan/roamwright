/**
 * The works of a mine (`createMineProps`), bound to a world's unit shapes: the frame its works stand in (`frame`: a drift's mouth,
 * `u` metres out of it toward the tip, `v` over its floor, `w` across it); the timbering down a drift (`propTimbering`: sets of two
 * legs and a cap, each a little out of true, with lagging boards overhead); the rail track out to the tip (`propTrack`: sleepers and
 * two iron straps, laid on the ground as it lies); and a timber watch-tower (`propWatchTower`). Every dimension is in metres in
 * {@link MINE_PROPS_DEFAULTS}, so a world reads and changes them by name. An ore tub on those rails and the head-frame over a shaft are
 * machines (geometry/machines/mine-kinds.js, lifting-kinds.js). Worker-safe.
 *
 * ```js
 * const mine = createMineProps(),
 *   drift = mine.frame({ x: 0, y: 0, z: 0, ahead: [0, 1] }); // its mouth, looking along +z
 * mine.propTimbering(into, drift, mulberry32(4), { half: 1.4 });
 * ```
 *
 * @level place
 * @need a mine's mouth with its timbers, its track and tub, and a watch-tower
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { C, TRS, defaultUnitShapes, stick } from '../builder/primitives.js';

/** Default proportions and materials of a mine's works (metres, sRGB hex, linear RGB and radians). */
export const MINE_PROPS_DEFAULTS = Object.freeze({
  timber: 0x4a3828, // sRGB hex of the mine's wet, dark timber
  timberJitter: 0.14, // how much each beam's tone varies
  iron: Object.freeze([0.05, 0.045, 0.04]), // linear RGB of the straps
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

/**
 * Create a mine's prop builders, bound to a world's shapes, colour and transform.
 *
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`: `box`, `cyl16` and, through `stick`, `cyl6`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @returns {{ frame: Function, propTimbering: Function, propTrack: Function, propWatchTower: Function }}
 *   The mine's prop builders, each documented at its definition.
 */
export function createMineProps({ shapes = defaultUnitShapes(), color = C, transform = TRS } = {}) {
  const settings = MINE_PROPS_DEFAULTS,
    iron = settings.iron;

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
   * @param {object} wood - The timber builder.
   * @param {{ put: Function }} drift - The drift's frame (`frame`).
   * @param {() => number} random - The random source the tones draw from.
   * @param {{ half: number, sets?: number }} options - The drift's half width in metres, and how many sets stand down it.
   * @returns {void}
   */
  function propTimbering(wood, { put }, random, { half, sets = settings.timbering.sets }) {
    const T = settings.timbering,
      beam = () => color(settings.timber, settings.timberJitter, random);
    for (let k = 0; k < sets; k++) {
      const u = T.first - k * T.step;
      for (const sg of [-1, 1]) put(wood, u, 0, sg * (half - T.legInset), T.leg, T.legHeight, T.leg, beam(), 0, sg * -T.lean);
      put(wood, u, T.capRise, 0, 2 * half - T.capShort, T.cap, T.cap, beam(), 0, (random() - 0.5) * T.capSkew);
      for (const sg of [-1, 1])
        put(wood, u - T.laggingBack, T.laggingRise, sg * T.laggingAcross, T.board[0], T.board[1], T.board[2], dim(beam(), T.boardShade));
    }
  }

  /**
   * The rail track out of a drift: sleepers every so often, two iron straps on them, laid on the ground as it lies.
   *
   * @param {object} builder - The iron builder.
   * @param {object} wood - The timber builder.
   * @param {{ at: Function, put: Function }} drift - The drift's frame (`frame`).
   * @param {() => number} random - The random source the sleepers' tones draw from.
   * @param {{ run: number, lift: (u: number) => number, from?: number, turn?: number }} options - How far out the track runs (metres),
   *   the ground's height over the floor at `u` metres out, where the track begins, and how far a sleeper is turned from across the
   *   track (radians; a sleeper lies across it, under both straps).
   * @returns {void}
   */
  function propTrack(builder, wood, { put }, random, { run, lift, from = settings.track.from, turn = 0 }) {
    const track = settings.track,
      beam = () => color(settings.timber, settings.timberJitter, random);
    for (let u = from; u < run; u += track.sleeper)
      put(
        wood,
        u,
        lift(u) + track.sleeperLift,
        0,
        track.sleeperSize[0],
        track.sleeperSize[1],
        track.sleeperSize[2],
        dim(beam(), track.sleeperShade),
        turn + (random() - 0.5) * track.sleeperSkew,
      );
    for (let u = from; u < run; u += track.railLength) {
      const v = (lift(u) + lift(u + track.railLength)) / 2; // a strap lies level on its sleepers: the floor rises a few centimetres along one
      for (const sg of [-1, 1])
        put(
          builder,
          u + track.railLength / 2,
          v + track.railRise,
          sg * track.gauge,
          track.rail,
          track.rail,
          track.railLength + track.railOver,
          iron,
        );
    }
  }

  /**
   * A timber watch-tower: four raking legs, braces, a railed platform under a plank roof, and its ladder.
   *
   * @param {object} wood - The timber builder.
   * @param {{ x: number, y: number, z: number }} at - The middle of the tower's foot, on the ground.
   * @param {() => number} random - The random source the beams' tones draw from.
   * @param {{ height?: number }} [options] - The platform's height over the ground in metres.
   * @returns {void}
   */
  function propWatchTower(wood, { x, y, z }, random, { height = settings.tower.height } = {}) {
    const tower = settings.tower,
      beam = () => color(tower.timber, settings.timberJitter, random);
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      stick(
        wood,
        [x + sx * tower.foot[0], y - tower.foot[1], z + sz * tower.foot[0]],
        [x + sx * tower.head[0], y + height + tower.head[1], z + sz * tower.head[0]],
        tower.legRadius,
        beam(),
      );
      stick(
        wood,
        [x + sx * tower.brace[0], y + tower.brace[1], z + sz * tower.brace[0]],
        [x - sx * tower.brace[2], y + tower.brace[3], z + sz * tower.brace[4]],
        tower.braceRadius,
        beam(),
      );
      wood.box(x + sx * tower.railInset, y + height + tower.railRise, z, tower.rail[0], tower.rail[1], tower.rail[2], beam());
      wood.box(x, y + height + tower.railRise, z + sz * tower.railInset, tower.rail[2], tower.rail[1], tower.rail[0], beam());
    }
    wood.box(x, y + height, z, tower.platform[0], tower.platform[1], tower.platform[0], beam());
    wood.add(
      shapes.box,
      dim(beam(), tower.roofShade),
      transform(x, y + height + tower.head[1], z, tower.roof[0], tower.roof[1], tower.roof[0], 0, 0, tower.roof[2]),
    );
    for (const sg of [-1, 1])
      stick(
        wood,
        [x + sg * tower.ladder[0], y, z + tower.ladder[1]],
        [x + sg * tower.ladder[0], y + height + 0.2, z + tower.ladder[2]],
        tower.ladderRadius,
        beam(),
      );
    for (let k = 1; k <= tower.rungs; k++)
      wood.box(x, y + k * tower.rung[0], z + tower.ladder[1] - k * tower.rung[1], tower.rung[2], tower.rung[3], tower.rung[3], beam());
  }

  return { frame, propTimbering, propTrack, propWatchTower };
}
