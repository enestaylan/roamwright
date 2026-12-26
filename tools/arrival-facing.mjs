// Does a visitor see where the next film begins? What a world's own check of its arrivals keeps of each place, without a browser: a place that has a film's
// marker in view range is to face the nearest, with the ring and the beam inside the middle third of the view (on desk and phone), in front, not behind the
// ground, above the floor and from 12 to 35 m off; any other place keeps its arrival, on ground that is there.
//
//   const report = arrivalReport();
//   report.arrived({ space, id: 'mill', kind: 'land', path: 'location/mill' }, landArrival(mill), { built, groundAt });
//   console.log(formatArrivalReport(report));
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { isMarkerFramed } from '../runtime/visitor/marker-framing.js';

const DESK = { minDist: 12, maxDist: 35, eye: 1.72, fovDeg: 66, aspect: 16 / 9 },
  VIEWS = { desk: DESK, phone: { ...DESK, aspect: 932 / 430 }, portrait: { ...DESK, fovDeg: 76, aspect: 430 / 932 } };

/**
 * The height nothing of a visitor goes under: the ground, what a flyer keeps over, and the water.
 * @param {object} space A space as it is built: `flight.ground`, `waterLevel`.
 * @param {(x: number, z: number) => number} ground
 * @returns {(x: number, z: number) => number}
 */
export const floorOf = (space, ground) => (x, z) => {
  const low = ground(x, z),
    flown = space.flight?.ground ? Math.max(low, space.flight.ground(x, z)) : low;
  return Number.isFinite(space.waterLevel) ? Math.max(flown, space.waterLevel) : flown;
};

/**
 * Whether a marker is framed for whoever is set down so.
 * @param {object} space The space as it is built.
 * @param {(x: number, z: number) => number} ground
 * @param {{ x: number, y: number, z: number, yaw: number, pitch: number, flying?: boolean }} pose
 * @param {{ x: number, y: number, z: number }} marker
 * @returns {{ ok: boolean, desk: object, phone: object, portrait: object }} As `isMarkerFramed` answers for each view.
 */
export function framedFrom(space, ground, pose, marker) {
  const floor = pose.flying ? floorOf(space, ground) : ground,
    seen = Object.fromEntries(
      Object.entries(VIEWS).map(([view, tuning]) => [
        view,
        isMarkerFramed({ eye: pose, yaw: pose.yaw, pitch: pose.pitch, marker, ground, floor, checkSolid: false, tuning }),
      ]),
    );
  return { ok: Object.values(seen).every(({ ok }) => ok), ...seen };
}

function reasonOf({ desk, phone, portrait }) {
  const reasons = [],
    { ndcX, ndcY, depth } = desk.ring;
  if (desk.dist < DESK.minDist || desk.dist > DESK.maxDist) reasons.push(`dist=${desk.dist.toFixed(1)}m`);
  if (!desk.aboveFloor) reasons.push('below-floor');
  if (!desk.groundClear) reasons.push('ground-blocked');
  if (depth <= 0) reasons.push('behind-camera');
  if (Math.abs(ndcX) > 1 / 3 || Math.abs(ndcY) > 1 / 3) reasons.push(`desk-ring-ndc=(${ndcX.toFixed(2)},${ndcY.toFixed(2)})`);
  if (!phone.ok) reasons.push('phone-landscape-out-of-third');
  if (!portrait.ok) reasons.push('phone-portrait-out-of-third');
  return reasons.join(', ') || 'unframed';
}

/**
 * What is found of a world's arrivals.
 *
 * @typedef {object} ArrivalReport
 * @property {object[]} checked The places that face a marker.
 * @property {object[]} changed Those of them that the marker turned or moved.
 * @property {object[]} eventPicks The markers a visitor is set down before when he picks one.
 * @property {object[]} failed What does not hold, with its `reason`.
 * @property {object[]} untouchedChecked The places that keep their arrival, for want of a marker near or by the world's own rule.
 * @property {object[]} unserved The films in a space one cannot fly in, for which no 12 to 35 m are to be had, with the `reason`.
 */

/**
 * An empty report, and what fills it.
 * @returns {ArrivalReport & { arrived: Function, untouched: Function, fails: Function }}
 *   `arrived({ space, id, kind, path }, pose, { built, groundAt, marker, picked })` judges how a visitor is set down: `pose` is what the world's own arrival gives
 *   (`x`, `y`, `z`, `yaw`, `pitch`, `flying`, `dist`, `changed`, `solidClear`, and `marker`, with its film in `ev`); `marker` and `picked` say it was picked by that film's own marker.
 *   `untouched({ space, id, kind, path }, height)` keeps one that faces no marker, `height` the ground's where he stands; `fails(place, reason, marker)` one that cannot be judged.
 */
export function arrivalReport() {
  const lists = { checked: [], changed: [], eventPicks: [], failed: [], untouchedChecked: [], unserved: [] },
    fails = (place, reason, marker = null) => lists.failed.push({ ...place, marker, reason });
  return {
    ...lists,
    fails,
    untouched({ path, ...place }, height, kind = place.kind) {
      const aboveGround = Number.isFinite(height);
      lists.untouchedChecked.push({ ...place, kind, aboveGround });
      return aboveGround;
    },
    arrived({ space, id, kind, path }, pose, { built, groundAt, marker = pose.marker, picked = false }) {
      const check = framedFrom(built, groundAt, pose, marker),
        { ring, groundClear } = check.desk,
        row = {
          ...{ space, id, kind, path },
          marker: picked ? id : marker.ev.id,
          changed: pose.changed,
          dist: +pose.dist.toFixed(1),
          eyeAboveGround: +(pose.y - groundAt(pose.x, pose.z)).toFixed(1),
          ringNdcX: +ring.ndcX.toFixed(3),
          ringNdcY: +ring.ndcY.toFixed(3),
          groundClear,
          solidClear: pose.solidClear,
          ok: check.ok,
        };
      lists[picked ? 'eventPicks' : 'checked'].push(row);
      if (!picked && pose.changed) lists.changed.push(row);
      if (!check.ok) lists.failed.push({ ...row, reason: reasonOf(check) });
      return row;
    },
  };
}

/**
 * Looks at many spaces in processes side by side: each is laid out on its own, so together they find what one after the other would.
 *
 * @param {string[]} spaces
 * @param {object} options
 * @param {number} options.shares How many at a time; the first of them here.
 * @param {(spaces: string[]) => Promise<ArrivalReport>} options.audit Looks at these spaces here.
 * @param {(spaces: string[]) => string[]} options.command What Node runs for a share: the world's own tool and its flags, which prints the report as JSON and
 *   exits 1 when a place failed.
 * @returns {Promise<ArrivalReport>} One report of them all.
 */
export async function auditInShares(spaces, { shares, audit, command }) {
  const reports = await Promise.all(
    Array.from({ length: shares }, (_, share) => {
      const mine = spaces.filter((_id, i) => i % shares === share);
      if (!share) return audit(mine);
      return new Promise((resolve, reject) => {
        execFile(process.execPath, command(mine), { maxBuffer: 1 << 28 }, (error, stdout, stderr) => {
          if (error && error.code !== 1) reject(new Error(`${error.message}\n${stderr}`));
          else resolve(JSON.parse(stdout));
        });
      });
    }),
  );
  return Object.fromEntries(
    Object.keys(reports[0])
      .filter(key => Array.isArray(reports[0][key]))
      .map(key => [key, reports.flatMap(report => report[key])]),
  );
}

const rowOf = ({ kind, space, id, path, marker, reason }) => `${kind} ${space} place=${id} (${path}) scene=${marker}: ${reason}`;

/**
 * Holds a report to the rule: every film is looked at or accounted for, no arrival fails, and at least so many places were looked at.
 * @param {ArrivalReport} report
 * @param {object[]} films The films of the spaces looked at.
 * @param {{ checked: number, untouched: number }} least How many places with films, and without, there must have been.
 */
export function arrivalsHold(report, films, { checked, untouched }) {
  assert.ok(report.checked.length >= checked, `expected at least ${checked} places with scenes, got ${report.checked.length}`);
  assert.ok(report.untouchedChecked.length >= untouched, `expected ${untouched} untouched places, got ${report.untouchedChecked.length}`);
  assert.equal(report.eventPicks.length + report.unserved.length, films.length, 'every scene is checked or accounted for');
  assert.deepEqual(report.failed.map(rowOf), []);
}

/**
 * The part of a land to lay out for its arrivals: a wide patch about each place whose view reaches a marker, a small one about any other.
 * @param {number[][]} markers `[x, z]` of each film's marker.
 * @param {{ at: number[], arrive: number[], alone?: boolean }[]} places Where each place is and where one is set down; one `alone` is not turned to a marker.
 * @returns {{ boxes: number[][], maskBoxes: number[][] }} `[x from, x to, z from, z to]`, metres: what is laid out, and what of it is shaped in full.
 */
export function arrivalPatches(markers, places) {
  const boxes = [],
    maskBoxes = [],
    patch = ([x, z], half, mask) => {
      boxes.push([x - half, x + half, z - half, z + half]);
      maskBoxes.push([x - mask, x + mask, z - mask, z + mask]);
    },
    near = ([x, z]) => markers.some(([mx, mz]) => Math.hypot(x - mx, z - mz) <= 220);
  for (const marker of markers) patch(marker, 50, 42);
  for (const { at, arrive, alone } of places)
    if (!alone && (near(at) || near(arrive))) {
      patch(at, 50, 42);
      patch(arrive, 50, 42);
    } else patch(arrive, 15, 2);
  return { boxes, maskBoxes };
}

/**
 * The report as it is read: a line of counts, what failed, and with `listChanged` each place that was turned to its marker.
 * @param {ArrivalReport} report
 * @param {{ listChanged?: boolean, seconds?: string }} [options]
 * @returns {{ said: string, failed: string }}
 */
export function formatArrivalReport(report, { listChanged = false, seconds = '0' } = {}) {
  const { checked, changed, eventPicks, untouchedChecked, unserved, failed } = report,
    lines = [
      `checked ${checked.length} places with scenes (${changed.length} changed, ${checked.length - changed.length} kept) + ${eventPicks.length} direct scene-marker picks, ${untouchedChecked.length} untouched places verified above ground, ${unserved.length} walk-only indoor scenes noted, ${failed.length} failed (${seconds} s)`,
    ];
  if (listChanged) {
    lines.push('\nChanged places:');
    for (const r of changed)
      lines.push(
        `  ${r.kind.padEnd(8)} ${r.space.padEnd(20)} ${r.id.padEnd(24)} ${r.path.padEnd(42)} -> ${r.marker.padEnd(24)} dist=${r.dist}m eyeH=${r.eyeAboveGround}m ndc=(${r.ringNdcX},${r.ringNdcY}) solid=${r.solidClear}`,
      );
    if (unserved.length) lines.push('\nWalk-only indoor scenes (roofed rooms, set down at the door):');
    for (const u of unserved) lines.push(`  ${u.space.padEnd(20)} ${u.scene.padEnd(24)} ${u.path.padEnd(36)} ${u.reason}`);
  }
  return {
    said: lines.join('\n'),
    failed: failed.length ? ['Failed places/scenes:', ...failed.map(row => `  ${rowOf(row)}`)].join('\n') : '',
  };
}
