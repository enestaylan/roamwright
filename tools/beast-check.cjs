// Tells by numbers whether four-legged animals move as living ones do, beside movement-check.cjs, whose frames it is given and whose faults its own are
// told with:
//   SLIDE  a hoof or a paw that bears weight goes over the ground
//   JUMP   a part of a leg is somewhere else from one frame to the next
//   GAIT   the feet fall in no gait's order, are down for longer or shorter, or step further or less far, than animals' were measured to at that speed
//   STIFF  an animal goes on legs that do not bend
//   FLOAT  all four feet stand over the ground
//   SUNK   a foot stands under it
// The measure is beast-gaits.cjs's. Pure, with nothing of a page: movement-sample.cjs reads the animals.
'use strict';

/** The bounds of an animal's natural motion: leg lengths, seconds, radians, and pixels for what is too small on the screen to judge. */
const BEAST_LIMITS = Object.freeze({
  beastFrom: 60, // pixels tall from which an animal's feet are seen
  bears: 0.02, // a sole this near the ground is on it
  settles: 0.003, // while it goes up or down by no more than this in a frame: one that comes down to land goes along the ground as it does
  lifted: 0.025, // and this far over it, it is off
  slides: 0.12, // how far a foot may go in one stand, and as far again as its body goes in a frame
  slidesFor: 3, // over so many frames: in one or two it is being set down
  creeps: 0.1, // leg lengths a second a standing foot may go: a hoof turns under its load
  swung: 1.15, // a foot that goes so much faster than its body is being swung, however low
  turns: 1.3, // radians a part of a leg turns in one frame at the least for a jump: 39 a second, past any gallop,
  turnsAlone: 0.4, // with the frames before and after less than this share of it
  goesFrom: 0.1, // the speed, against the leg's length, over which a gait is judged,
  steady: 0.18, // while it changes by no more than this share,
  straight: 0.5, // and the body turns by no more radians a second
  settled: 5, // once it has gone so many leg lengths so: a change of gait takes a stride
  strides: 4, // so many strides together
  order: 0.15, // strides a foot may land out of its gait's order: a frame is a tenth of a quick one
  duty: 0.07, // a share of a stride over the measured bounds, for the same reason
  stiffFrom: 8, // leg lengths gone before an animal whose feet never come off the ground is told: a stride is some 5 at the longest
  bends: 0.3, // radians an elbow, a wrist and a hock go through at the least
  over: 0.12, // all four feet over the ground
  under: 0.12,
  offFor: 0.6,
});

const GRAVITY = 9.81;
const NAMES = ['fore left', 'fore right', 'hind left', 'hind right'];
const PARTS = ['upper arm', 'forearm', 'cannon', 'foot'];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const size = a => Math.hypot(a[0], a[1], a[2]);
const level = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const between = (a, b) => Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (size(a) * size(b) || 1))));
const degrees = v => ((v * 180) / Math.PI).toFixed(0);

/** The measure, wherever this runs: beside it on disk, or on the page (look-run.cjs). */
const measure = () => (typeof require === 'function' ? require('./beast-gaits.cjs') : globalThis.window.__look);

/** The mean of times in a round of 1, round the first of them. */
const roundMean = list => list.reduce((sum, v) => sum + v - list[0] - Math.round(v - list[0]), 0) / list.length + list[0];

/**
 * Judges animals from frame to frame: a frame is movement-check.cjs's with `beasts`, each `{ id, tall, leg, root, legs, loose, living }`: `leg` its
 * hip's height in metres; `legs` the four, fore left, fore right, hind left, hind right, each `{ places, ground }`: where its joints are in the world
 * from the shoulder or hip down and then its sole, and the ground's height under the sole; `loose`: it goes on its own feet, `living`: it is no carcass.
 * @param {Partial<typeof BEAST_LIMITS>} [limits]
 * @returns {{ frame: (frame: object) => void, faults: () => Array<{ kind: string, body: string, t: number, measure: string }> }}
 */
function createBeastJudge(limits) {
  const at = { ...BEAST_LIMITS, ...limits },
    worst = new Map();
  let tracks = new Map();

  function fault(kind, body, t, value, told) {
    const key = `${kind} ${body}`;
    if (!(value <= worst.get(key)?.value)) worst.set(key, { kind, body, t: +t.toFixed(1), value, measure: told });
  }

  const fresh = () => ({
    legs: [0, 1, 2, 3].map(() => ({ far: 0, frames: 0, down: null, turns: PARTS.map(() => []) })),
    off: 0,
    gait: null,
  });

  // A foot goes with its body or slower when it slides; one that goes faster, or is off the ground, is being swung.
  function judgeFoot(own, leg, last, name, beast, went, t, dt) {
    const sole = leg.places[4],
      over = (sole[1] - leg.ground) / beast.leg,
      far = last ? level(sole, last.places[4]) / beast.leg : 0;
    if (over > at.lifted) own.down = false;
    else if (over < at.bears && own.down !== true) {
      own.lands = own.down === false;
      own.down = true;
    } else own.lands = false;
    const still = Math.abs(over - (own.over ?? over)) <= at.settles;
    own.over = over;
    if (!beast.loose || !still || over > at.bears || far <= at.creeps * dt || far > at.swung * went + at.creeps * dt)
      own.far = own.frames = 0;
    else {
      if (!own.far) own.from = t;
      own.far += far;
      own.frames++;
      if (own.far > at.slides + went && own.frames >= at.slidesFor)
        fault(
          'SLIDE',
          beast.id,
          own.from,
          own.far,
          `the ${name} foot goes ${(own.far * beast.leg).toFixed(2)} m over the ground it stands on`,
        );
    }
    return over;
  }

  function judgeJumps(own, leg, last, name, beast, t, dt) {
    for (let n = 0; n < 4; n++) {
      const turns = own.turns[n];
      turns.push(between(sub(leg.places[n + 1], leg.places[n]), sub(last.places[n + 1], last.places[n])));
      if (turns.length > 3) turns.shift();
      if (turns.length === 3 && turns[1] > at.turns && Math.max(turns[0], turns[2]) < turns[1] * at.turnsAlone)
        fault('JUMP', beast.id, t - dt, turns[1], `the ${name} ${PARTS[n]} turns ${degrees(turns[1])} degrees in one frame`);
    }
  }

  // Strides at one speed, straight on, against the measured ones.
  function judgeGait(track, beast, u, turned, t, dt) {
    const gait = track.gait;
    if (!beast.loose || u < at.goesFrom || turned > at.straight * dt || (gait && Math.abs(u - gait.u) > at.steady * gait.u)) {
      track.gait = null;
      return;
    }
    if (!gait) {
      track.gait = {
        u,
        from: t,
        far: 0,
        since: 0,
        falls: [[], [], [], []],
        down: [0, 0, 0, 0],
        bends: [0, 1, 2, 3].map(() => [9, -9, 9, -9]),
        frames: 0,
      };
      return;
    }
    const on = u * dt * Math.sqrt(GRAVITY / beast.leg); // leg lengths
    gait.since += on;
    if (gait.since < at.settled) return;
    gait.far += on;
    gait.frames++;
    beast.legs.forEach(({ places }, k) => {
      if (track.legs[k].lands) gait.falls[k].push(t);
      if (track.legs[k].down) gait.down[k]++;
      const [a, b, c, d] = places,
        bends = gait.bends[k],
        upper = between(sub(b, a), sub(c, b)),
        lower = between(sub(c, b), sub(d, c));
      bends[0] = Math.min(bends[0], upper);
      bends[1] = Math.max(bends[1], upper);
      bends[2] = Math.min(bends[2], lower);
      bends[3] = Math.max(bends[3], lower);
    });
    const hind = gait.falls[2],
      strides = hind.length - 1;
    if (strides < at.strides) {
      const least = Math.min(...gait.bends.map(b => Math.max(b[1] - b[0], b[3] - b[2])));
      if (gait.far > at.stiffFrom && least < at.bends) fault('STIFF', beast.id, gait.from, 1 - least, `a leg bends ${degrees(least)} degrees while it goes ${(gait.far * beast.leg).toFixed(1)} m`); // prettier-ignore
      return;
    }
    track.gait = null; // so many strides are judged, and the next so many anew
    const { dutyBounds, gaitOf, strideBounds } = measure(),
      turn = (hind.at(-1) - hind[0]) / strides,
      speed = gait.u.toFixed(2),
      bend = Math.min(...gait.bends.map(b => Math.max(b[1] - b[0], b[3] - b[2])));
    if (bend < at.bends) fault('STIFF', beast.id, gait.from, 1 - bend, `a leg bends ${degrees(bend)} degrees at a speed of ${speed}`);
    if (gait.falls.some(falls => !falls.length)) {
      fault(
        'GAIT',
        beast.id,
        gait.from,
        1,
        `the ${NAMES[gait.falls.findIndex(falls => !falls.length)]} foot does not step at a speed of ${speed}`,
      );
      return;
    }
    const falls = gait.falls.map(list => roundMean(list.map(fall => (fall - hind[0]) / turn))),
      { gait: name, off } = gaitOf(falls);
    if (off > at.order)
      fault(
        'GAIT',
        beast.id,
        gait.from,
        off,
        `its feet fall ${off.toFixed(2)} of a stride out of any gait's order, nearest a ${name}, at a speed of ${speed}`,
      );
    const [least, most] = dutyBounds(gait.u);
    gait.down.forEach((down, k) => {
      const duty = down / gait.frames,
        by = Math.max(least - duty, duty - most);
      if (by > at.duty) fault('GAIT', beast.id, gait.from, by, `the ${NAMES[k]} foot is down for ${duty.toFixed(2)} of a stride at a speed of ${speed}, measured ${least.toFixed(2)} to ${most.toFixed(2)}`); // prettier-ignore
    });
    const stride = gait.far / gait.frames / dt * turn, // prettier-ignore
      [short, long] = strideBounds(gait.u);
    if (stride < short * 0.9 || stride > long * 1.1)
      fault('GAIT', beast.id, gait.from, Math.abs(Math.log(stride / Math.sqrt(short * long))), `a stride is ${(stride * beast.leg).toFixed(2)} m long at a speed of ${speed}`); // prettier-ignore
  }

  function frame({ t, dt, cut, beasts = [] }) {
    if (cut) tracks = new Map();
    const next = new Map();
    for (const beast of beasts) {
      if (!beast.living || beast.tall < at.beastFrom || !(dt > 0)) continue;
      const track = tracks.get(beast.id) ?? fresh(),
        last = track.last;
      next.set(beast.id, track);
      const went = last ? level(beast.root, last.root) / beast.leg : 0;
      if (went > 3) Object.assign(track, fresh()); // set down somewhere else
      const known = last && went <= 3,
        overs = beast.legs.map((leg, k) => {
          if (known) judgeJumps(track.legs[k], leg, last.legs[k], NAMES[k], beast, t, dt);
          return judgeFoot(track.legs[k], leg, known ? last.legs[k] : null, NAMES[k], beast, went, t, dt);
        });
      if (known) {
        const way = beast.legs[0].places[0].map((v, i) => v - beast.legs[2].places[0][i]),
          was = last.legs[0].places[0].map((v, i) => v - last.legs[2].places[0][i]);
        judgeGait(
          track,
          beast,
          ((went / dt) * beast.leg) / Math.sqrt(GRAVITY * beast.leg),
          between([way[0], 0, way[2]], [was[0], 0, was[2]]),
          t,
          dt,
        );
      }
      const least = Math.min(...overs),
        side = !beast.loose ? '' : least > at.over ? 'FLOAT' : least < -at.under ? 'SUNK' : '';
      track.off = side && side === track.side ? track.off + dt : 0;
      track.side = side;
      if (track.off > at.offFor) fault(side, beast.id, t - track.off, Math.abs(least), `its feet are ${(Math.abs(least) * beast.leg).toFixed(2)} m ${least > 0 ? 'over' : 'under'} the ground`); // prettier-ignore
      track.last = beast;
    }
    tracks = next;
  }

  return { frame, faults: () => [...worst.values()].map(({ kind, body, t, measure: told }) => ({ kind, body, t, measure: told })) };
}

module.exports = { BEAST_LIMITS, createBeastJudge };
