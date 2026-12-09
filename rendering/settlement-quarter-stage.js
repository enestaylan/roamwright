/**
 * Staged veiled-arrival builder for settlement quarters: frees out-of-range departure blocks,
 * builds wanted destination blocks across frames, pre-reserves `PieceBatch` buffers once per kind,
 * and routes every GPU upload through `preShow.prepare(..., { uploads })` so near houses are
 * resident on the GPU before the arrival veil lifts.
 *
 * @module
 */

import { nextFrame } from '../runtime/frame-yield.js';
import { quadParts } from '../geometry/quad-parts.js';
import { geometryOf } from '../geometry/builder.js';

const DEFAULT_MAX_BLOCKS = 16;
const DEFAULT_SLICE_MS = 3;

const bytesOf = parts => Object.values(parts).reduce((sum, array) => sum + array.byteLength, 0);

/**
 * Assemble the geometries and residency byte/triangle counts for each kit kind of a finished block `job`.
 * Clears `job.pool` and `job.B` once the typed arrays have been packed into geometries.
 *
 * @param {object} quarter Owning `Quarter` instance.
 * @param {object} job Finished block build descriptor.
 * @param {string[]} kitKeys Ordered kit kind names (`KIT_KEYS`).
 * @returns {{ windows: Array, prepared: Array<{ kit: number, batch: object, geometry: object, bytes: number, tris: number }> }}
 */
export function prepareBlockParts(quarter, job, kitKeys) {
  const { parts, windows, spheres } = quarter.kitParts(job);
  const prepared = [];
  for (let kit = 0; kit < kitKeys.length; kit++) {
    const part = parts[kit];
    if (!part?.position.length) continue;
    const fromWorker = quarter.quadFaces && job.pool && !job.mine.length;
    const sourceVertices = fromWorker ? job.pool.ends.at(-1)[kit] / 3 : part.position.length / 3;
    const packed = quarter.quadFaces && !fromWorker ? quadParts(part) : part;
    const geometry = geometryOf(packed, spheres?.[kit]);
    // Keep the reach and eviction budget in the original triangle-list bytes.
    const bytes = (bytesOf(part) / (part.position.length / 3)) * sourceVertices;
    prepared.push({ kit, batch: quarter.batches[kitKeys[kit]], geometry, bytes, tris: sourceVertices / 3 });
  }
  job.pool = job.B = null;
  return { windows, prepared };
}

function dropJobEntry(quarter, job) {
  if (!quarter.job) return;
  const idx = quarter.job.indexOf(job);
  if (idx >= 0) quarter.job.splice(idx, 1);
  if (!quarter.job.length) quarter.job = null;
}

/**
 * Create a veiled-arrival quarter stager bound to a `createQuarterStream` instance.
 *
 * @param {object} options
 * @param {object[]} options.quarters Live list of `Quarter` instances.
 * @param {{ near: number, far: object | null }} options.reach Reach getters from the quarter stream.
 * @param {(x: number, z: number) => number} options.ground Default ground height sampler.
 * @param {object} options.fades Dissolve controller (`stepLeave`).
 * @param {object} options.handOver Frame upload budget (`shareLeft`, `countHanded`).
 * @param {(job: object) => boolean} options.buildHouse Budgeted single-house local builder.
 * @param {{ prepare: Function } | null} [options.preShow=null] Optional `createPreShow` coordinator.
 * @param {() => Promise<void>} [options.painted=nextFrame] Frame yield callback.
 * @param {() => number} [options.now] Monotonic clock in milliseconds.
 * @param {(job: object) => void} [options.onAbortJob] Called when an unfinished job is dropped before `finish`.
 * @returns {(position: { x: number, y?: number, z: number }, options?: object) => Promise<number>}
 */
export function createQuarterStager({
  quarters,
  kitKeys,
  reach,
  ground,
  fades,
  handOver,
  buildHouse,
  preShow = null,
  painted = nextFrame,
  now = () => performance.now(),
  onAbortJob = () => {},
}) {
  let inFlight = null;

  function abortJob(quarter, job) {
    if (job.sending) {
      for (let i = 0; i < job.sending.pieces.length; i++) {
        const piece = job.sending.pieces[i];
        if (piece.ticket.id < 0) piece.batch.dropUpload(piece.ticket);
      }
      job.sending = null;
    }
    job.pool = job.B = null;
    if (job.c.building === job) job.c.building = null;
    dropJobEntry(quarter, job);
    onAbortJob(job);
  }

  /**
   * Stage detailed quarter blocks around `position` while an arrival is hidden behind a veil.
   * Drops out-of-range departure blocks outright first to keep peak GPU memory flat, builds near
   * destination blocks, pre-reserves batch buffers once, and uploads all pieces via `preShow`.
   *
   * @param {{ x: number, y?: number, z: number }} position Target viewer position in world metres.
   * @param {object} [options]
   * @param {AbortSignal} [options.signal] Optional abort signal cancelling staging between frames.
   * @param {{ prepare: Function } | null} [options.preShow] Override `createPreShow` coordinator.
   * @param {() => Promise<void>} [options.painted] Override frame yield callback.
   * @param {(x: number, z: number) => number} [options.ground] Override ground height sampler for target space.
   * @param {(quarter: object) => boolean} [options.filter] Optional predicate selecting quarters in the target space.
   * @param {number} [options.maxBlocks=16] Maximum blocks staged before lifting the veil (nearest first).
   * @param {boolean} [options.shells=false] Include far-shell blocks beyond `quarter.nearD`.
   * @param {boolean} [options.atOnce=false] Loading-screen mode: skip frame yields and upload pieces directly once workers reply.
   * @param {number} [options.sliceMs=3] Milliseconds of synchronous CPU preparation per frame slice.
   * @returns {Promise<number>} Count of destination blocks staged and installed.
   */
  return async function prepareQuarters(
    position,
    {
      signal,
      preShow: overridePreShow,
      painted: overridePainted,
      ground: overrideGround,
      filter = null,
      maxBlocks = DEFAULT_MAX_BLOCKS,
      shells = false,
      atOnce = false,
      sliceMs = DEFAULT_SLICE_MS,
    } = {},
  ) {
    signal?.throwIfAborted();
    if (!position || !quarters.length) return 0;

    // Serialize overlapping staging calls so two callers never claim or consume the same `quarter.job` entries.
    while (inFlight) {
      await inFlight.catch(() => {});
      signal?.throwIfAborted();
    }

    const stagePreShow = atOnce ? null : overridePreShow !== undefined ? overridePreShow : preShow;
    const yieldFrame = atOnce ? () => new Promise(resolve => setTimeout(resolve, 4)) : overridePainted || painted;
    const groundAt = overrideGround || ground;
    const { x, y = 0, z } = position;
    const activeQuarters = filter ? quarters.filter(filter) : quarters;
    if (!activeQuarters.length) return 0;

    let releaseFlight;
    inFlight = new Promise(resolve => {
      releaseFlight = resolve;
    });

    const above = reach.far ? Math.max(0, y - groundAt(x, z)) : 0;
    const staged = []; // { quarter, job, installed }
    const candidates = [];

    try {
      // 1. Flush leaving dissolves and drop out-of-range departure blocks outright before allocating new ones.
      fades.stepLeave(Infinity);
      for (let i = 0; i < activeQuarters.length; i++) {
        const q = activeQuarters[i];
        q.fit(above);
        q.outright = true;
        for (let j = 0; j < q.list.length; j++) {
          const c = q.list[j];
          const dx = x - c.x,
            dz = z - c.z;
          c.d = c.rank = Math.sqrt(dx * dx + dz * dz);
        }
        if (q.job) {
          for (const b of [...q.job]) {
            if (q.beyond(b.c)) abortJob(q, b);
            else {
              b.dissolveIn = false;
              staged.push({ quarter: q, job: b, installed: false });
            }
          }
        }
        for (let j = 0; j < q.list.length; j++) {
          const c = q.list[j];
          if (c.held && !c.building) {
            const gone = q.beyond(c) & c.held;
            if (gone) q.drop(c, gone);
          }
          if (c.building || c.fading) continue;
          const want = q.wanted(c);
          if (!want) continue;
          if (!shells && c.d >= q.nearD) continue;
          candidates.push({ quarter: q, cell: c, d: c.d });
        }
      }

      // 2. Dispatch nearest wanted destination blocks to workers in parallel (dissolveIn = false).
      candidates.sort((a, b) => a.d - b.d);
      const roomForNew = Math.max(0, maxBlocks - staged.length);
      const limit = Math.min(candidates.length, roomForNew);
      for (let i = 0; i < limit; i++) {
        const { quarter, cell } = candidates[i];
        quarter.begin(cell, false);
        staged.push({ quarter, job: cell.building, installed: false });
      }
      if (!staged.length) return 0;

      // Give departure drops and worker dispatches a clean frame boundary before local builds (skipped behind a loading bar).
      if (!atOnce) await yieldFrame();

      // 3. Finish local non-plain houses (budgeted unless behind a loading bar) and wait for worker replies.
      while (true) {
        signal?.throwIfAborted();
        let pending = false;
        const sliceStart = now();
        for (let i = 0; i < staged.length; i++) {
          const { job } = staged[i];
          if (job.sending || job.c.building !== job) continue;
          while (job.i < job.mine.length) {
            if (!buildHouse(job)) break;
            if (!atOnce && now() - sliceStart >= sliceMs) break;
          }
          if (job.i < job.mine.length || job.waiting) pending = true;
          if (!atOnce && now() - sliceStart >= sliceMs) break;
        }
        if (!pending) break;
        await yieldFrame();
      }

      // 4. Build geometries for newly finished blocks and compute exact per-batch reservations once.
      const preparedByEntry = new Map();
      const needed = new Map(); // batch -> { vertices, indices }
      let sliceStart = now();
      for (let i = 0; i < staged.length; i++) {
        signal?.throwIfAborted();
        const entry = staged[i];
        if (entry.job.sending || entry.job.c.building !== entry.job || (!entry.job.B && !entry.job.pool)) continue;
        const result = prepareBlockParts(entry.quarter, entry.job, kitKeys);
        preparedByEntry.set(entry, result);
        for (let p = 0; p < result.prepared.length; p++) {
          const { batch, geometry } = result.prepared[p];
          const verts = geometry.attributes.position.count;
          const idx = geometry.index ? geometry.index.count : 0;
          const sum = needed.get(batch) ?? { vertices: 0, indices: 0 };
          sum.vertices += verts;
          sum.indices += idx;
          needed.set(batch, sum);
        }
        if (!atOnce && i + 1 < staged.length && now() - sliceStart >= sliceMs) {
          await yieldFrame();
          sliceStart = now();
        }
      }

      // Pre-reserve each batch once so claiming every staged block never triggers repeated grow()/remake() copies.
      for (const [batch, need] of needed) {
        signal?.throwIfAborted();
        const grew = batch.reserve?.(batch.used.vertices + need.vertices, batch.used.indices + need.indices);
        if (!atOnce && grew) await yieldFrame();
      }

      // Claim upload tickets and assemble preShow upload tasks (installing each block as its last piece completes).
      const uploads = [];
      for (let i = 0; i < staged.length; i++) {
        const entry = staged[i];
        const { quarter, job } = entry;
        if (job.c.building !== job) {
          entry.installed = true;
          continue;
        }
        if (!job.sending) {
          const preparedEntry = preparedByEntry.get(entry);
          if (!preparedEntry) {
            entry.installed = true;
            continue;
          }
          const { windows, prepared } = preparedEntry;
          job.sending = {
            windows,
            pieces: prepared.map(({ kit, batch, geometry, bytes, tris }) => ({
              kit,
              batch,
              ticket: batch.upload(geometry),
              bytes,
              tris,
            })),
          };
        }
        const pieces = job.sending.pieces;
        if (!pieces.length) {
          quarter.finish(job);
          dropJobEntry(quarter, job);
          entry.installed = true;
          continue;
        }
        const pendingPieces = pieces.filter(piece => piece.ticket.id < 0);
        if (!pendingPieces.length) {
          quarter.finish(job);
          dropJobEntry(quarter, job);
          entry.installed = true;
          continue;
        }
        for (let p = 0; p < pendingPieces.length; p++) {
          const piece = pendingPieces[p];
          const isLast = p === pendingPieces.length - 1;
          uploads.push({
            step: maxBytes => piece.batch.stepUpload(piece.ticket, maxBytes),
            done: () => piece.ticket.id >= 0,
            onDone: isLast
              ? () => {
                  quarter.finish(job);
                  dropJobEntry(quarter, job);
                  entry.installed = true;
                }
              : undefined,
          });
        }
      }

      // 5. Route all quarter batch GPU uploads through prepareForShow (shared byte budget + WebGL2 GPU fence).
      if (uploads.length) {
        if (stagePreShow?.prepare) {
          await stagePreShow.prepare([], { uploads, signal });
        } else {
          for (let i = 0; i < uploads.length; i++) {
            const task = uploads[i];
            while (!task.done()) {
              signal?.throwIfAborted();
              const share = atOnce ? Infinity : handOver?.shareLeft ? handOver.shareLeft() : Infinity;
              const wrote = task.step(Math.max(1, share));
              if (wrote > 0) handOver?.countHanded?.(wrote);
              if (!task.done()) {
                if (wrote <= 0) break;
                await yieldFrame();
              }
            }
            task.onDone?.();
          }
        }
      }

      return staged.length;
    } catch (error) {
      for (let i = 0; i < staged.length; i++) {
        if (!staged[i].installed) abortJob(staged[i].quarter, staged[i].job);
      }
      throw error;
    } finally {
      for (let i = 0; i < activeQuarters.length; i++) activeQuarters[i].outright = false;
      inFlight = null;
      releaseFlight();
    }
  };
}
