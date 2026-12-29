/** Four independent supports. One limb swings at a time, the diagonal
 * knee following the reaching hand. A plant is a station on the path,
 * so that pausing, retreating or jumping into a beat needs no history.
 *
 * ```js
 * const crawl = createCrawlContacts((distance, out) => Object.assign(out, { x: 0, z: distance, yaw: 0 }), 4, 1);
 * ```
 *
 * @level part
 * @need which hand and knee move next when somebody crawls
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { sampleCurvedPath } from './path-steering.js';

const SWING = 0.23; // fraction of a cycle, leaving time to take the weight
const point = () => ({ x: 0, z: 0, yaw: 0, edge: 0, floor: 0, ball: 0, tip: 0 });

function support(side, hand, delay) {
  return {
    side,
    hand,
    delay,
    from: point(),
    to: point(),
    station: NaN,
    x: 0,
    z: 0,
    lift: 0,
    yaw: 0,
    weight: 0,
    edge: 0,
    floor: null,
    ball: null,
    tip: null,
  };
}

/**
 * A path writes x, z, yaw at an arc distance, including the swept arc of a pivot. Clamp plants to the path ends, never past a stop.
 *
 * @param {(distance: number, out: object) => void} sample The path.
 * @param {number} length How long it is, metres.
 * @param {number} scale The figure's size.
 * @param {object} [options]
 * @param {number} [options.stride=0.35] Metres one crawls in a round of all four, at size 1.
 * @param {Function | null} [options.fit=null] Moves a hand's place to where it can be set down.
 * @param {number} [options.mirror=1] `acrossOf` the crawler (`body-side.js`), whose hands and knees are named as its bones are.
 * @returns {object} `hands` and `knees`, each with its place, and `update(distance)`.
 */
export function createCrawlContacts(sample, length, scale, { stride = 0.35, fit = null, mirror = 1 } = {}) {
  const cycle = length / Math.max(1, Math.round(length / (stride * scale)));
  const hands = [support(-1, true, 0), support(1, true, 0.5)];
  const knees = [support(-1, false, 0.75), support(1, false, 0.25)];
  function mark(contact, d, out) {
    sample(clamp(d, 0, length), out);
    const forward = (contact.hand ? 0.53 : 0.08) * scale;
    const across = (contact.hand ? 0.21 : 0.14) * contact.side * mirror * scale;
    const sin = Math.sin(out.yaw),
      cos = Math.cos(out.yaw);
    out.x += forward * sin + across * cos;
    out.z += forward * cos - across * sin;
    if (fit) fit(contact.hand, out);
  }
  function step(contact, phase) {
    const start = Math.floor(phase - contact.delay) + contact.delay;
    if (start !== contact.station) {
      contact.station = start;
      const end = start + (1 + SWING) / 2;
      mark(contact, (end - 1) * cycle, contact.from);
      mark(contact, end * cycle, contact.to);
    }
    const t = phase - start;
    const swing = sstep(0, SWING, t);
    const stepHeight = fit ? Math.max(Math.abs(contact.to.floor - contact.from.floor), Math.abs(contact.to.ball - contact.from.ball)) : 0;
    const edge = SWING * 0.19 * sstep(0.04, 0.095, stepHeight / scale);
    const u = edge ? sstep(edge, SWING - edge, t) : swing;
    contact.x = lerp(contact.from.x, contact.to.x, u);
    contact.z = lerp(contact.from.z, contact.to.z, u);
    const angle = contact.to.yaw - contact.from.yaw;
    contact.yaw = contact.from.yaw + u * Math.atan2(Math.sin(angle), Math.cos(angle));
    contact.lift = 4 * swing * (1 - swing) * (contact.hand ? 0.078 : 0.056);
    if (fit) {
      contact.edge = lerp(contact.from.edge, contact.to.edge, u);
      contact.floor = lerp(contact.from.floor, contact.to.floor, u);
      contact.ball = lerp(contact.from.ball, contact.to.ball, u);
      contact.tip = lerp(contact.from.tip, contact.to.tip, u);
      // Lift before crossing a vertical face, including when reversing.
      contact.lift += (4 * swing * (1 - swing) * stepHeight) / scale;
    }
    contact.weight = sstep(SWING, SWING + 0.09, t) * sstep(1, 0.91, t);
  }
  function update(distance) {
    const phase = distance / cycle;
    step(hands[0], phase);
    step(knees[1], phase);
    step(hands[1], phase);
    step(knees[0], phase);
  }
  return { hands, knees, update };
}

/**
 * Reading ahead on the actual steering record would advance avoidance. A private copy keeps the same bow and the same authored
 * endpoints.
 *
 * @param {object} path The move's own path.
 * @param {number} scale The figure's size.
 * @param {boolean} back Whether it crawls backwards.
 * @param {number} yaw Which way it faces at the end, radians.
 * @param {number} mirror `acrossOf` the crawler, as in {@link createCrawlContacts}.
 * @returns {object} As {@link createCrawlContacts}.
 */
export function crawlAlongMove(path, scale, back, yaw, mirror) {
  // Script marks sit under the origin of a pitched standing skeleton.
  const advance = 0.65;
  const curve = { ...path },
    options = {},
    at = {};
  function sample(d, out) {
    sampleCurvedPath(curve, d / curve.length, null, null, 0, options, at);
    out.yaw = back ? yaw : at.heading;
    out.x = at.x + advance * scale * Math.sin(out.yaw);
    out.z = at.z + advance * scale * Math.cos(out.yaw);
  }
  const contacts = createCrawlContacts(sample, path.length, scale, { mirror });
  contacts.advance = advance;
  return contacts;
}
