// Tells by numbers whether people who stand, listen and talk move as living people do, beside movement-check.cjs, whose frames
// it is given and whose faults its own are told with:
//   SQUARE    somebody stands on with the weight on both legs alike
//   UNISON    two who stand near one another make the same movements at the same time
//   PENDULUM  a standing body sways to and fro by the clock
//   ABRUPT    a hand at rest is at full speed in a frame, with nothing leading up to it
// One who strikes or is struck is not judged: a blow goes off at once.
// Pure, with nothing of a page.
'use strict';

/** The bounds of a natural stand: metres, seconds, and pixels for what is too small on the screen to judge. */
const STAND_LIMITS = Object.freeze({
  standFrom: 90, // pixels tall from which a stander is judged
  standsUnder: 0.2, // metres a second a stander's root may go
  square: 0.006, // metres the hips are from midway between the feet at the most, in a square stand: people at ease stand on one
  squareFor: 20, // leg most of the time, and change over about twice a minute (Duarte and Zatsiorsky 1999: shifts and fidgets)
  standNear: 8, // metres between two who are compared
  alike: 0.94, // how alike two bodies' movements are, 1 the same, over
  alikeOver: 2, // some seconds
  alikeFor: 5, // seconds of it before it is told
  stirs: 0.012, // metres a second a body's head and hands go at the least, to be compared
  turnsBack: 0.003, // metres a head must come back by to have turned
  beats: 8, // turns one after another that come
  beatSpread: 0.05, // so evenly: their times' spread over their mean (a stander's sway has no beat of its own)
  rests: 0.15, // metres a second under which a hand rests,
  starts: 1.6, // and which it is at in the next frame: 48 m/s2, half as much again as the quickest gesture asks for
  afterCut: 0.3, // seconds after a cut in which bodies are still being set down
});

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const level = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const NEEDED = ['armL', 'armR', 'legL', 'legR', 'footL', 'footR', 'handL', 'handR', 'head', 'chest'];

/** A point of a body as the body itself has it: across, up, and forward of its root. */
function own(joints, name) {
  const across = sub(joints.armR, joints.armL),
    wide = Math.hypot(across[0], across[2]) || 1,
    x = across[0] / wide,
    z = across[2] / wide,
    at = sub(joints[name], joints.root);
  return [at[0] * x + at[2] * z, at[1], at[2] * x - at[0] * z];
}

/**
 * Judges those who stand, from frame to frame: the frames are movement-check.cjs's.
 * @param {Partial<typeof STAND_LIMITS>} [limits]
 * @returns {{ frame: (frame: object) => void, faults: () => Array<{ kind: string, body: string, t: number, measure: string }> }}
 */
function createStandJudge(limits) {
  const at = { ...STAND_LIMITS, ...limits },
    worst = new Map(),
    pairs = new Map();
  let tracks = new Map(),
    lastCut = -Infinity;

  function fault(kind, body, t, value, measure) {
    const key = `${kind} ${body}`;
    if (!(value <= worst.get(key)?.value)) worst.set(key, { kind, body, t: +t.toFixed(1), value, measure });
  }

  function judgeSquare(track, id, now, t, dt) {
    const feet = sub(now.footR, now.footL),
      apart = Math.hypot(feet[0], feet[2]) || 1,
      off = sub(middle(now.legL, now.legR), middle(now.footL, now.footR)),
      aside = Math.abs(off[0] * feet[0] + off[2] * feet[2]) / apart;
    track.square = aside < at.square ? track.square + dt : 0;
    if (track.square > at.squareFor)
      fault('SQUARE', id, t - track.square, track.square, `the weight is on both legs alike for ${track.square.toFixed(0)} s`);
  }

  // The head's sway from side to side over the feet, turn by turn.
  function judgeBeat(track, id, now, t) {
    const feet = middle(now.footL, now.footR),
      across = sub(now.armR, now.armL),
      wide = Math.hypot(across[0], across[2]) || 1,
      side = ((now.head[0] - feet[0]) * across[0] + (now.head[2] - feet[2]) * across[2]) / wide,
      sway = (track.sway ??= { far: side, at: t, way: 0, turns: [] });
    if (sway.way ? (side - sway.far) * sway.way >= 0 : false) {
      sway.far = side;
      sway.at = t;
    } else if (Math.abs(side - sway.far) > at.turnsBack) {
      if (sway.way) sway.turns.push(sway.at);
      sway.way = Math.sign(side - sway.far);
      sway.far = side;
      sway.at = t;
      if (sway.turns.length > at.beats + 1) sway.turns.shift();
      if (sway.turns.length <= at.beats) return;
      const spans = sway.turns.slice(1).map((turn, i) => turn - sway.turns[i]),
        mean = spans.reduce((sum, span) => sum + span, 0) / spans.length,
        spread = Math.sqrt(spans.reduce((sum, span) => sum + (span - mean) ** 2, 0) / spans.length) / mean;
      if (spread < at.beatSpread)
        fault(
          'PENDULUM',
          id,
          sway.turns[0],
          1 - spread,
          `the body sways to and fro every ${(2 * mean).toFixed(1)} s, ${at.beats} turns on end`,
        );
    }
  }

  function judgeStarts(track, id, now, t, dt) {
    for (const [side, hand] of [
      ['left', 'handL'],
      ['right', 'handR'],
    ]) {
      const place = own(now, hand),
        was = track.hands[hand],
        pace = was ? Math.hypot(...sub(place, was.place)) / dt : 0;
      if (was && was.pace !== null && was.pace < at.rests && pace > at.starts && t - lastCut > at.afterCut)
        fault('ABRUPT', id, t, pace, `the ${side} hand goes from rest to ${pace.toFixed(1)} m/s in one frame`);
      track.hands[hand] = { place, pace: was ? pace : null };
    }
  }

  // How the head and the hands go, one body against another.
  function judgeUnison(standing, t, dt) {
    const keeps = Math.exp(-dt / at.alikeOver);
    for (let i = 0; i < standing.length; i++)
      for (let j = i + 1; j < standing.length; j++) {
        const [a, b] = [standing[i], standing[j]],
          key = [a.id, b.id].sort().join(' and ');
        if (!a.goes || !b.goes || level(a.root, b.root) > at.standNear) {
          pairs.delete(key);
          continue;
        }
        const pair = pairs.get(key) ?? { ab: 0, aa: 0, bb: 0, whole: 0, for: 0 };
        pairs.set(key, pair);
        const [ab, aa, bb] = a.goes.reduce((sum, v, k) => [sum[0] + v * b.goes[k], sum[1] + v * v, sum[2] + b.goes[k] ** 2], [0, 0, 0]);
        pair.ab = pair.ab * keeps + ab * dt;
        pair.aa = pair.aa * keeps + aa * dt;
        pair.bb = pair.bb * keeps + bb * dt;
        pair.whole = pair.whole * keeps + dt;
        const stirs = Math.sqrt(Math.min(pair.aa, pair.bb) / pair.whole) > at.stirs,
          alike = pair.ab / (Math.sqrt(pair.aa * pair.bb) || 1);
        pair.for = stirs && alike > at.alike ? pair.for + dt : 0;
        if (pair.for > at.alikeFor) fault('UNISON', key, t - pair.for, pair.for, `they move alike for ${pair.for.toFixed(1)} s`);
      }
  }

  function frame({ t, dt, cut, bodies }) {
    if (cut) {
      lastCut = t;
      tracks = new Map();
      pairs.clear();
    }
    const next = new Map(),
      standing = [];
    for (const body of bodies) {
      const now = body.joints,
        last = tracks.get(body.id);
      if (!body.living || !body.upright || !body.loose || body.fights || body.tall < at.standFrom || NEEDED.some(name => !now[name]))
        continue;
      if (last && level(now.root, last.root) / dt > at.standsUnder) continue;
      const track = last ?? { square: 0, hands: {}, places: null };
      next.set(body.id, track);
      judgeSquare(track, body.id, now, t, dt);
      judgeBeat(track, body.id, now, t);
      judgeStarts(track, body.id, now, t, dt);
      const places = ['head', 'handL', 'handR'].flatMap(name => own(now, name));
      standing.push({ id: body.id, root: now.root, goes: track.places?.map((v, k) => (places[k] - v) / dt) ?? null });
      track.places = places;
      track.root = now.root;
    }
    tracks = next;
    judgeUnison(standing, t, dt);
  }

  return { frame, faults: () => [...worst.values()].map(({ kind, body, t, measure }) => ({ kind, body, t, measure })) };
}

module.exports = { STAND_LIMITS, createStandJudge };
