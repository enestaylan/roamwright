/**
 * Crowd prepare-and-batch lifecycle around `createCrowdBatches`: registers crowd groups,
 * caches shared distant/remote walk geometries, bakes their walk textures when the walker rig is
 * ready, and rebuilds instanced batches whenever the registered crowd count changes.
 *
 * ```js
 * const crowds = [];
 * const { addCrowd } = createCrowdLifecycle({ crowds, groundAt, batchManager: createCrowdBatches({ scene, buildFigure() {}, buildCrowdLook() {}, crowdPose }) });
 * addCrowd([{ ax: 0, az: 0, bx: 20, bz: 0, sp: 1.1, ph: 0.2, s: 1 }], { kind: 'city', tones: [0x667788], x: 10, z: 0, range: 120 }); // one who walks between two places
 * ```
 *
 * @level place
 * @need to add a crowd to a place that is already being shown
 * @module
 */

import { geometryView } from '../../geometry/meshes/geometry-view.js';
import { farCrowdFigure } from '../../geometry/people/crowd-far.js';
import { createBreather } from '../../runtime/loading/lazy-sets.js';
import { registerCrowd, registerCrowdPaced } from './crowd-register.js';

// A breather that never gives a frame back: batching paced with nothing to pace it.
const unpaced = () => createBreather({ behindBar: () => true });

/**
 * @typedef {object} CrowdTold What is told of a crowd as it is added, beside its members.
 * @property {number[]} tones The colours of their clothes or coats (sRGB hex).
 * @property {number} x The middle of the crowd, metres.
 * @property {number} z And along the other way.
 * @property {number} range How far from its middle it is drawn, metres.
 * @property {string} kind Whom it is made of, which gives their walk and bearing.
 * @property {object | null} [beasts] The skins of a herd (`herdLook`); none for people.
 * @property {string} [space] The id of the space it lives in.
 * @property {string} [uniform] Whose looks they wear, where that is another kind's.
 * @property {number} [press] How close they stand: 0 open, 1 a front rank, 2 a packed press.
 * @property {boolean} [pressShadow] Whether a packed press casts shadows.
 */

/**
 * Create a page-scoped crowd prepare-and-batch lifecycle bound to a crowd batch manager and list.
 *
 * @param {object} config
 * @param {ReturnType<import('./crowd-batches.js').createCrowdBatches>} config.batchManager - Crowd batch manager holding pose and walk textures.
 * @param {object[]} [config.crowds=[]] - Mutable crowd registry populated by `addCrowd` and batched by `batchCrowds`.
 * @param {object} [config.head] - Optional head profile passed to `farCrowdFigure('distant'|'remote', { head })`.
 * @param {(spaceId: string, x: number, z: number) => number} [config.groundAt] - Ground elevation sampler by space id.
 * @param {(x: number, y: number, salt?: number) => number} [config.hash] - Seeded 2D hash forwarded to `registerCrowd`.
 * @param {string} [config.defaultSpace='world'] - Default space id for `addCrowd`.
 * @param {(crowd: object) => void} [config.letGo] - Called with each crowd of a space that is released, for what the world hung on it: its herd's buffers
 *   (`releaseHerd` of `createHerdRenderer`), its label (`releaseGroup` of `createNameplateGroups`).
 * @returns {{
 *   addCrowd: (list: object[], told: CrowdTold) => object,
 *   addCrowdPaced: (list: object[], told: CrowdTold & { breathe?: () => Promise<unknown>, slice?: number }) => Promise<object>,
 *   prepareCrowds: () => import('three').BufferGeometry[],
 *   prepareWhenReady: (walkerOrdered?: () => Promise<unknown> | null | undefined) => Promise<import('three').BufferGeometry[]> | null,
 *   batchCrowds: () => object,
 *   batchCrowdsPaced: (breathe?: ReturnType<import('../../runtime/loading/lazy-sets.js').createBreather>, slice?: number) => Promise<object>,
 *   releaseSpace: (space: string) => number,
 *   clearFarFigures: () => void,
 * }}
 */
export function createCrowdLifecycle({
  batchManager,
  crowds = [],
  head = undefined,
  groundAt = () => 0,
  hash = undefined,
  defaultSpace = 'world',
  letGo = null,
}) {
  let farFigures = null;

  const registered = ({ beasts = null, space = defaultSpace, ...told }) => ({
    ...(hash ? { hash } : {}),
    groundAt,
    people: beasts ? null : batchManager.peopleOf(told.kind),
    beasts,
    space,
    ...told,
  });

  const addCrowd = (list, told) => registerCrowd(crowds, list, registered(told));

  const addCrowdPaced = (list, { breathe = async () => {}, slice = 1000, ...told }) =>
    registerCrowdPaced(crowds, list, { ...registered(told), breathe, slice });

  function hasPressCrowd() {
    for (let i = 0; i < crowds.length; i++) {
      const c = crowds[i];
      if (c.press > 0) return true;
      for (let j = 0; j < c.list.length; j++) if (c.list[j].press > 0) return true;
    }
    return false;
  }

  function prepareCrowds() {
    const farOptions = head ? { head } : undefined;
    farFigures ??= [farCrowdFigure('distant', farOptions), farCrowdFigure('remote', farOptions)];
    batchManager.bakeWalksOnce(farFigures.slice(0, 2));
    return farFigures;
  }

  function prepareWhenReady(walkerOrdered = () => batchManager.walkerOrdered?.()) {
    const ordered = walkerOrdered();
    if (ordered) return ordered.then(prepareCrowds);
    prepareCrowds();
    return null;
  }

  // the press and distant mass forms, where a crowd presses or where far figures may be drawn in them
  function ensurePressFigure() {
    const farOptions = head ? { head } : undefined;
    if (farFigures.length < 3 && (batchManager.farPress || batchManager.farMass || hasPressCrowd()))
      farFigures.push(farCrowdFigure('press', farOptions));
    if (farFigures.length < 4 && batchManager.farMass) farFigures.push(farCrowdFigure('mass', farOptions));
  }

  function hasPeople() {
    for (let i = 0; i < crowds.length; i++) if (!crowds[i].beasts && crowds[i].list.length > 0) return true;
    return false;
  }

  function batchCrowds() {
    if (batchManager.batches?.groupCount === crowds.length) return batchManager.batches;
    if (!hasPeople()) {
      const built = batchManager.buildCrowdBatches([], crowds);
      batchManager.setBatches(built);
      return built;
    }
    prepareCrowds();
    ensurePressFigure();
    const views = farFigures.map(geometryView),
      built =
        batchManager.canAppend?.(crowds) && batchManager.appendCrowdBatches
          ? batchManager.appendCrowdBatches(views, crowds)
          : batchManager.buildCrowdBatches(views, crowds);
    batchManager.setBatches(built);
    return built;
  }

  // The same, over frames: `breathe` is a set's breather (runtime/loading/lazy-sets.js createBreather), whose slice of each frame the
  // members' rows are planned in, `slice` members a step (a land's tens of thousands planned at once held a frame 33-50 ms),
  // as many steps a frame as the last one's time leaves room for. Then the rows are swapped or appended in place; a crowd added
  // meanwhile is batched with the rest by planning again. An append is committed a step at a time (`appendCrowdSteps`: a far
  // batch grown, a far form's walk baked, a look's batches raised), and so is the pose texture's copy, a band at a time: each
  // step leaves buffers the next drawn frame sends to the card whole, so a frame is given back after each while frames are
  // drawn (`breathe.uploaded`); while none is (a closed curtain) the steps run on in the breather's long slice.
  async function batchCrowdsPaced(breathe = unpaced(), slice = 1000) {
    // whether the registry no longer begins with the groups planned: a space was let go, and its crowds with it
    const regrouped = groups => crowds.length < groups.length || groups.some((c, i) => c !== crowds[i]);
    const planAll = async steps => {
      let r = steps.next();
      while (!r.done) r = await breathe.step('plan', () => steps.next());
      return r.value;
    };
    const sendAll = async sent => {
      if (sent) for (let band = sent.next(); !band.done; band = sent.next()) await breathe.uploaded();
    };
    while (batchManager.batches?.groupCount !== crowds.length) {
      if (!hasPeople()) {
        batchManager.setBatches(batchManager.buildCrowdBatches([], crowds));
        continue;
      }
      prepareCrowds();
      const groups = crowds.slice();
      if (batchManager.canAppend?.(groups) && batchManager.crowdRowsAppend && batchManager.appendCrowdSteps) {
        const planned = batchManager.batches,
          plannedCount = planned.groupCount,
          // the batches the rows were planned on: rebuilt, dropped or appended to by another caller meanwhile, plan again
          moved = () => batchManager.batches !== planned || planned.groupCount !== plannedCount,
          rows = await planAll(batchManager.crowdRowsAppend(groups.slice(plannedCount), slice));
        if (regrouped(groups) || moved()) continue;
        await breathe(); // the plan's last slice is not followed by its pose rows' copy in one stretch
        await sendAll(batchManager.sendPoseAppend?.(rows));
        if (regrouped(groups) || moved()) {
          rows.texture?.dispose();
          continue;
        }
        await breathe();
        ensurePressFigure(); // the press form, built once a page, alone between two breaths
        await breathe();
        // `groups`, not the registry: a crowd added while the commit steps is left to the next round of this loop
        const commit = batchManager.appendCrowdSteps(farFigures.map(geometryView), groups, rows);
        let step = commit.next();
        for (; !step.done; step = commit.next()) await breathe.uploaded();
        if (!step.value) {
          rows.texture?.dispose();
          continue;
        }
        batchManager.setBatches(step.value);
        continue;
      }
      const rows = await planAll(batchManager.crowdRows(groups, slice));
      // its pose texture sent to the card a band at a time, while the batches standing still draw
      await sendAll(batchManager.sendPoses?.(rows));
      if (groups.length !== crowds.length || regrouped(groups)) {
        rows.texture?.dispose();
        continue;
      }
      await breathe();
      ensurePressFigure();
      batchManager.setBatches(batchManager.buildCrowdBatches(farFigures.map(geometryView), crowds, rows));
    }
    return batchManager.batches;
  }

  function releaseSpace(space) {
    let removed = 0;
    for (let i = crowds.length - 1; i >= 0; i--)
      if (crowds[i].space === space) {
        letGo?.(crowds[i]);
        crowds.splice(i, 1);
        removed++;
      }
    if (!removed) return 0;
    // Rebuilding compacts every remaining member's row, so the old pose texture and its released rows are both freed.
    if (crowds.length) batchCrowds();
    else batchManager.dropCrowdBatches();
    return removed;
  }

  function clearFarFigures() {
    if (!farFigures) return;
    for (const geo of farFigures) geo.dispose();
    farFigures = null;
  }

  return { addCrowd, addCrowdPaced, batchCrowds, batchCrowdsPaced, clearFarFigures, prepareCrowds, prepareWhenReady, releaseSpace };
}
