// A settlement's houses near the viewer, built in detail a block at a time from the house kit's specs, and let go again: the
// streaming of a town's detailed blocks over its far version (`createTowns`).
//
// A block is built in all its kinds of the kit within the near reach of the viewer; where a far reach is given, further out, as far
// as it reaches, without its small parts (trim and cloth: window frames, shutters, door leaves, finials, awnings, lines), about two
// fifths of its triangles: a cheaper version of itself in the middle distance, where they are a pixel or less. A lean quarter
// builds that shell lean as well (the kit's `kitNew(lean)`), with fewer faces on what is rounded or fine, and builds a block's shell
// again in full when it comes within the near reach, and lean again once it is beyond keeping the full one.
//
// The pool's workers build the houses whose specs are plain (`isPlain`); the page builds any that call a function of their own, a
// little each frame, and joins the two, house by house in the block's order, into the arrays it would have built alone. Where
// there are no workers the page builds every house. All blocks' walls are one batch, all their roofs another, and so on: each
// block is a piece of the batch, culled by its own bounds, and the blocks in view are one draw call a material.
import * as THREE from 'three';
import { quadParts } from '../geometry/quad-parts.js';
import { geometryOf } from '../geometry/builder.js';
import { isPlain } from '../geometry/house-kit-pool.js';
import { insertPartGroups } from '../geometry/part-ranges.js';
import { createGroundLookahead } from '../motion/ground-lookahead.js';
import { fadingOf } from './material-lod.js';
import { createBlockDissolve, DISSOLVE_MS } from './settlement-dissolve.js';
import { createBlockWarmer } from './settlement-quarter-warm.js';
import { blockReach } from '../runtime/settlement-reach.js';

// A block's arrays are padded: four bytes to a normal and a colour, which the card keeps as they are, where it kept a four-byte
// copy beside three-byte ones. The colour's fourth byte is an opaque alpha, and Three.js compiles a material drawn with it as a
// program of its own (vertex alpha): so the blocks are drawn in twins of the kit's materials (`blockMaterial`), for a material
// drawn both ways switched programs at every draw.
const PADDED = true;
const castsShadow = kind => kind !== 'glass' && kind !== 'trim' && kind !== 'stain';
const outOfMirror = kind => kind === 'wood' || kind === 'trim' || kind === 'cloth' || kind === 'stain'; // a mirror shows walls, roofs and windows, not the woodwork
// A kind's batch, cast and received in the passes it belongs to: the woodwork on layer 1 alone, which a mirror leaves out.
function dressBatch(mesh, kind) {
  mesh.castShadow = castsShadow(kind);
  mesh.receiveShadow = kind !== 'stain';
  mesh.matrixAutoUpdate = false;
  if (!outOfMirror(kind)) return;
  mesh.layers.disable(0); // drawn on layer 1 alone, which the mirror leaves out (keeping a still caster's mark)
  mesh.layers.enable(1);
}
// A budget that runs every step at once, for a world that paces nothing.
const unpaced = {
  task: step =>
    function runAtOnce(...args) {
      step.apply(this, args);
      return true;
    },
};
// The bytes a block's arrays of one kind take on the card
const bytesOf = parts => Object.values(parts).reduce((sum, array) => sum + array.byteLength, 0);

/**
 * The streaming of settlements' detailed blocks, bound to a world's house kit, materials, renderer and clock.
 * @param {object} o
 * @param {object} o.houseKit - The world's house kit (`createHouseKit`): `KIT_KEYS`, `genHouse`, `kitNew`, `kitCounts`,
 * `addLitWindows`, `litWindowCount` and `takeLitWindows`.
 * @param {Object<string, import('three').Material>} o.materials - A material for each of the kit's kinds, read when a quarter
 * is made (a quarter's `materialOf(kind)` may give another).
 * @param {{ value: number }} o.arriving - The share of their pixels the dissolving-in materials draw, which the stream writes.
 * @param {(material: import('three').Material, share?: { value: number }) => import('three').Material} [o.fading] - The
 * dissolving copy of a material, drawing `share` of its pixels (`arriving` when not given; `fadingOf` of `material-lod.js`).
 * @param {(material: import('three').Material) => import('three').Material} [o.blockMaterial] - The material a block's
 * padded arrays are drawn in (a twin of the kit's that reads a four-byte colour); the material itself if not given.
 * @param {Function} o.PieceBatch - The renderer's batch class (`createPieceBatch`).
 * @param {number} [o.batchOptions] - The batches' growth (`TIGHT` of `piece-batch.js`).
 * @param {import('three').Camera} o.camera - The viewer.
 * @param {(x: number, z: number) => number} o.ground - The ground's height in metres, under the viewer.
 * @param {{ near: number, far: ({ reach: number, rise: number, most: number, bytes: number }|null) }} o.reach - Read every
 * frame (a preset's figures, through getters): `near`, metres over the ground a block is built whole; `far`, where given, a
 * block's shell `reach` metres out plus `rise` for every metre the viewer is above the ground, `most` metres at most, while the
 * card holds fewer than `bytes` of every quarter's blocks.
 * @param {object} o.handOver - The renderer's hand-over to the card (`createHandOver`): `anyFrameDrawn`, `countHanded`,
 * `frameFull` and `shareLeft`.
 * @param {{ task: Function }} [o.budget] - The frame's budget for optional work (`createFrameBudget`); every step at once if not given.
 * @param {{ pooled: () => boolean, ready: (job: string) => void, run: (job: string, input: object) => Promise<object> }} [o.pool] -
 * The worker pool that builds plain houses (`job`); the page builds them all if not given.
 * @param {string} [o.job] - The pool's job that builds houses (`'houses'`).
 * @param {(fresh: boolean) => void} [o.onWindowsLit] - Told when a block's lit windows were added to the kit's list: `fresh`
 * when the block was not built before (its windows' light is not laid yet).
 * @param {object[]} [o.quarters] - The list the quarters are kept in (made here if not given).
 * @param {() => boolean} [o.loading] - Whether the world is behind its loading screen (the blocks' programs are warmed then).
 * @param {object} [o.lookahead] - Where a moving viewer will be (`createGroundLookahead`'s options).
 * @param {number} [o.dissolveMs] - Milliseconds a batch of blocks dissolves in or out over.
 * @param {number} [o.maxLandingsPerFrame=1] - Maximum worker-built blocks allowed to send or install per live frame across all quarters.
 * @param {number} [o.maxTendsPerFrame=1] - Maximum kit batches per quarter tended ahead of growth per live frame.
 * @param {() => number} [o.now] - The clock, in milliseconds.
 * @returns {{ Quarter: Function, updateQuarters: () => void, quarters: object[] }} `Quarter(town, parent, { cell, near, lean, materialOf, quadFaces })`:
 * a town's (`createTowns`) houses in cells `cell` metres to a side (40), under `parent`, with a near reach of its own (`near`
 * metres), a lean shell, and an optional `materialOf(kind)` override returning the material for a kit kind. A quarter
 * may set `quadFaces` to share a repeating index for four-vertex faces. `quarter.add(spec, ids)`
 * gives it a house's spec and the ids of the town's parts it stands in for.
 * `updateQuarters()`, once a frame: every quarter fitted to the viewer and its blocks built, sent, dissolved and let go.
 */
export function createQuarterStream({
  houseKit,
  materials,
  arriving,
  fading = (material, share = arriving) => fadingOf(material, share),
  blockMaterial = material => material,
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
  dissolveMs = DISSOLVE_MS,
  maxLandingsPerFrame = 1,
  maxTendsPerFrame = 1,
  now = () => performance.now(),
}) {
  const { KIT_KEYS, genHouse, kitNew, kitCounts, addLitWindows, litWindowCount, takeLitWindows } = houseKit;
  const { anyFrameDrawn, countHanded, frameFull, shareLeft } = handOver;
  const pooled = () => !!pool?.pooled();
  const fades = createBlockDissolve({ arriving, ms: dissolveMs }),
    warmBlocks = createBlockWarmer({ loading, now }),
    { SMALL, SHELL, KEEP, wanted, within, beyond } = blockReach(KIT_KEYS);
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
    constructor(town, parent, o = {}) {
      if (pooled()) pool.ready(job); // the workers fetch the house kit while the land is built, before the first block is asked of them
      this.town = town;
      this.quadFaces = !!o.quadFaces;
      this.group = new THREE.Group();
      parent.add(this.group);
      this._materialOf = o.materialOf || null;
      this.batches = {};
      this.arriving = {};
      this.leaving = {}; // the blocks let go, while they dissolve out
      for (const kind of KIT_KEYS) {
        const material = this.materialOf(kind);
        this.batches[kind] = this.addBatch(blockMaterial(material), kind);
        this.arriving[kind] = this.batches[kind].materialView(blockMaterial(fading(material)));
        this.leaving[kind] = this.batches[kind].materialView(blockMaterial(fading(material, fades.leavingShare)));
      }
      warmBlocks(this);
      this.cs = o.cell || 40;
      this.reach = o.near || null; // metres over the ground its blocks are built whole, where it has a reach of its own (a farm's)
      this.nearD = this.reach || reach.near; // that reach, or the preset's (fit)
      this.shellD = this.nearD; // metres over the ground a block's shell reaches from the viewer (fit)
      this.smallD = this.nearD; // and its small parts, from where the viewer will be (fit)
      this.lean = !!o.lean;
      this.cells = new Map();
      this.list = [];
      this.job = null; // the blocks being built, nearest first, while there are any: [{ c, ... }] (begin)
      this.tris = 0;
      this.outright = false; // blocks let go now are let go at once, without dissolving out (the viewer has just arrived)
      this.tendCursor = 0;
      quarters.push(this);
    }
    addBatch(material, kind) {
      const batch = new PieceBatch(material, 0, 0, batchOptions, this.quadFaces);
      dressBatch(batch, kind);
      this.group.add(batch);
      return batch;
    }
    add(spec, ids) {
      const cs = this.cs,
        gx = Math.floor(spec.x / cs),
        gz = Math.floor(spec.z / cs),
        k = gx + ':' + gz;
      let c = this.cells.get(k);
      if (!c) {
        // d: metres from the viewer when last looked at, rank: from where the viewer will be (nearest); held: a bit for each kind of
        // the kit built (KIT_KEYS's order); lean: its shell was built lean; pieces: [batch, id, kind, triangles, bytes] of each built
        // kind that has any; fading: its own meshes while what was built last dissolves in; replaced: the town's simple houses
        // under it are hidden; bytes: their charge against the streaming budget
        c = {
          quarter: this,
          specs: [],
          ids: [],
          x: (gx + 0.5) * cs,
          z: (gz + 0.5) * cs,
          d: 0,
          rank: 0,
          held: 0,
          lean: false,
          pieces: [],
          fading: null,
          replaced: false,
          bytes: 0,
        };
        this.cells.set(k, c);
        this.list.push(c);
      }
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
    wanted(c) {
      return wanted(this, c);
    }
    beyond(c) {
      return beyond(this, c);
    }
    // The nearest block that is wanted in kinds it lacks, or again, and is not being built (a block without its small parts only
    // while few such are being built and, unless it is a shell built again lean, which lightens the card, while the card holds
    // fewer bytes of blocks than the far reach allows); what blocks hold beyond keeping is let go on the way. The farthest shell
    // held is let go when the budget keeps a block well nearer it waiting, so that the budget goes to the blocks nearest the
    // viewer, or when the card holds a block's bytes or more over the budget, so that it is not asked for again at once. What a
    // block is wanted in goes by its distance from the viewer (cx, cz); which is nearest and farthest, by its distance from where a
    // moving viewer will be (lx, lz), so that a flyer's budget goes to the blocks ahead before those left behind.
    nearest(cx, cz, lx = cx, lz = cz, moving = false) {
      const budgetBytes = reach.far?.bytes,
        effectiveBytes = blockBytes + pendingBytes,
        busy = shellJobs >= FAR_JOBS;
      if (budgetBytes) {
        const lowWater = budgetBytes - Math.max(BUDGET_HYSTERESIS_MIN, budgetBytes * BUDGET_HYSTERESIS_SHARE);
        if (effectiveBytes >= budgetBytes) overBudget = true;
        else if (effectiveBytes < lowWater) overBudget = false;
      } else overBudget = false;
      const full = Boolean(budgetBytes && (overBudget || effectiveBytes >= budgetBytes)),
        vx = lx - cx,
        vz = lz - cz;
      let best = null,
        bd = Infinity,
        waiting = Infinity, // metres from (lx, lz) to the nearest block the budget keeps waiting
        farthest = null; // the farthest block that holds its shell alone
      for (const c of this.list) {
        const dx = cx - c.x,
          dz = cz - c.z,
          ax = lx - c.x,
          az = lz - c.z,
          rank = (c.rank = Math.sqrt(ax * ax + az * az)); // not Math.hypot, whose numbers are made anew at every call: this runs every frame
        c.d = Math.sqrt(dx * dx + dz * dz);
        if (c.held && !c.building) {
          const gone = this.beyond(c) & c.held;
          if (gone === c.held || (gone && !c.fading)) this.drop(c, gone); // a block dissolving in is let go whole, or not yet
        }
        if (c.building || c.fading) continue;
        if (c.held && !(c.held & SMALL) && rank > (farthest?.rank ?? 0)) farthest = c;
        if (rank >= bd) continue;
        const want = this.wanted(c);
        if (!want) continue;
        // While moving, avoid tearing down and re-uploading an already-resident full shell into a lean shell,
        // and do not start brand-new far-shell builds strictly behind the camera while flying away from them.
        if (moving && !(want & SMALL)) {
          if (c.held & SHELL && !c.lean) continue;
          if (c.d > this.nearD && (c.x - cx) * vx + (c.z - cz) * vz < 0) continue;
        }
        if (want & SMALL && c.d >= this.smallD && full) continue; // small parts for a block a flyer is coming to wait for the budget, as a shell does
        if (!(want & SMALL) && full && !(c.held & SHELL)) waiting = Math.min(waiting, rank);
        if (!(want & SMALL) && (busy || (full && !(c.held & SHELL)))) continue;
        bd = rank;
        best = c;
      }
      if (
        farthest &&
        (farthest.rank > waiting + SWAP ||
          (budgetBytes && blockBytes - farthest.bytes >= budgetBytes && farthest.rank > this.smallD + KEEP))
      )
        this.drop(farthest, farthest.held);
      return best;
    }
    // Begins the kinds a block is wanted in: its plain houses are asked of the pool, the rest are left for the page (update).
    begin(c, dissolveIn) {
      const plain = [],
        mine = [];
      const canSend = pooled();
      for (const spec of c.specs) (canSend && isPlain(spec) ? plain : mine).push(spec);
      const want = this.wanted(c),
        lean = this.lean && !(want & SMALL),
        build = { lean, kinds: want, padded: PADDED, quadFaces: this.quadFaces && !mine.length },
        replacedBytes = this.replacedBytes(c, want & c.held),
        targetBytes = lean ? (c.lastLeanBytes ?? DEFAULT_SHELL_BYTES) : (c.lastFullBytes ?? DEFAULT_FULL_BYTES),
        estBytes = Math.max(0, targetBytes - replacedBytes),
        b = {
          c,
          want,
          lean,
          dissolveIn,
          mine,
          B: mine.length ? kitNew(lean, want) : null,
          i: 0,
          ends: [],
          lit: [],
          pool: null,
          estBytes,
        };
      pendingBytes += estBytes;
      if (!(want & SMALL)) shellJobs++;
      b.waiting = plain.length > 0;
      if (b.waiting)
        pool.run(job, { specs: plain, build, bounds: true }).then(
          built => Object.assign(b, { pool: built, waiting: false }),
          () => Object.assign(b, { mine: c.specs, B: kitNew(lean, want), i: 0, ends: [], lit: [], waiting: false }), // no answer: the page builds the block whole
        );
      c.building = b;
      (this.job ||= []).push(b);
    }
    replacedBytes(c, kinds) {
      if (!kinds) return 0;
      let sum = 0;
      for (let i = 0; i < c.pieces.length; i++) if ((kinds >> c.pieces[i][2]) & 1) sum += c.pieces[i][4];
      return sum;
    }
    // Worker requests overlap; dispatch, fallback build and ordered installation stay budgeted per frame.
    update(cx, cz, lx, lz, atOnce, landingBudget = null, moving = false) {
      // Grow batches ahead of streaming blocks (PieceBatch.tend), prioritizing batches already mid-growth so none
      // run out of room and fall back to a synchronous full-batch copy, and accounting for copy bytes in the frame share.
      if (atOnce) for (const k of KIT_KEYS) this.batches[k].tend();
      else {
        let tended = 0;
        for (let i = 0; i < KIT_KEYS.length && tended < maxTendsPerFrame && !frameFull(); i++) {
          const batch = this.batches[KIT_KEYS[i]];
          if (!batch.ahead) continue;
          tended++;
          countHanded(batch.tend(Math.min(shareLeft(), TEND_BYTES)) || 0);
        }
        for (let i = 0; i < KIT_KEYS.length && tended < maxTendsPerFrame && !frameFull(); i++) {
          const batch = this.batches[KIT_KEYS[this.tendCursor]];
          this.tendCursor = (this.tendCursor + 1) % KIT_KEYS.length;
          if (batch.ahead || !batch.nearlyFull?.()) continue;
          tended++;
          countHanded(batch.tend(Math.min(shareLeft(), TEND_BYTES)) || 0);
        }
      }
      this.outright = atOnce;
      for (let next = this.nearest(cx, cz, lx, lz, moving); next; next = this.nearest(cx, cz, lx, lz, moving))
        if (!startBlock.call(this, next, !atOnce)) break;
      if (!this.job) return;
      let finished = 0,
        waiting = false;
      for (const b of this.job) {
        while (b.i < b.mine.length && buildHouse(b));
        if (b.i < b.mine.length) break;
        if ((waiting ||= b.waiting)) continue;
        if (!atOnce && (frameFull() || (landingBudget && landingBudget.left <= 0))) break;
        const startingSend = !b.sending;
        if (startingSend) {
          // On live frames, never let batch.upload() trigger a synchronous multi-10MB grow() or finishAhead(true):
          // if any target batch lacks room, start paced ahead-of-need growth and defer sending until it finishes.
          if (!atOnce) {
            const { entries } = this.prepare(b);
            let blocked = false;
            for (const entry of entries) {
              const batch = this.batches[entry.k];
              if (batch.canFit && !batch.canFit(entry.vCount, entry.iCount)) {
                batch.prepareRoom?.(entry.vCount, entry.iCount);
                blocked = true;
              }
            }
            if (blocked) break;
          }
          if (!sendBlock.call(this, b)) break;
        }
        // Upload within the frame's byte share; swap far -> near only once all pieces are resident.
        countHanded(this.sendMore(b, atOnce ? Infinity : shareLeft()));
        if (b.sending.pieces.some(piece => piece.ticket.id < 0) || !installBlock.call(this, b)) {
          if (startingSend && landingBudget) landingBudget.left--;
          break;
        }
        if (landingBudget) landingBudget.left--;
        finished++;
      }
      if (finished === this.job.length) this.job = null;
      else if (finished) this.job.splice(0, finished);
    }
    // The block's arrays for each kind asked of it (null for the others): built by one side alone, they are the block's; else
    // each house's share of a kind is taken from whichever side built it, in the block's order. Also the lit windows of its
    // houses, in that order.
    kitParts(b) {
      const { pool: built, want } = b;
      const parts = KIT_KEYS.map((k, i) => {
        if (!((want >> i) & 1)) return null;
        return b.B ? b.B[k].parts(true, PADDED) : built.kits[i];
      });
      if (!built) return { parts, windows: b.lit.flat(), spheres: null };
      if (!b.mine.length) return { parts, windows: built.lit.flat(), spheres: built.spheres };

      const insertAt = [],
        windows = [];
      let local = 0,
        sent = 0;
      for (const spec of b.c.specs) {
        if (spec === b.mine[local]) windows.push(...b.lit[local++]);
        else {
          insertAt.push(b.ends[local - 1]);
          windows.push(...built.lit[sent++]);
        }
      }
      return { parts: insertPartGroups(parts, built.kits, insertAt, built.ends), windows, spheres: null };
    }
    // Prepares a block's per-kind geometry arrays once so live frames can verify batch room before claiming GPU slots.
    prepare(b) {
      if (b.prepared) return b.prepared;
      const { parts, windows, spheres } = this.kitParts(b),
        fromWorker = this.quadFaces && b.pool && !b.mine.length,
        entries = [];
      KIT_KEYS.forEach((k, kit) => {
        const part = parts[kit];
        if (!part?.position.length) return;
        const sourceVertices = fromWorker ? b.pool.ends.at(-1)[kit] / 3 : part.position.length / 3,
          packed = this.quadFaces && !fromWorker ? quadParts(part) : part,
          vCount = packed.position.length / 3,
          iCount = packed.index ? packed.index.length : vCount;
        entries.push({ kit, k, part, packed, sourceVertices, sphere: spheres?.[kit], vCount, iCount });
      });
      b.pool = b.B = null;
      return (b.prepared = { windows, entries });
    }
    // Starts the block's pieces of the kinds asked of it on their way to the quarter's batches (PieceBatch.upload): a large block
    // written whole held a frame 14 to 29 ms.
    send(b) {
      const { windows, entries } = this.prepare(b);
      b.sending = { windows, pieces: [] };
      for (const { kit, k, part, packed, sourceVertices, sphere } of entries) {
        const batch = this.batches[k],
          ticket = batch.upload(geometryOf(packed, sphere));
        // Keep the reach and eviction budget in the original triangle-list bytes.
        const bytes = (bytesOf(part) / (part.position.length / 3)) * sourceVertices;
        b.sending.pieces.push({ kit, batch, ticket, bytes, tris: sourceVertices / 3 });
      }
      const sendingBytes = b.sending.pieces.reduce((sum, piece) => sum + piece.bytes, 0),
        exactEst = Math.max(0, sendingBytes - this.replacedBytes(b.c, b.want & b.c.held));
      pendingBytes += exactEst - b.estBytes;
      b.estBytes = exactEst;
      b.prepared = null;
    }
    // Writes up to `bytes` more of the block's pieces, one after another; returns the bytes written
    sendMore(b, bytes) {
      let wrote = 0;
      for (const piece of b.sending.pieces) {
        if (piece.ticket.id >= 0) continue;
        while (piece.ticket.id < 0 && wrote < bytes) wrote += piece.batch.stepUpload(piece.ticket, bytes - wrote);
        if (piece.ticket.id < 0) break;
      }
      return wrote;
    }
    // The block's pieces, all on the card (send), take their place; dissolveIn: the kinds it did not hold dissolve in over what
    // stood there (the block's far version, or the block without them); without it they stand there at once. Kinds it held
    // already (its shell built again, lean or full) take the old pieces' place at once.
    finish(b) {
      const { c } = b,
        { windows, pieces } = b.sending,
        again = b.want & c.held,
        dissolveIn = b.dissolveIn && (b.want & ~c.held) !== 0;
      this.removePieces(c, again);
      c.fading = dissolveIn ? [] : null;
      b.sending = null;
      for (const { kit, batch, ticket, bytes, tris } of pieces) {
        const id = ticket.id;
        c.pieces.push([batch, id, kit, tris, bytes]);
        c.bytes += bytes;
        this.tris += tris;
        blockBytes += bytes;
        if (!dissolveIn || (again >> kit) & 1) continue;
        // The fade draws these same GPU buffers with the arriving material.
        batch.show(id, false);
        batch.setView(id, this.arriving[KIT_KEYS[kit]]);
        c.fading.push([batch, id]);
      }
      c.held |= b.want;
      c.lean = b.lean;
      c.building = null;
      pendingBytes = Math.max(0, pendingBytes - b.estBytes);
      b.estBytes = 0;
      if (b.lean) c.lastLeanBytes = c.bytes;
      else if (b.want & SMALL) c.lastFullBytes = c.bytes;
      if (!(b.want & SMALL)) shellJobs--;
      addLitWindows(windows);
      onWindowsLit(!c.lit);
      c.lit = true; // its windows' light stays on the ground when the block is let go, and is not laid again when it comes back
      if (dissolveIn) fades.arrive(c);
      else fades.replaceTown(c, true);
    }
    // Compacts one fragmented batch at a time using paced copies (`tendPack`) within the shared frame upload budget,
    // so live flights never suffer multi-tens-of-megabytes synchronous GPU copies.
    pack(moving) {
      if (frameFull()) return;
      const use = moving ? MOVING_PACK_USE : undefined,
        share = Math.min(shareLeft(), TEND_BYTES);
      for (const k of KIT_KEYS) {
        const batch = this.batches[k];
        if (!batch.packing) continue;
        countHanded(batch.tendPack(share, use) || 0);
        return;
      }
      for (const k of KIT_KEYS) {
        const batch = this.batches[k];
        if (batch.needsPack(use)) {
          if (batch.tendPack) countHanded(batch.tendPack(share, use) || 0);
          else if (!moving) packBatch(batch);
          return;
        }
      }
    }
    // Lets go of the kinds `kinds` (a bit each) of a block; the town's simple houses come back once it holds none. What it held
    // dissolves out over them, unless the viewer has just arrived or the block was still dissolving in.
    drop(c, kinds) {
      let outright = this.outright;
      if (kinds === c.held) {
        fades.forget(c);
        if (c.fading) {
          fades.endDissolve(c, false);
          outright = true;
        }
      }
      if (outright) this.removePieces(c, kinds);
      else {
        const pieces = [];
        this.removePieces(c, kinds, (batch, id, kit) => pieces.push([batch, id, kit]));
        if (pieces.length) fades.leave(this, pieces);
      }
      c.held &= ~kinds;
      if (!c.held) fades.replaceTown(c, false);
      if (!this.tris) this.emptyBatches(); // the town left behind keeps no room on the card
    }
    // Takes a block's pieces of the kinds `kinds` from it, and out of the quarter's batches unless `keep` takes them (batch, id, kit)
    removePieces(c, kinds, keep = null) {
      if (!kinds) return;
      c.pieces = c.pieces.filter(([batch, id, kit, tris, bytes]) => {
        if (!((kinds >> kit) & 1)) return true;
        if (keep) keep(batch, id, kit);
        else batch.remove(id);
        c.bytes -= bytes;
        this.tris -= tris;
        blockBytes -= bytes;
        return false;
      });
    }
    // Every batch of the quarter let go of its room on the card
    emptyBatches() {
      for (const k of KIT_KEYS) this.batches[k].empty();
    }
    // The view a kind (its place in KIT_KEYS) is drawn in while it dissolves out
    leavingView(kit) {
      return this.leaving[KIT_KEYS[kit]];
    }
    // The material a kind of the house kit is drawn in (a quarter may override per kind via options.materialOf or subclassing)
    materialOf(kind) {
      return this._materialOf ? this._materialOf(kind) : materials[kind];
    }
  }
  const startBlock = budget.task(Quarter.prototype.begin);
  const buildHouse = budget.task(b => {
    const windows = litWindowCount();
    genHouse(b.B, b.mine[b.i++]);
    b.ends.push(kitCounts(b.B));
    b.lit.push(takeLitWindows(windows));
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
      atOnce = !anyFrameDrawn();
    landingBudget.left = atOnce ? Infinity : maxLandingsPerFrame;
    fades.stepLeave(at);
    const moving = Math.abs(ahead.x - x) + Math.abs(ahead.z - z) > 1;
    for (let i = 0; i < quarters.length; i++) {
      const q = quarters[(firstQuarter + i) % quarters.length];
      q.fit(above);
      q.update(x, z, ahead.x, ahead.z, atOnce, landingBudget, moving);
      q.pack(moving);
    }
    if (quarters.length) firstQuarter = (firstQuarter + 1) % quarters.length;
    fades.stepArrive(at);
  }
  return { Quarter, updateQuarters, quarters };
}
