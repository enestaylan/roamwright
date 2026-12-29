/**
 * Canal engineering structures for {@link geometry/towns/canal-network! | geometry/towns/canal-network}: stepped canal locks with
 * mitre gates and balance beams, arched stone street bridges, elevated high footbridges spanning
 * between tower pairs, and multi-tiered viewing galleries overlooking a reach. Worker-safe.
 *
 * @level place
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { lerp } from '../../math/numbers/scalar.js';
import { addRampDeck } from '../ground/ramp-deck.js';
import { LAP } from './fort-parts.js';
import { createCourtyardParts } from './house-kit-courtyard-parts.js';
import { plainUnitShapes, TRS } from '../builder/primitives.js';

const PROUD = 0.04; // metres that the wall of a lock stands before the canal's own, which goes on behind it

let towerArch;

/**
 * Builds a stepped canal lock chamber with masonry cheeks, stepped upper sill, two pairs of mitre
 * lock gates with iron hinge straps, weighted timber balance beams, and narrow gate footwalks.
 * @param {object} ctx - Shared canal-network build context.
 * @param {object} canal - Parent canal reach specification.
 * @param {object} lock - Lock descriptor `{ s, length?, drop?, gateAngle? }`.
 * @param {number} baseWaterY - Upper reach water surface elevation in metres.
 * @returns {object} Lock summary `{ s, u, v, upperY, lowerY, length }`.
 */
export function buildCanalLock(ctx, canal, lock, baseWaterY) {
  const { CANAL_NETWORK, canalSampleAt, stone, wood, iron, stoneCol, copingCol, wetCol, woodCol, ironCol, groundAt, solid, recordDeck } =
      ctx,
    length = lock.length ?? CANAL_NETWORK.lockLength,
    drop = lock.drop ?? CANAL_NETWORK.lockDrop,
    canalWidth = canal.width ?? CANAL_NETWORK.width,
    wallW = (canal.wallWidth ?? CANAL_NETWORK.wallWidth) + 0.55,
    bedD = canal.bedDepth ?? CANAL_NETWORK.bedDepth,
    sample = canalSampleAt(canal.pts, lock.s),
    upperY = baseWaterY,
    lowerY = upperY - drop,
    streetY = Math.max(groundAt(sample.u, sample.v), upperY + (canal.freeboard ?? CANAL_NETWORK.freeboard)),
    bedLow = lowerY - bedD,
    upU = sample.u - sample.du * (length * 0.5),
    upV = sample.v - sample.dv * (length * 0.5),
    loU = sample.u + sample.du * (length * 0.5),
    loV = sample.v + sample.dv * (length * 0.5);

  stone.box(upU, bedLow, -upV, 1.4, upperY - bedD * 0.45 - bedLow, canalWidth + 0.4, dim(wetCol, 0.8), sample.ang);

  for (const side of [-1, 1]) {
    // it goes on past the lock, before the face of the canal's own wall
    const across = canalWidth / 2 + wallW / 2 - PROUD,
      wallU = sample.u + sample.nu * across * side,
      wallV = sample.v + sample.nv * across * side;
    stone.box(
      wallU,
      bedLow - CANAL_NETWORK.footSink,
      -wallV,
      length + 2.4,
      streetY - (bedLow - CANAL_NETWORK.footSink),
      wallW,
      dim(stoneCol, 0.92),
      sample.ang,
    );
    stone.box(wallU, streetY, -wallV, length + 2.6, CANAL_NETWORK.copingHeight, wallW + 0.2, copingCol, sample.ang);
    solid(wallU, wallV, length * 0.5 + 1.2, wallW * 0.5, sample.ang);
  }

  const gateSpecs = [
    { u: upU, v: upV, sillY: upperY - bedD * 0.45 },
    { u: loU, v: loV, sillY: bedLow },
  ];
  const mitreAngle = lock.gateAngle ?? 0.34,
    leafLen = (canalWidth * 0.5) / Math.cos(mitreAngle) + 0.08;
  for (const gate of gateSpecs) {
    const gateH = streetY + 0.15 - gate.sillY;
    for (const side of [-1, 1]) {
      const hingeU = gate.u + sample.nu * (canalWidth * 0.5) * side,
        hingeV = gate.v + sample.nv * (canalWidth * 0.5) * side,
        leafAng = sample.ang - side * (Math.PI / 2 + mitreAngle),
        leafU = hingeU + Math.cos(leafAng) * (leafLen * 0.5),
        leafV = hingeV + Math.sin(leafAng) * (leafLen * 0.5);
      wood.box(leafU, gate.sillY, -leafV, leafLen, gateH, 0.28, dim(woodCol, 0.88), leafAng);
      for (const hFrac of [0.3, 0.62, 0.88]) {
        iron.box(leafU, gate.sillY + gateH * hFrac, -leafV, leafLen * 0.94, 0.09, 0.32, ironCol, leafAng);
      }
      // The walkway rides on the leaves. A straight crossing between the hinges would
      // hang over the water, detached from both halves of the gate at their meeting point.
      const top = streetY + 0.3,
        dx = Math.cos(leafAng),
        dv = Math.sin(leafAng),
        railU = leafU - side * dv * 0.43,
        railV = leafV + side * dx * 0.43;
      wood.box(leafU, top - 0.16, -leafV, leafLen, 0.16, 1.05, dim(woodCol, 1.25), leafAng);
      recordDeck(leafU, leafV, leafLen / 2, 0.525, leafAng, top, 'wood');
      for (const t of [-0.46, 0, 0.46]) {
        iron.box(railU + t * dx * leafLen, top, -railV - t * dv * leafLen, 0.08, 0.98, 0.08, ironCol, leafAng);
      }
      wood.box(railU, top + 0.96, -railV, leafLen, 0.1, 0.11, woodCol, leafAng);
      const beamLen = 3.2,
        bu = hingeU - dx * (beamLen * 0.45),
        bv = hingeV - dv * (beamLen * 0.45);
      iron.box(hingeU, gate.sillY, -hingeV, 0.4, top + 0.55 - gate.sillY, 0.4, ironCol, leafAng);
      wood.box(bu, top + 0.18, -bv, beamLen, 0.24, 0.24, dim(woodCol, 0.96), leafAng);
      iron.box(hingeU - dx * 2.8, top + 0.1, -hingeV + dv * 2.8, 0.45, 0.4, 0.4, ironCol, leafAng);
    }
  }
  return { s: lock.s, u: sample.u, v: sample.v, upperY, lowerY, length };
}

/** Metres a street bridge's spandrel stops short of its paving: each of the deck's twelve slabs slopes where its spandrel is level,
 * so the stone beside the slabs stays under them; the parapet is seated that far down into it. */
const SPANDREL_SEAT = 0.18;

/**
 * Builds an arched stone street bridge spanning a canal reach at chainage `bridge.s`.
 * @param {object} ctx - Shared canal-network build context.
 * @param {object} canal - Parent canal reach specification.
 * @param {object} bridge - Bridge descriptor `{ s, width?, archRise?, parapet? }`.
 * @param {number} waterY - Water surface height beneath the bridge in metres.
 * @returns {object} Bridge summary `{ s, u, v, width, span, crownY }`.
 */
export function buildCanalStreetBridge(ctx, canal, bridge, waterY) {
  const { CANAL_NETWORK, canalSampleAt, stone, stoneCol, copingCol, groundAt, solid, decks, addedDecks, frame } = ctx,
    canalWidth = canal.width ?? CANAL_NETWORK.width,
    wallW = canal.wallWidth ?? CANAL_NETWORK.wallWidth,
    bridgeWidth = bridge.width ?? CANAL_NETWORK.bridgeWidth,
    rise = bridge.archRise ?? CANAL_NETWORK.bridgeArchRise,
    parapetH = bridge.parapet ?? CANAL_NETWORK.bridgeParapet,
    sample = canalSampleAt(canal.pts, bridge.s),
    streetY = Math.max(groundAt(sample.u, sample.v), waterY + (canal.freeboard ?? CANAL_NETWORK.freeboard)),
    span = canalWidth + wallW * 1.6,
    crownY = streetY + rise * 0.65,
    crossAng = sample.ang + Math.PI / 2,
    segs = 12,
    segLen = span / segs,
    footY = waterY - (canal.bedDepth ?? CANAL_NETWORK.bedDepth) - 0.6,
    seat = SPANDREL_SEAT;

  for (const side of [-1, 1]) {
    const au = sample.u + sample.nu * (canalWidth * 0.5 + wallW * 0.65) * side,
      av = sample.v + sample.nv * (canalWidth * 0.5 + wallW * 0.65) * side;
    stone.box(au, footY, -av, wallW * 1.4, streetY - footY, bridgeWidth + 0.6, dim(stoneCol, 0.9), crossAng);
  }

  for (let i = 0; i < segs; i++) {
    const f0 = (i + 0.5) / segs - 0.5,
      t = f0 * 2,
      roadY = lerp(streetY, crownY, 1 - Math.abs(t)),
      archY = Math.min(roadY - 0.55, crownY - 0.55 - rise * t * t),
      su = sample.u + sample.nu * (f0 * span),
      sv = sample.v + sample.nv * (f0 * span),
      spandrelH = roadY - archY - seat;
    stone.box(su, archY, -sv, segLen + LAP, spandrelH, bridgeWidth, dim(stoneCol, 0.93 + 0.07 * (i % 2)), crossAng);
    for (const face of [-1, 1]) {
      const fu = su + sample.du * (bridgeWidth * 0.5 + 0.06) * face,
        fv = sv + sample.dv * (bridgeWidth * 0.5 + 0.06) * face;
      // the ring of the arch: a course of coping stone along the soffit, standing a little proud of the spandrel's face and seated in it
      stone.box(fu, archY, -fv, segLen + LAP, 0.36, 0.22, dim(copingCol, 0.94 + 0.08 * (i % 2)), crossAng);
      const pu = su + sample.du * (bridgeWidth * 0.5 - 0.22) * face,
        pv = sv + sample.dv * (bridgeWidth * 0.5 - 0.22) * face;
      // the parapet stands on the spandrel, its foot that deep in the course under the paving
      stone.box(pu, roadY - seat, -pv, segLen + 0.06, parapetH + seat, 0.42, dim(stoneCol, 0.98), crossAng);
      stone.box(pu, roadY + parapetH, -pv, segLen + 0.1, 0.14, 0.54, copingCol, crossAng);
    }
  }
  // Match the two walkable ramps exactly. Rolling a bottom-seated slab moves its top
  // centre sideways, so offset the foot to put the two upper edges together at the crown.
  for (const side of [-1, 1]) {
    const slope = -side * Math.atan2(crownY - streetY, span / 2),
      thickness = 0.32,
      along = (side * span) / 4 + thickness * Math.sin(slope);
    stone.box(
      sample.u + sample.nu * along,
      (streetY + crownY) / 2 - thickness * Math.cos(slope),
      -sample.v - sample.nv * along,
      Math.hypot(span / 2, crownY - streetY),
      thickness,
      bridgeWidth,
      copingCol,
      crossAng,
      0,
      slope,
    );
  }
  for (const face of [-1, 1]) {
    solid(
      sample.u + sample.du * (bridgeWidth * 0.5 - 0.22) * face,
      sample.v + sample.dv * (bridgeWidth * 0.5 - 0.22) * face,
      span * 0.5,
      0.3,
      crossAng,
    );
  }
  if (frame) {
    const half = span * 0.5;
    addRampDeck(decks, frame.world, {
      u0: sample.u - sample.nu * half,
      v0: sample.v - sample.nv * half,
      u1: sample.u,
      v1: sample.v,
      y0: streetY,
      y1: crownY,
      width: bridgeWidth - 0.9,
      endOverlap: 0.35,
    });
    addedDecks.push(decks[decks.length - 1]);
    addRampDeck(decks, frame.world, {
      u0: sample.u,
      v0: sample.v,
      u1: sample.u + sample.nu * half,
      v1: sample.v + sample.nv * half,
      y0: crownY,
      y1: streetY,
      width: bridgeWidth - 0.9,
      endOverlap: 0.35,
    });
    addedDecks.push(decks[decks.length - 1]);
  }
  return { s: bridge.s, u: sample.u, v: sample.v, width: bridgeWidth, span, crownY };
}

/**
 * Builds an elevated high footbridge spanning between flanking towers over a canal or street.
 * @param {object} ctx - Shared canal-network build context.
 * @param {object} bridge - High bridge spec `{ a?, b?, s?, span?, height?, width?, parapet?, archRise?, towers? }`.
 * @param {object | null} [canal=null] - Optional canal reach when specified by chainage `s`.
 * @returns {object | null} High bridge summary `{ a, b, deckY, width, span }`.
 */
export function buildCanalHighBridge(ctx, bridge, canal = null) {
  const { CANAL_NETWORK, canalSampleAt, stone, stoneCol, copingCol, groundAt, solid, recordDeck } = ctx;
  let start = bridge.a,
    end = bridge.b;
  if ((!start || !end) && canal) {
    const sample = canalSampleAt(canal.pts, bridge.s ?? 0),
      halfSpan = (bridge.span ?? (canal.width ?? CANAL_NETWORK.width) + 6) * 0.5;
    start = [sample.u - sample.nu * halfSpan, sample.v - sample.nv * halfSpan];
    end = [sample.u + sample.nu * halfSpan, sample.v + sample.nv * halfSpan];
  }
  if (!start || !end) return null;
  const du = end[0] - start[0],
    dv = end[1] - start[1],
    span = Math.hypot(du, dv);
  if (span < 2) return null;
  const ux = du / span,
    uv = dv / span,
    nx = -uv,
    normalV = ux,
    ang = Math.atan2(uv, ux),
    midU = (start[0] + end[0]) * 0.5,
    midV = (start[1] + end[1]) * 0.5,
    baseY = Math.max(groundAt(start[0], start[1]), groundAt(end[0], end[1])),
    deckY = baseY + (bridge.height ?? CANAL_NETWORK.highBridgeHeight),
    bridgeWidth = bridge.width ?? CANAL_NETWORK.highBridgeWidth,
    parapetH = bridge.parapet ?? CANAL_NETWORK.highBridgeParapet,
    archRise = bridge.archRise ?? Math.min(2.6, span * 0.16),
    clear = bridge.towers === false ? span : Math.max(0.1, span - (bridge.towers?.width ?? CANAL_NETWORK.highBridgeTowerWidth)),
    segs = Math.max(7, Math.round(clear / 1.8)),
    segLen = clear / segs;

  if (bridge.towers !== false) {
    const towerWidth = bridge.towers?.width ?? CANAL_NETWORK.highBridgeTowerWidth,
      radius = Math.min(bridgeWidth * 0.39, towerWidth * 0.31),
      pier = towerWidth / 2 - radius,
      spring = deckY + 2.6,
      crown = spring + radius + 0.65;
    // A road runs right through each tower. Keep the piers solid and give carts
    // the same clear width through the arch as the deck under it.
    towerArch ??= createCourtyardParts({ U: plainUnitShapes(), palette: {} }).archOpening;
    for (const [u, v] of [start, end]) {
      const ey = groundAt(u, v),
        top = Math.max(crown, ey + (bridge.towers?.height ?? (bridge.height ?? CANAL_NETWORK.highBridgeHeight) + 5.5)),
        put = (gb, geo, col, x, y, out, w, h, d, roll = 0) =>
          gb.add(geo, col, TRS(u + x * nx + out * ux, y, -v - x * normalV - out * uv, w, h, d, ang + Math.PI / 2, 0, roll));
      stone.box(u, ey - 1.5, -v, towerWidth + 0.5, 2.7, towerWidth + 0.5, dim(stoneCol, 0.86), ang);
      stone.box(u, ey + 1.2, -v, towerWidth, deckY - ey - 1.2, towerWidth, dim(stoneCol, 0.94), ang);
      for (const side of [-1, 1]) {
        const across = side * (radius + pier / 2),
          x = u + nx * across,
          z = v + normalV * across;
        stone.box(x, deckY - 0.02, -z, towerWidth, spring - deckY + 0.04, pier, stoneCol, ang);
        stone.box(x, spring - 0.18, -z, towerWidth + 0.2, 0.21, pier + 0.15, copingCol, ang);
        solid(x, z, towerWidth / 2, pier / 2, ang);
        // Narrow stair lights on each face, with a projecting sill.
        for (let y = ey + 3; y < deckY - 2.6; y += 3.4) {
          for (const [du, dv, turn] of [
            [ux, uv, ang],
            [nx, normalV, ang + Math.PI / 2],
          ]) {
            const edge = (side * towerWidth) / 2;
            stone.box(u + du * edge, y, -v - dv * edge, 0.12, 1.45, 0.56, dim(stoneCol, 0.19), turn);
            stone.box(u + du * edge, y - 0.16, -v - dv * edge, 0.42, 0.18, 0.96, copingCol, turn);
          }
        }
      }
      towerArch(stone, stone, put, stoneCol, copingCol, 0, spring, radius, 0, towerWidth, 0, towerWidth / 2, top);
      for (const band of [ey + 1.15, deckY - 1.4, top - 0.55])
        stone.box(u, band, -v, towerWidth + 0.38, 0.24, towerWidth + 0.38, copingCol, ang);
      stone.box(u, top - 0.15, -v, towerWidth + 0.68, 0.32, towerWidth + 0.68, dim(copingCol, 0.94), ang);
      stone.box(u, top + 0.17, -v, towerWidth - 0.24, 0.65, towerWidth - 0.24, stoneCol, ang);
      stone.box(u, top + 0.82, -v, towerWidth + 0.12, 0.18, towerWidth + 0.12, copingCol, ang);
      recordDeck(u, v, towerWidth / 2, radius, ang, deckY);
    }
  }

  for (let i = 0; i < segs; i++) {
    const f0 = (i + 0.5) / segs - 0.5,
      t = f0 * 2,
      su = midU + ux * (f0 * clear),
      sv = midV + uv * (f0 * clear),
      soffitY = deckY - 0.45 - archRise * (t * t),
      spandrelH = Math.max(0.45, deckY - soffitY);
    stone.box(su, soffitY, -sv, segLen + LAP, spandrelH, bridgeWidth, dim(stoneCol, 0.95 + 0.05 * (i % 2)), ang);
    for (const side of [-1, 1]) {
      const pu = su + nx * (bridgeWidth * 0.5 - 0.16) * side,
        pv = sv + normalV * (bridgeWidth * 0.5 - 0.16) * side;
      stone.box(pu, deckY, -pv, segLen + 0.04, 0.32, 0.3, dim(stoneCol, 0.96), ang);
      stone.box(pu, deckY + 0.32, -pv, 0.22, parapetH - 0.44, 0.22, dim(copingCol, 0.94), ang);
      stone.box(pu, deckY + parapetH - 0.14, -pv, segLen + 0.06, 0.14, 0.36, copingCol, ang);
    }
  }
  recordDeck(midU, midV, clear * 0.5, bridgeWidth * 0.5 - 0.32, ang, deckY, 'stone');
  return { a: start, b: end, deckY, width: bridgeWidth, span };
}

/**
 * Builds stepped multi-tiered viewing galleries overlooking a reach of a navigable canal.
 * @param {object} ctx - Shared canal-network build context.
 * @param {object} canal - Parent canal reach specification.
 * @param {object} gal - Gallery spec `{ s0, s1, side?, tiers?, depth?, tierHeight? }`.
 * @param {number} waterY - Water surface elevation along the gallery reach in metres.
 * @returns {void}
 */
export function buildCanalGalleries(ctx, canal, gal, waterY) {
  const { CANAL_NETWORK, canalSampleAt, stone, wood, stoneCol, copingCol, woodCol, roofCol, groundAt, recordDeck } = ctx,
    canalWidth = canal.width ?? CANAL_NETWORK.width,
    wallW = canal.wallWidth ?? CANAL_NETWORK.wallWidth,
    side = gal.side ?? 1,
    tiers = Math.max(1, gal.tiers ?? CANAL_NETWORK.galleryTiers),
    depth = gal.depth ?? CANAL_NETWORK.galleryDepth,
    tierH = gal.tierHeight ?? CANAL_NETWORK.galleryTierHeight,
    s0 = gal.s0 ?? 0,
    s1 = gal.s1 ?? s0 + 24,
    span = Math.max(4, s1 - s0),
    bays = Math.max(2, Math.round(span / 4.2)),
    bayLen = span / bays;

  for (let i = 0; i < bays; i++) {
    const sMid = s0 + (i + 0.5) * bayLen,
      sample = canalSampleAt(canal.pts, sMid),
      streetY = Math.max(groundAt(sample.u, sample.v), waterY + (canal.freeboard ?? CANAL_NETWORK.freeboard)),
      baseAcross = canalWidth * 0.5 + wallW;

    for (let t = 0; t < tiers; t++) {
      const stepBack = t * 0.75,
        floorY = streetY + t * tierH,
        across = baseAcross + stepBack + depth * 0.5,
        galleryU = sample.u + sample.nu * across * side,
        galleryV = sample.v + sample.nv * across * side,
        frontAcross = baseAcross + stepBack + 0.18,
        frontU = sample.u + sample.nu * frontAcross * side,
        frontV = sample.v + sample.nv * frontAcross * side,
        backAcross = baseAcross + stepBack + depth - 0.25,
        backU = sample.u + sample.nu * backAcross * side,
        backV = sample.v + sample.nv * backAcross * side;

      if (t === 0) {
        stone.box(galleryU, floorY - 0.35, -galleryV, bayLen + 0.08, 0.35, depth, dim(stoneCol, 0.94), sample.ang);
      } else {
        wood.box(galleryU, floorY - 0.22, -galleryV, bayLen + 0.08, 0.22, depth + 0.3, dim(woodCol, 0.95), sample.ang);
        for (const end of [-0.4, 0.4]) {
          wood.box(
            frontU + sample.du * (bayLen * end),
            floorY - 0.65,
            -frontV - sample.dv * (bayLen * end),
            0.24,
            0.45,
            0.6,
            dim(woodCol, 0.84),
            sample.ang,
          );
        }
      }
      stone.box(backU, floorY, -backV, bayLen + 0.08, tierH, 0.48, dim(stoneCol, 0.9 + 0.04 * (t % 2)), sample.ang);

      const postU = frontU - sample.du * (bayLen * 0.48),
        postV = frontV - sample.dv * (bayLen * 0.48);
      if (t === 0) stone.box(postU, floorY, -postV, 0.48, tierH, 0.48, copingCol, sample.ang);
      else wood.box(postU, floorY, -postV, 0.24, tierH, 0.24, woodCol, sample.ang);

      wood.box(frontU, floorY + 0.96, -frontV, bayLen + 0.06, 0.1, 0.16, dim(woodCol, 1.05), sample.ang);
      for (let b = 0; b < 4; b++) {
        const bf = (b + 0.5) / 4 - 0.5;
        wood.box(frontU + sample.du * (bf * bayLen), floorY, -frontV - sample.dv * (bf * bayLen), 0.09, 0.96, 0.09, woodCol, sample.ang);
      }
      if (t === tiers - 1) wood.box(galleryU, floorY + tierH - 0.05, -galleryV, bayLen + 0.2, 0.18, depth + 0.9, roofCol, sample.ang);
      recordDeck(galleryU, galleryV, bayLen * 0.5, depth * 0.45, sample.ang, floorY, t === 0 ? 'stone' : 'wood');
    }
  }
}
