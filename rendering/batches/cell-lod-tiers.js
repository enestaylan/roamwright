/**
 * Choosing what each cell shows from where the camera is: a whole object by distance, a cell's copies whole (near or far), or
 * each copy by its own hashed handover distances (`near -> far -> impostor`), with a hysteresis so none flickers at an edge.
 * The choice is written into the cell's record (`cell-lod-cell.js`); the edges it is made from are measured by
 * `cell-lod-edges.js`, the meshes are set to it by `cell-lod-swap.js`, and the batches and the table are told by
 * `cell-lod-shown.js`.
 *
 * @level part
 * @module
 */
import {
  CASTS_AROUND,
  CASTS_IN_VIEW,
  MODE_ALL_FAR,
  MODE_ALL_IMPOSTOR,
  MODE_MIXED,
  MODE_NONE,
  TIER_FAR,
  TIER_HIDDEN,
  TIER_IMPOSTOR,
  TIER_NEAR,
  ensureInstanceMetadata,
} from './cell-lod-cell.js';
import { measureEdges } from './cell-lod-edges.js';
import { FRUSTUM_INSIDE, FRUSTUM_OUTSIDE, FRUSTUM_STRADDLE, intersectsSphere, testSphere } from './cell-lod-frustum.js';
import { shadeFallsIntoView } from './instance-pack.js';
import { showCopiesByTier, showCopiesWhole } from './cell-lod-shown.js';
import { syncUnbatchedMeshes } from './cell-lod-swap.js';
/**
 * A cell's choice, as one fitting makes it: which tier its copies are shared among, how many in each, and which of the three
 * changed since the last fitting.
 * @typedef {object} TierChoice
 * @property {number} mode - How the copies are shared among the tiers (a `MODE_…`).
 * @property {number} was - The mode at the last fitting.
 * @property {number} near - Copies drawn near.
 * @property {number} far - Copies drawn far.
 * @property {number} imp - Copies drawn as impostors.
 * @property {boolean} nearChanged - Whether the near copies differ from the last fitting's.
 * @property {boolean} farChanged - Whether the far copies differ.
 * @property {boolean} impChanged - Whether the impostors differ.
 */

/**
 * Where the cell lies from the camera, and whether it has a far copy and impostors to hand over to.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state.; its `place` is filled in.
 * @param {import('./cell-lod-cell.js').Cell} cell - The cell.
 * @param {import('./cell-lod-cell.js').CellRecord} at - The cell's record.
 */
function measureCell(lod, cell, at) {
  const { view, place, frustum } = lod,
    dx = view.cx - at.cx,
    dz = view.cz - at.cz;
  place.horizontalSq = dx * dx + dz * dz;
  place.rawHorizDist = at.away = Math.sqrt(place.horizontalSq);
  place.detailDistance = place.rawHorizDist / view.rangeScale - at.r;
  place.hasFar = cell.far !== undefined || Boolean(cell.lo?.instanceMatrix);
  place.hasImp = at.impBatch >= 0 && at.species >= 0;
  if (frustum.active) {
    const pad = at.pad >= 0 ? at.pad : frustum.defaultPad,
      // Shadow-batched cells pack their own near-cascade shadow proxies separately, so eye culling never pulls behind-camera trees.
      shadowRange = at.castsShadow && at.shadowBatch < 0 ? frustum.shadowRange : 0,
      state = testSphere(frustum.frustum, at.cx, at.cy, at.cz, at.r + pad);
    place.pad = pad;
    place.shadowRangeSq = shadowRange * shadowRange;
    place.frustumState =
      state === FRUSTUM_OUTSIDE && shadowRange > 0 && place.rawHorizDist - at.r <= shadowRange ? FRUSTUM_STRADDLE : state;
  } else {
    place.frustumState = FRUSTUM_INSIDE;
    place.pad = 0;
    place.shadowRangeSq = 0;
  }
}

const WIDE = 48, // metres of a cell's radius past which each copy is asked by itself whether its shade falls into view
  ONE = { x: 0, y: 0, z: 0, r: 0 };

// Updates which instances of a shadow-batched cell the near sun's map may hold, and whether their shade may fall into view.
function updateCellShadow(lod, cell, at, limit) {
  const range = lod.frustum.shadowRange,
    { nearShade } = lod,
    outside = range > 0 && limit > 0 ? nearShade.outside(at.cx, at.cy, at.cz) : Infinity;
  if (outside > at.r) {
    if (at.shadowCount > 0) {
      at.shadowCount = 0;
      at.shadowAll = false;
      lod.shadowDirty[at.shadowBatch] = 1;
    }
    return;
  }
  const seen = shadeFallsIntoView(
    lod.frustum.active ? lod.frustum.frustum : null,
    lod.view.light,
    { x: at.cx, y: at.cy, z: at.cz, r: at.r },
    range,
  );
  if (seen !== at.shadowSeen) {
    at.shadowSeen = seen;
    lod.shadowDirty[at.shadowBatch] = 1;
  }
  if (outside <= -at.r) {
    if (!at.shadowAll || at.shadowCount !== limit) {
      at.shadowAll = true;
      at.shadowCount = limit;
      lod.shadowDirty[at.shadowBatch] = 1;
    }
    return;
  }
  ensureInstanceMetadata(cell, at);
  if (!at.shadowMask) at.shadowMask = new Uint8Array(at.total);
  const { px, py, pz, shadowMask: mask, shadowAll: wasAll, shadowCount: prevCount } = at,
    asksEach = seen && lod.frustum.active && lod.view.light && at.r > WIDE;
  ONE.r = Math.max(1, at.pad >= 0 ? at.pad : lod.frustum.defaultPad);
  let count = 0,
    changed = false;
  for (let k = 0; k < limit; k++) {
    let on = nearShade.outside(px[k], py[k], pz[k]) <= 0 ? CASTS_IN_VIEW : 0;
    if (on && asksEach) {
      ONE.x = px[k];
      ONE.y = py[k] + ONE.r / 2;
      ONE.z = pz[k];
      if (!shadeFallsIntoView(lod.frustum.frustum, lod.view.light, ONE, range)) on = CASTS_AROUND;
    }
    const was = wasAll ? (k < prevCount ? CASTS_IN_VIEW : 0) : mask[k];
    if (on !== was) changed = true;
    mask[k] = on;
    count += on ? 1 : 0;
  }
  if (changed || wasAll || count !== prevCount) {
    at.shadowAll = false;
    at.shadowCount = count;
    lod.shadowDirty[at.shadowBatch] = 1;
  }
}

// The most a cell is drawn from the camera: the distance, stretched by the lens as far as impostors are capped, and never
// past the cell's own reach.
function reachOf(lod, at) {
  const view = lod.view;
  return Math.min(view.distance * (view.lensScale > 1 ? Math.min(view.lensScale, lod.impostorLensCap) : 1), at.until);
}

// A cell whose near object is not instanced: shown whole while it is within range, as it always was.
function showWholeObject(lod, cell, at) {
  cell.mesh.visible = lod.place.frustumState !== FRUSTUM_OUTSIDE && lod.place.detailDistance < reachOf(lod, at);
}

// A stand of plants (`rendering/plants/plant-stand.js`) chooses for each of its plants as it is drawn: it is told the distances only.
function fitStand(lod, cell, at) {
  const { view } = lod,
    near = Math.max(Math.min(view.detail, at.near) * view.rangeScale, at.nearLeast),
    share = cell.full === undefined ? 1 : view.density;
  cell.stand.turn(Math.max(0, near * Math.min(view.lensScale, lod.nearLensCap)));
  cell.stand.span(0, 0, reachOf(lod, at) * view.rangeScale, false);
  cell.stand.thin(share, view.distance * lod.thinFrom * view.rangeScale, cell.full === undefined ? 1 : share * lod.thinTo);
}

// A cell without per-copy handovers (no jitter and no impostors, or a non-instanced far mesh that can only switch whole): its
// near mesh within the detail distance, else its far copy (batched, or its own), whole; and thinned past a share of the
// distance where the cell says how many it holds in full.
function showCellWhole(lod, cell, at) {
  const { view, place, table, frustum } = lod,
    shown = place.frustumState !== FRUSTUM_OUTSIDE && place.detailDistance < reachOf(lod, at),
    hasFar = place.hasFar || Boolean(cell.lo),
    nearDistance =
      view.cy === undefined ? place.detailDistance : Math.sqrt(place.horizontalSq + (view.cy - at.cy) ** 2) / view.rangeScale - at.r,
    nearThreshold = Math.max(Math.min(view.detail, at.near), at.nearLeast / view.rangeScale) * Math.min(view.lensScale, lod.nearLensCap),
    wasNear = at.nearBatch >= 0 ? at.nearCount > 0 : cell.mesh.visible,
    wasShown = wasNear || at.farCount > 0 || Boolean(cell.lo?.visible),
    near = frustum.frustumOnly && shown && wasShown ? wasNear : !hasFar || nearDistance < nearThreshold;
  let count = cell.farN ?? at.total;
  if (cell.full !== undefined) {
    count = Math.max(1, (cell.full * (place.detailDistance < view.distance * lod.thinFrom ? 1 : lod.thinTo) * view.density) | 0);
  }
  at.activeLimit = count;
  const nearCopies = shown && near ? count : 0;
  if (at.nearBatch >= 0) {
    if (at.nearCount !== nearCopies) {
      at.nearCount = nearCopies;
      lod.nearDirty[at.nearBatch] = 1;
    }
  } else {
    cell.mesh.visible = shown && near;
    if (cell.full !== undefined) cell.mesh.count = count;
  }
  if (cell.lo) {
    cell.lo.visible = shown && !near;
    if (cell.full !== undefined && cell.lo.isInstancedMesh) cell.lo.count = count;
  }
  if (at.shadowBatch >= 0) updateCellShadow(lod, cell, at, place.detailDistance < reachOf(lod, at) ? count : 0); // what is too far to be drawn casts nothing
  if (cell.far === undefined) return;
  const farCopies = shown && !near ? count : 0;
  const prevFar = at.farCount;
  at.farCount = farCopies;
  at.mode = farCopies > 0 ? MODE_ALL_FAR : MODE_NONE;
  if (at.shadowBatch >= 0 && prevFar !== farCopies) lod.shadowDirty[at.shadowBatch] = 1;
  if (farCopies > 0) lod.drawEnds[at.batch] = Math.max(lod.drawEnds[at.batch], cell.farStart + Math.min(cell.farN, farCopies));
  if (!lod.perInstanceTable) {
    // one entry a cell: how many of its copies the batch draws
    if (table.data[cell.far] !== farCopies || (lod.compact && prevFar !== farCopies)) {
      table.data[cell.far] = farCopies;
      if (lod.compact) lod.dirty[at.batch] = 1;
      view.changed = true;
    }
  } else showCopiesWhole(lod, cell, farCopies);
}

/**
 * The cell's distance from the camera in three dimensions, counting its height where the camera's is given.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state, its `place` and `view` measured.
 * @param {import('./cell-lod-cell.js').CellRecord} at - The cell's record.
 * @returns {number} Metres.
 */
function distanceIn3D(lod, at) {
  const { view, place } = lod;
  return view.cy === undefined ? place.rawHorizDist : Math.sqrt(place.horizontalSq + (view.cy - at.cy) ** 2);
}

// A cell that lies altogether within one tier, or past them all, is chosen at once from its nearest and farthest points. The
// choice says which tier, and which of the three changed; returns whether the cell was decided so.
function chooseWholeCell(lod, at, limit) {
  const { place, edges, choice } = lod,
    wasNear = at.nearCount,
    wasFar = at.farCount,
    wasImp = at.impCount,
    cellDist3D = distanceIn3D(lod, at);
  choice.mode = MODE_NONE;
  choice.near = 0;
  choice.far = 0;
  choice.imp = 0;
  const outerMax = lod.frustum.active && !place.hasFar && !place.hasImp ? edges.far * (1 + edges.jitter) + edges.farHyst : edges.impMax;
  if (place.rawHorizDist - at.r > outerMax) {
    // Entire cell lies past outer visibility range.
    if (choice.was !== MODE_NONE) {
      at.tiers.fill(TIER_HIDDEN, 0, limit);
      choice.nearChanged = wasNear > 0;
      choice.farChanged = wasFar > 0;
      choice.impChanged = wasImp > 0;
    }
    return true;
  }
  if ((!place.hasFar && !place.hasImp) || (!(lod.view.sharesNear && at.nearShare) && edges.near > 0 && cellDist3D + at.r < edges.nearMin)) {
    // Entire cell is strictly within `near`.
    choice.near = limit;
    if (wasNear !== limit || choice.was !== MODE_NONE) {
      at.tiers.fill(TIER_NEAR, 0, limit);
      choice.nearChanged = true;
      choice.farChanged = wasFar > 0;
      choice.impChanged = wasImp > 0;
    }
    return true;
  }
  if (place.hasFar && cellDist3D - at.r > edges.nearMax && place.rawHorizDist + at.r < edges.farMin) {
    // Entire cell is strictly within `far`.
    choice.mode = MODE_ALL_FAR;
    choice.far = limit;
    if (choice.was !== MODE_ALL_FAR || wasFar !== limit) {
      at.tiers.fill(TIER_FAR, 0, limit);
      choice.nearChanged = wasNear > 0;
      choice.farChanged = true;
      choice.impChanged = wasImp > 0;
    }
    return true;
  }
  if (
    place.hasImp &&
    (place.hasFar ? place.rawHorizDist - at.r > edges.farMax : cellDist3D - at.r > edges.nearMax) &&
    place.rawHorizDist + at.r < edges.impMin
  ) {
    // Entire cell is strictly within `impostor`.
    choice.mode = MODE_ALL_IMPOSTOR;
    choice.imp = limit;
    if (choice.was !== MODE_ALL_IMPOSTOR || wasImp !== limit) {
      at.tiers.fill(TIER_IMPOSTOR, 0, limit);
      choice.nearChanged = wasNear > 0;
      choice.farChanged = wasFar > 0;
      choice.impChanged = true;
    }
    return true;
  }
  return false;
}

// Hide every copy of an instanced cell when frustum culling rejects it (or a straddling cell lies past outer range).
function cullWholeCell(lod, at, limit) {
  const choice = lod.choice,
    hadNear = at.nearCount > 0,
    hadFar = at.farCount > 0,
    hadImp = at.impCount > 0;
  choice.mode = MODE_NONE;
  choice.near = 0;
  choice.far = 0;
  choice.imp = 0;
  if (hadNear || hadFar || hadImp) {
    at.tiers.fill(TIER_HIDDEN, 0, Math.max(limit, at.activeLimit));
    choice.nearChanged = hadNear;
    choice.farChanged = hadFar;
    choice.impChanged = hadImp;
  } else {
    choice.nearChanged = choice.farChanged = choice.impChanged = false;
  }
}

// A straddling cell: each copy is asked against its own hashed handover distances, and keeps its tier until it has crossed the
// edge by the hysteresis, so that none flickers where it stands near one. When `cullByFrustum` is set, copies outside the
// culling frustum and past `shadowRange` are hidden; when `frustumOnly` is set, already-visible copies keep their current tier.
function chooseEachCopy(lod, at, limit, cullByFrustum = false, frustumOnly = false) {
  const { view, place, edges, choice } = lod,
    px = at.px,
    py = at.py,
    pz = at.pz,
    { hNear } = at,
    nearShare = view.sharesNear ? at.nearShare : null,
    hFar = at.hFar,
    hImp = at.hImp,
    tiers = at.tiers,
    cx = view.cx,
    cz = view.cz,
    cy = view.cy,
    { near, far, imp, jitter, nearHyst, farHyst } = edges,
    hasFar = place.hasFar,
    hasImp = place.hasImp,
    nearEdge = !hasFar && !hasImp ? far : near,
    impostorHysteresis = lod.impostorHysteresis,
    frustum = cullByFrustum ? lod.frustum.frustum : null,
    pad = place.pad,
    padHalf = pad * 0.5,
    shadowRangeSq = place.shadowRangeSq;
  let nearCount = 0,
    farCount = 0,
    impCount = 0;
  choice.mode = MODE_MIXED;
  for (let k = 0; k < limit; k++) {
    const ix = cx - px[k],
      iz = cz - pz[k],
      d2Sq = ix * ix + iz * iz,
      was = tiers[k];

    let tier = TIER_HIDDEN;
    if (cullByFrustum && !(shadowRangeSq > 0 && d2Sq <= shadowRangeSq) && !intersectsSphere(frustum, px[k], py[k] + padHalf, pz[k], pad)) {
      tier = TIER_HIDDEN;
    } else if (frustumOnly && was !== TIER_HIDDEN) {
      tier = was;
    } else {
      const d3Sq = cy === undefined ? d2Sq : d2Sq + (cy - py[k]) * (cy - py[k]);
      if (nearEdge > 0) {
        const share = nearShare ? nearShare[k] : 1,
          myNear = share * nearEdge * (1 + jitter * (2 * hNear[k] - 1)) + (was === TIER_NEAR ? nearHyst : -nearHyst);
        if (myNear > 0 && d3Sq < myNear * myNear) tier = TIER_NEAR;
      }
      if (tier === TIER_HIDDEN && hasFar) {
        const myFar = far * (1 + jitter * (2 * hFar[k] - 1)) + (was === TIER_FAR ? farHyst : -farHyst);
        if (myFar > 0 && d2Sq < myFar * myFar) tier = TIER_FAR;
      }
      if (tier === TIER_HIDDEN && hasImp) {
        const myImp = imp * (1 + jitter * 0.5 * (2 * hImp[k] - 1)) + (was === TIER_IMPOSTOR ? impostorHysteresis : -impostorHysteresis);
        if (myImp > 0 && d2Sq < myImp * myImp) tier = TIER_IMPOSTOR;
      }
    }

    if (tier !== was) {
      tiers[k] = tier;
      if (was === TIER_NEAR || tier === TIER_NEAR) choice.nearChanged = true;
      if (was === TIER_FAR || tier === TIER_FAR) choice.farChanged = true;
      if (was === TIER_IMPOSTOR || tier === TIER_IMPOSTOR) choice.impChanged = true;
    }
    if (tier === TIER_NEAR) nearCount++;
    else if (tier === TIER_FAR) farCount++;
    else if (tier === TIER_IMPOSTOR) impCount++;
  }
  choice.near = nearCount;
  choice.far = farCount;
  choice.imp = impCount;
  if (farCount === limit) choice.mode = MODE_ALL_FAR;
  else if (impCount === limit) choice.mode = MODE_ALL_IMPOSTOR;
  else if (nearCount === limit || (nearCount === 0 && farCount === 0 && impCount === 0)) choice.mode = MODE_NONE;
}

/**
 * Fit a cell whose copies hand over one by one: choose each copy's tier, set its near mesh (and its unbatched far copy, if it
 * has one) to the choice, and tell its batch, the table and its impostor batch what changed.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state., the cell measured into its `place`.
 * @param {import('./cell-lod-cell.js').Cell} cell - The cell.
 * @param {import('./cell-lod-cell.js').CellRecord} at - The cell's record.
 */
function showCellByInstance(lod, cell, at) {
  const { view, place, edges, choice, frustum } = lod,
    total = at.total,
    // Impostors cost 2 triangles each, so impostor-backed forest cells keep full canopy density unless thinImpostors is set.
    thinShare =
      (!place.hasImp || lod.thinImpostors) && cell.full !== undefined && place.detailDistance >= view.distance * lod.thinFrom
        ? lod.thinTo
        : 1,
    limit = cell.full !== undefined ? Math.max(1, Math.min(total, (cell.full * thinShare * view.density) | 0)) : total,
    frustumOnly = frustum.frustumOnly;
  measureEdges(lod, at);
  // a change in how many copies are left in changes what each tier shows, whatever else moved
  choice.nearChanged = choice.farChanged = choice.impChanged = at.activeLimit !== limit;
  choice.was = at.mode;
  const outerMax = !place.hasFar && !place.hasImp ? edges.far * (1 + edges.jitter) + edges.farHyst : edges.impMax,
    casting = place.rawHorizDist - at.r > outerMax ? 0 : limit; // what is too far to be drawn casts nothing
  if (place.frustumState === FRUSTUM_OUTSIDE || (frustum.active && place.rawHorizDist - at.r > outerMax)) {
    cullWholeCell(lod, at, limit);
  } else {
    ensureInstanceMetadata(cell, at);
    if (
      frustumOnly &&
      place.frustumState === FRUSTUM_INSIDE &&
      at.activeLimit === limit &&
      at.nearCount + at.farCount + at.impCount === limit
    ) {
      if (cell.far !== undefined && at.farCount > 0) {
        lod.drawEnds[at.batch] = Math.max(lod.drawEnds[at.batch], cell.farStart + Math.min(cell.farN, limit));
      }
      if (at.shadowBatch >= 0) updateCellShadow(lod, cell, at, casting);
      return;
    } else if (place.frustumState === FRUSTUM_STRADDLE) {
      chooseEachCopy(lod, at, limit, true, frustumOnly);
    } else if (frustumOnly) {
      chooseEachCopy(lod, at, limit, false, true);
    } else if (!chooseWholeCell(lod, at, limit)) {
      chooseEachCopy(lod, at, limit, false, false);
    }
  }
  at.mode = choice.mode;
  at.activeLimit = limit;
  at.nearCount = choice.near;
  at.farCount = choice.far;
  at.impCount = choice.imp;
  syncUnbatchedMeshes(lod, cell, at);
  if (at.nearBatch >= 0 && (choice.nearChanged || choice.was !== choice.mode)) lod.nearDirty[at.nearBatch] = 1;
  if (at.shadowBatch >= 0) {
    updateCellShadow(lod, cell, at, casting);
    if (at.shadowCount > 0 && (choice.nearChanged || choice.farChanged)) lod.shadowDirty[at.shadowBatch] = 1; // near copies cast cut out, far ones whole
  }
  if (cell.far !== undefined) {
    if (choice.far > 0) lod.drawEnds[at.batch] = Math.max(lod.drawEnds[at.batch], cell.farStart + Math.min(cell.farN, limit));
    if (lod.compact) {
      if (choice.farChanged || choice.was !== choice.mode) lod.dirty[at.batch] = 1;
    } else if (lod.perInstanceTable) showCopiesByTier(lod, cell, at);
  }
  if (place.hasImp && (choice.impChanged || choice.was !== choice.mode)) lod.impDirty[at.impBatch] = 1;
}

/**
 * Fit one cell to the camera: a whole object by distance, a cell's copies whole where they do not hand over one by one, and
 * each copy by its own distances where they do.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state., the frame's view in its `view`.
 * @param {import('./cell-lod-cell.js').Cell} cell - The cell.
 * @param {import('./cell-lod-cell.js').CellRecord} at - The cell's record.
 * @returns {void}
 */
export function showCell(lod, cell, at) {
  if (cell.stand) return fitStand(lod, cell, at);
  measureCell(lod, cell, at);
  if (!at.sourceMatrix) showWholeObject(lod, cell, at);
  else if (!lod.place.hasImp && (lod.jitter === 0 || (cell.lo && !cell.lo.instanceMatrix))) showCellWhole(lod, cell, at);
  else showCellByInstance(lod, cell, at);
}
