/**
 * A settlement's houses near the viewer, built in detail a block at a time from the house kit's specs over its far version
 * (`createTowns`). Within near reach all kit kinds build; in the far reach only the shell builds (omitting small trim/cloth), lean
 * when `lean` is set. Plain houses run on workers (`isPlain`), custom houses build on the page, and all blocks of a kind share one
 * `PieceBatch` draw call.
 *
 * ```js
 * const { Quarter, updateQuarters } = createQuarterStream({
 *   ...{ camera, ground: groundAt, houseKit: createHouseKit({ shapes: createUnitShapes() }), materials: createHouseKitMaterials() },
 *   ...{ arriving: { value: 1 }, PieceBatch: createPieceBatch({ renderer, camera }), reach: { near: 80, far: null } },
 *   handOver: { anyFrameDrawn: () => true, countHanded() {}, frameFull: () => false, shareLeft: () => Infinity },
 * });
 * updateQuarters(); // each frame
 * ```
 *
 * @level place
 * @need the houses round me in full, block by block, while the rest of the town stays light
 * @module
 */

import * as THREE from 'three';
import { isPlain } from '../../geometry/towns/house-kit-pool.js';
import { createGroundLookahead } from '../../motion/visitor/ground-lookahead.js';
import { placeEach } from '../../runtime/kinds/kinds.js';
import { fadingOf } from '../materials/material-lod.js';
import { createBlockDissolve, DISSOLVE_MS } from './settlement-dissolve.js';
import { createBlockWarmer } from '../loading/settlement-quarter-warm.js';
import { createQuarterRest } from './settlement-quarter-rest.js';
import { createQuarterStager } from './settlement-quarter-stage.js';
import {
  beginBlockUploads,
  cellOf,
  deferForBatchRoom,
  dressQuarterBatch,
  packQuarterBatches,
  prepareBlockEntries,
  stepBlockUploads,
  tendQuarterBatches,
} from './settlement-quarter-parts.js';
import { blockReach } from '../../runtime/towns/settlement-reach.js';
import { unpaced } from '../../runtime/frames/unpaced-budget.js';

const PADDED = true;

/**
 * The streaming of settlements' detailed blocks, bound to a world's house kit, materials, renderer and clock.
 * @param {object} options
 * @param {object} options.houseKit - The world's house kit (`createHouseKit`): `HOUSE_KEYS`, `genHouse`, `kitNew`, `kitCounts`,
 * `addLitWindows`, `litWindowCount` and `takeLitWindows`.
 * @param {Object<string, import('three').Material>} options.materials - A material for each of the kit's kinds, read when a quarter
 * is made (a quarter's `materialOf(kind)` may give another).
 * @param {{ value: number }} options.arriving - The share of their pixels the dissolving-in materials draw, which the stream writes.
 * @param {(material: import('three').Material, share?: { value: number }) => import('three').Material} [options.fading] - The
 * dissolving copy of a material, drawing `share` of its pixels (`arriving` when not given; `fadingOf` of `material-lod.js`).
 * @param {Function} options.PieceBatch - The renderer's batch class (`createPieceBatch`).
 * @param {number} [options.batchOptions] - The batches' growth (`TIGHT` of `piece-batch.js`).
 * @param {import('three').Camera} options.camera - The viewer.
 * @param {(x: number, z: number) => number} options.ground - The ground's height in metres, under the viewer.
 * @param {{ near: number, far: ({ reach: number, rise: number, most: number, bytes: number }|null) }} options.reach - Read every
 * frame (a preset's figures, through getters): `near`, metres over the ground a block is built whole; `far`, where given, a
 * block's shell `reach` metres out plus `rise` for every metre the viewer is above the ground, `most` metres at most, while the
 * card holds fewer than `bytes` of every quarter's blocks.
 * @param {object} options.handOver - The renderer's hand-over to the card (`createHandOver`): `anyFrameDrawn`, `countHanded`,
 * `frameFull` and `shareLeft`.
 * @param {{ task: Function }} [options.budget] - The frame's budget for optional work (`createFrameBudget`); every step at once if not given.
 * @param {{ pooled: () => boolean, ready: (job: string) => void, run: (job: string, input: object) => Promise<object> }} [options.pool] -
 * The worker pool that builds plain houses (`job`); the page builds them all if not given.
 * @param {string} [options.job] - The pool's job that builds houses (`'houses'`).
 * @param {(fresh: boolean) => void} [options.onWindowsLit] - Told when a block's lit windows were added to the kit's list: `fresh`
 * when the block was not built before (its windows' light is not laid yet).
 * @param {object[]} [options.quarters] - The list the quarters are kept in (made here if not given).
 * @param {() => boolean} [options.loading] - Whether the world is behind its loading screen (the blocks' programs are warmed then).
 * @param {object} [options.lookahead] - Where a moving viewer will be (`createGroundLookahead`'s options).
 * @param {object} [options.rest] - When the viewer is at rest (`createViewerRest`'s options). At rest a block holds what is within reach
 * of where the viewer stands, and the far reach's budget goes to the nearest blocks of every quarter, whatever way the viewer
 * came, how many workers built the blocks, in what order and at what frame rate: a place looks the same on every visit.
 * @param {number} [options.dissolveMs] - Milliseconds a batch of blocks dissolves in or out over.
 * @param {number} [options.maxLandingsPerFrame=1] - Maximum worker-built blocks allowed to send or install per live frame across all quarters.
 * @param {number} [options.maxTendsPerFrame=1] - Maximum kit batches per quarter tended ahead of growth per live frame.
 * @param {{ prepare: Function } | null} [options.preShow] - Optional `createPreShow` coordinator used by `prepareQuarters` to pace staged uploads.
 * @param {() => Promise<void>} [options.painted] - Frame yield callback used by `prepareQuarters`.
 * @param {() => number} [options.now] - The clock, in milliseconds.
 * @returns {{ Quarter: Function, updateQuarters: () => void, prepareQuarters: Function, quarters: object[] }}
 *   `Quarter(town, parent, { cell, near, lean, materialOf, quadFaces })`, `updateQuarters()`, and `prepareQuarters(pos, opts)`.
 */
export function createQuarterStream({
  houseKit,
  materials,
  arriving,
  fading = (material, share = arriving) => fadingOf(material, share),
  PieceBatch,
  batchOptions,
  camera,
  ground,
  reach,
  handOver,
  budget = unpaced,
  pool = null,
  job = 'houses',
  onWindowsLit = () => {},
  quarters = [],
  loading = () => false,
  lookahead = { seconds: 3, maxDistance: 240, smoothing: 2, jumpDistance: 45, maxGap: 0.5 },
  rest: restOptions = {},
  dissolveMs = DISSOLVE_MS,
  maxLandingsPerFrame = 1,
  maxTendsPerFrame = 1,
  preShow = null,
  painted,
  now = () => performance.now(),
}) {
  const { HOUSE_KEYS, genHouse, kitNew, kitCounts, addLitWindows, litWindowCount, takeLitWindows } = houseKit;
  const { anyFrameDrawn, countHanded, frameFull, shareLeft } = handOver;
  const pooled = () => !!pool?.pooled();
  const fades = createBlockDissolve({ arriving, ms: dissolveMs }),
    warmBlocks = createBlockWarmer({ loading, now }),
    { SMALL, SHELL, KEEP, wanted, within, beyond } = blockReach(HOUSE_KEYS),
    rest = createQuarterRest({ quarters, small: SMALL, rest: restOptions });
  const FAR_JOBS = 6, // blocks built without their small parts at a time: the nearer blocks asked for meanwhile are not kept waiting behind many
    SWAP = 100, // metres nearer than the farthest shell a block kept waiting by the card's budget must be for that shell to make room for it
    DEFAULT_SHELL_BYTES = 1.2e6, // fallback residency estimate while a shell job is in flight before its first measured build
    DEFAULT_FULL_BYTES = 2.4e6, // fallback residency estimate while a full block job is in flight
    BUDGET_HYSTERESIS_MIN = 8e6, // bytes below budgetBytes before resuming shell starts after hitting the cap, preventing evict-rebuild oscillation
    BUDGET_HYSTERESIS_SHARE = 0.06,
    MOVING_PACK_USE = 0.35, // only start paced compaction while moving if buffers are heavily fragmented
    TEND_BYTES = 2e6; // cap per-frame background growth/compaction copy bytes so 4K frames never stall on buffer copies
  let shellJobs = 0, // such blocks being built
    blockBytes = 0, // their residency charge in triangle-list bytes, independent of the upload layout
    pendingBytes = 0, // estimated residency charge of jobs currently in flight, preventing overshoot bursts
    overBudget = false; // hysteresis latch: stays true after hitting budgetBytes until effectiveBytes drops clear of the margin

  class Quarter {
    constructor(town, parent, options = {}) {
      if (pooled()) pool.ready(job); // the workers fetch the house kit while the land is built, before the first block is asked of them
      this.town = town;
      this.quadFaces = options.quadFaces !== false;
      this.group = new THREE.Group();
      parent.add(this.group);
      this._materialOf = options.materialOf || null;
      this.batches = {};
      this.arriving = {};
      this.leaving = {}; // the blocks let go, while they dissolve out
      for (const kind of HOUSE_KEYS) {
        const material = this.materialOf(kind);
        this.batches[kind] = this.addBatch(material, kind);
        this.arriving[kind] = this.batches[kind].materialView(fading(material));
        this.leaving[kind] = this.batches[kind].materialView(fading(material, fades.leavingShare));
      }
      warmBlocks(this);
      this.cs = options.cell || 40;
      this.reach = options.near || null; // metres over the ground its blocks are built whole, where it has a reach of its own (a farm's)
      this.nearD = this.reach || reach.near; // that reach, or the preset's (fit)
      this.shellD = this.nearD; // metres over the ground a block's shell reaches from the viewer (fit)
      this.smallD = this.nearD; // and its small parts, from where the viewer will be (fit)
      this.lean = !!options.lean;
      this.cells = new Map();
      this.list = [];
      this.job = null; // the blocks being built, nearest first, while there are any: [{ c, ... }] (begin)
      this.tris = 0;
      this.outright = false; // blocks let go now are let go at once, without dissolving out (the viewer has just arrived)
      this.tendCursor = 0;
      this.floor = Infinity; // at rest, metres to its own nearest block wanted in a shell it lacks, not being built (nearest)
      quarters.push(this);
    }
    addBatch(material, kind) {
      const batch = new PieceBatch(material, 0, 0, batchOptions, this.quadFaces);
      dressQuarterBatch(batch, kind);
      this.group.add(batch);
      return batch;
    }
    add(spec, ids) {
      const c = cellOf(this, spec);
      c.specs.push(spec);
      for (const id of ids) c.ids.push(id);
    }
    // The near reach, and the shell's with the viewer `above` metres over the ground (reach.far); the small parts reach as far
    // from the eye as the near reach, so along the ground they reach less the higher the viewer is, and none from above it (from
    // 300 m up a window frame is a tenth of a pixel): a flyer's budget goes to the shells of what lies ahead
    fit(above) {
      const out = reach.far;
      this.nearD = this.reach || reach.near;
      this.shellD = out ? Math.max(this.nearD, Math.min(out.most, out.reach + out.rise * above)) : this.nearD;
      this.smallD = Math.sqrt(Math.max(0, this.nearD * this.nearD - above * above));
    }
    within(c) {
      return within(this, c);
    }
    wanted(c, keep = 1) {
      return wanted(this, c, keep);
    }
    beyond(c, keep = 1) {
      return beyond(this, c, keep);
    }
    // The nearest block that is wanted in kinds it lacks, or again, and is not being built (a block without its small parts only
    // while few such are being built and, unless it is a shell built again lean, which lightens the card, while the card holds
    // fewer bytes of blocks than the far reach allows); what blocks hold beyond keeping is let go on the way. The farthest shell
    // held is let go when the budget keeps a block well nearer it waiting, so that the budget goes to the blocks nearest the
    // viewer, or when the card holds a block's bytes or more over the budget, so that it is not asked for again at once. What a
    // block is wanted in goes by its distance from the viewer (cx, cz); which is nearest and farthest, by its distance from where a
    // moving viewer will be (lx, lz), so that a flyer's budget goes to the blocks ahead before those left behind.
    // A viewer at rest (still) keeps no margins: a block holds what is within reach, and while the budget binds, a shell is begun
    // for no block farther than the nearest such block of every quarter (settlement-quarter-rest.js), so that what the card holds
    // is the same whatever way the viewer came and however fast blocks were built.
    nearest(cx, cz, lx = cx, lz = cz, moving = false, still = false) {
      const budgetBytes = reach.far?.bytes,
        effectiveBytes = blockBytes + pendingBytes,
        busy = shellJobs >= FAR_JOBS,
        keep = still ? 0 : 1,
        ordered = still && !!budgetBytes;
      if (budgetBytes) {
        const lowWater = still ? budgetBytes : budgetBytes - Math.max(BUDGET_HYSTERESIS_MIN, budgetBytes * BUDGET_HYSTERESIS_SHARE);
        if (effectiveBytes >= budgetBytes) overBudget = true;
        else if (effectiveBytes < lowWater) overBudget = false;
      } else overBudget = false;
      const full = Boolean(budgetBytes && (overBudget || effectiveBytes >= budgetBytes)),
        vx = lx - cx,
        vz = lz - cz;
      let best = null,
        bestRank = Infinity,
        waiting = Infinity, // metres from (lx, lz) to the nearest block the budget keeps waiting
        floor = Infinity, // at rest: metres to the nearest block wanted in a shell it lacks
        farthest = null; // the farthest block that holds its shell alone
      for (const cell of this.list) {
        const dx = cx - cell.x,
          dz = cz - cell.z,
          ax = lx - cell.x,
          az = lz - cell.z,
          rank = (cell.rank = Math.sqrt(ax * ax + az * az)); // not Math.hypot, whose numbers are made anew at every call: this runs every frame
        cell.d = Math.sqrt(dx * dx + dz * dz);
        if (cell.held && !cell.building) {
          const gone = this.beyond(cell, keep) & cell.held;
          if (gone) this.drop(cell, gone);
        }
        if (cell.building || cell.fading) continue;
        if (cell.held && !(cell.held & SMALL) && rank > (farthest?.rank ?? 0)) farthest = cell;
        if (rank >= bestRank && !(ordered && rank < floor)) continue;
        const want = this.wanted(cell, keep);
        if (!want) continue;
        if (ordered && !(want & SMALL) && !(cell.held & SHELL)) {
          floor = Math.min(floor, rank);
          if (rank > rest.floor()) continue; // a nearer block, of this quarter or another, is given the budget first
        }
        if (rank >= bestRank) continue;
        // While moving, avoid tearing down and re-uploading an already-resident full shell into a lean shell,
        // and do not start brand-new far-shell builds strictly behind the camera while flying away from them.
        if (moving && !(want & SMALL)) {
          if (cell.held & SHELL && !cell.lean) continue;
          if (cell.d > this.nearD && (cell.x - cx) * vx + (cell.z - cz) * vz < 0) continue;
        }
        if (want & SMALL && cell.d >= this.smallD && full) continue; // small parts for a block a flyer is coming to wait for the budget, as a shell does
        if (!(want & SMALL) && full && !(cell.held & SHELL)) waiting = Math.min(waiting, rank);
        if (!(want & SMALL) && (busy || (full && !(cell.held & SHELL)))) continue;
        bestRank = rank;
        best = cell;
      }
      this.floor = floor;
      if (
        !still &&
        farthest &&
        (farthest.rank > waiting + SWAP ||
          (budgetBytes && blockBytes - farthest.bytes >= budgetBytes && farthest.rank > this.smallD + KEEP))
      )
        this.drop(farthest, farthest.held);
      return best;
    }
    // Begins the kinds a block is wanted in, by the margins it was chosen with (keep, as `nearest` had it): its plain houses are
    // asked of the pool, the rest are left for the page (update).
    begin(cell, dissolveIn, keep = 1) {
      const plain = [],
        mine = [];
      const canSend = pooled();
      for (const spec of cell.specs) (canSend && isPlain(spec) ? plain : mine).push(spec);
      const want = this.wanted(cell, keep),
        lean = this.lean && !(want & SMALL),
        build = { lean, kinds: want, padded: PADDED, quadFaces: this.quadFaces && !mine.length },
        replacedBytes = this.replacedBytes(cell, want & cell.held),
        targetBytes = lean ? (cell.lastLeanBytes ?? DEFAULT_SHELL_BYTES) : (cell.lastFullBytes ?? DEFAULT_FULL_BYTES),
        estBytes = Math.max(0, targetBytes - replacedBytes),
        block = {
          c: cell,
          want,
          lean,
          dissolveIn,
          mine,
          B: mine.length ? kitNew(lean, want, true) : null,
          i: 0,
          ends: [],
          lit: [],
          pool: null,
          estBytes,
        };
      pendingBytes += estBytes;
      if (!(want & SMALL)) shellJobs++;
      block.waiting = plain.length > 0;
      if (block.waiting)
        pool.run(job, { specs: plain, build, bounds: true }).then(
          built => Object.assign(block, { pool: built, waiting: false }),
          () => Object.assign(block, { mine: cell.specs, B: kitNew(lean, want, true), i: 0, ends: [], lit: [], waiting: false }), // no answer: the page builds the block whole
        );
      cell.building = block;
      (this.job ||= []).push(block);
    }
    replacedBytes(cell, kinds) {
      if (!kinds) return 0;
      let sum = 0;
      for (let i = 0; i < cell.pieces.length; i++) if ((kinds >> cell.pieces[i][2]) & 1) sum += cell.pieces[i][4];
      return sum;
    }
    // Worker requests overlap; dispatch, fallback build and ordered installation stay budgeted per frame.
    update(cx, cz, lx, lz, atOnce, landingBudget = null, moving = false, still = false) {
      tendQuarterBatches(this, HOUSE_KEYS, { atOnce, maxTendsPerFrame, tendBytes: TEND_BYTES, frameFull, shareLeft, countHanded });
      this.outright = atOnce;
      for (let next = this.nearest(cx, cz, lx, lz, moving, still); next; next = this.nearest(cx, cz, lx, lz, moving, still))
        if (!startBlock.call(this, next, !atOnce, still ? 0 : 1)) break;
      if (!this.job) return;
      let finished = 0,
        waiting = false;
      for (const block of this.job) {
        while (block.i < block.mine.length && buildHouse(block));
        if (block.i < block.mine.length) break;
        if ((waiting ||= block.waiting)) continue;
        if (!atOnce && (frameFull() || (landingBudget && landingBudget.left <= 0))) break;
        const startingSend = !block.sending;
        if (startingSend) {
          if (!atOnce && deferForBatchRoom(this.prepare(block).entries, this.batches)) break;
          if (!sendBlock.call(this, block)) break;
        }
        // Upload within the frame's byte share; swap far -> near only once all pieces are resident.
        countHanded(this.sendMore(block, atOnce ? Infinity : shareLeft()));
        if (block.sending.pieces.some(piece => piece.ticket.id < 0) || !installBlock.call(this, block)) {
          if (startingSend && landingBudget) landingBudget.left--;
          break;
        }
        if (landingBudget) landingBudget.left--;
        finished++;
      }
      if (finished === this.job.length) this.job = null;
      else if (finished) this.job.splice(0, finished);
    }
    // Prepares a block's per-kind geometry arrays once so live frames can verify batch room before claiming GPU slots.
    prepare(b) {
      return prepareBlockEntries(b, HOUSE_KEYS, this.quadFaces);
    }
    // Starts the block's pieces of the kinds asked of it on their way to the quarter's batches (PieceBatch.upload).
    send(block) {
      const sendingBytes = beginBlockUploads(block, this.batches, HOUSE_KEYS, this.quadFaces),
        exactEst = Math.max(0, sendingBytes - this.replacedBytes(block.c, block.want & block.c.held));
      pendingBytes += exactEst - block.estBytes;
      block.estBytes = exactEst;
    }
    // Writes up to `bytes` more of the block's pieces, one after another; returns the bytes written.
    sendMore(b, bytes) {
      return stepBlockUploads(b, bytes);
    }
    // The block's pieces, all on the card (send), take their place; dissolveIn: the kinds it did not hold dissolve in over what
    // stood there (the block's far version, or the block without them); without it they stand there at once. Kinds it held
    // already (its shell built again, lean or full) take the old pieces' place at once.
    finish(block) {
      const { c: cell } = block,
        { windows, pieces } = block.sending,
        again = block.want & cell.held,
        dissolveIn = block.dissolveIn && (block.want & ~cell.held) !== 0;
      this.removePieces(cell, again);
      cell.fading = dissolveIn ? [] : null;
      block.sending = null;
      for (const { kit, batch, ticket, bytes, tris } of pieces) {
        const id = ticket.id;
        cell.pieces.push([batch, id, kit, tris, bytes]);
        cell.bytes += bytes;
        this.tris += tris;
        blockBytes += bytes;
        if (!dissolveIn || (again >> kit) & 1) continue;
        // The fade draws these same GPU buffers with the arriving material.
        batch.show(id, false);
        batch.setView(id, this.arriving[HOUSE_KEYS[kit]]);
        cell.fading.push([batch, id]);
      }
      cell.held |= block.want;
      cell.lean = block.lean;
      cell.building = null;
      pendingBytes = Math.max(0, pendingBytes - block.estBytes);
      block.estBytes = 0;
      if (block.lean) cell.lastLeanBytes = cell.bytes;
      else if (block.want & SMALL) cell.lastFullBytes = cell.bytes;
      if (!(block.want & SMALL)) shellJobs--;
      addLitWindows(windows);
      onWindowsLit(!cell.lit);
      cell.lit = true; // its windows' light stays on the ground when the block is let go, and is not laid again when it comes back
      if (dissolveIn) fades.arrive(cell);
      else fades.replaceTown(cell, true);
    }
    // Compacts one fragmented batch at a time using paced copies (`tendPack`) within the shared frame upload budget.
    pack(moving) {
      packQuarterBatches(this, HOUSE_KEYS, {
        moving,
        movingPackUse: MOVING_PACK_USE,
        tendBytes: TEND_BYTES,
        frameFull,
        shareLeft,
        countHanded,
        packFallback: packBatch,
      });
    }
    // Lets go of the kinds `kinds` (a bit each) of a block; the town's simple houses come back once it holds none. What it held
    // dissolves out over them, unless the viewer has just arrived or the block was still dissolving in.
    drop(cell, kinds) {
      let outright = this.outright;
      if (kinds === cell.held) {
        fades.forget(cell);
        if (cell.fading) {
          fades.endDissolve(cell, false);
          outright = true;
        }
      } else if (cell.fading) return; // The arrival queue still owns these pieces until the whole block finishes fading in.
      if (outright) this.removePieces(cell, kinds);
      else {
        const pieces = [];
        this.removePieces(cell, kinds, (batch, id, kit) => pieces.push([batch, id, kit]));
        if (pieces.length) fades.leave(this, pieces);
      }
      cell.held &= ~kinds;
      if (!cell.held) fades.replaceTown(cell, false);
      if (!this.tris) this.emptyBatches(); // the town left behind keeps no room on the card
    }
    // Takes a block's pieces of the kinds `kinds` from it, and out of the quarter's batches unless `keep` takes them (batch, id, kit)
    removePieces(cell, kinds, keep = null) {
      if (!kinds) return;
      cell.pieces = cell.pieces.filter(([batch, id, kit, tris, bytes]) => {
        if (!((kinds >> kit) & 1)) return true;
        if (keep) keep(batch, id, kit);
        else batch.remove(id);
        cell.bytes -= bytes;
        this.tris -= tris;
        blockBytes -= bytes;
        return false;
      });
    }
    // Every batch of the quarter let go of its room on the card
    emptyBatches() {
      for (const k of HOUSE_KEYS) this.batches[k].empty();
    }
    // The view a kind (its place in HOUSE_KEYS) is drawn in while it dissolves out
    leavingView(kit) {
      return this.leaving[HOUSE_KEYS[kit]];
    }
    // The material a kind of the house kit is drawn in (a quarter may override per kind via options.materialOf or subclassing)
    materialOf(kind) {
      return this._materialOf ? this._materialOf(kind) : materials[kind];
    }
  }
  const startBlock = budget.task(Quarter.prototype.begin);
  const buildHouse = budget.task(block => {
    const windows = litWindowCount();
    placeEach('houses of a quarter', [block.mine[block.i++]], spec => genHouse(block.B, spec)); // one that cannot be built costs itself alone
    block.ends.push(kitCounts(block.B));
    block.lit.push(takeLitWindows(windows));
  });
  const sendBlock = budget.task(Quarter.prototype.send);
  const installBlock = budget.task(Quarter.prototype.finish);
  const packBatch = budget.task(batch => batch.pack());

  const aheadOf = createGroundLookahead(lookahead);
  const landingBudget = { left: 0 };
  let firstQuarter = 0;
  function updateQuarters() {
    const { x, y, z } = camera.position,
      at = now(),
      ahead = aheadOf(x, z, at / 1000),
      above = reach.far ? Math.max(0, y - ground(x, z)) : 0,
      atOnce = !anyFrameDrawn(),
      budgetBytes = reach.far?.bytes,
      still = rest.look(x, y, z, at, !!budgetBytes);
    landingBudget.left = atOnce ? Infinity : maxLandingsPerFrame;
    fades.stepLeave(at);
    // at rest the blocks rank by where the viewer stands, not by where a lookahead still easing to it puts it
    const lx = still ? x : ahead.x,
      lz = still ? z : ahead.z,
      moving = !still && Math.abs(ahead.x - x) + Math.abs(ahead.z - z) > 1;
    for (let i = 0; i < quarters.length; i++) {
      const quarter = quarters[(firstQuarter + i) % quarters.length];
      quarter.fit(above);
      quarter.update(x, z, lx, lz, atOnce, landingBudget, moving, still);
      quarter.pack(moving);
    }
    if (quarters.length) firstQuarter = (firstQuarter + 1) % quarters.length;
    if (still && budgetBytes) rest.settle(budgetBytes, blockBytes, pendingBytes);
    fades.stepArrive(at);
  }
  const prepareQuarters = createQuarterStager({
    quarters,
    kitKeys: HOUSE_KEYS,
    reach,
    ground,
    fades,
    handOver,
    buildHouse,
    preShow,
    painted,
    now,
    onAbortJob: block => {
      pendingBytes = Math.max(0, pendingBytes - (block.estBytes || 0));
      block.estBytes = 0;
      if (!(block.want & SMALL)) shellJobs = Math.max(0, shellJobs - 1);
    },
  });
  return { Quarter, updateQuarters, prepareQuarters, quarters };
}
