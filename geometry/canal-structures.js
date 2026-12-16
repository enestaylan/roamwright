/**
 * Canal engineering structures for {@link module:geometry/canal-network}: stepped canal locks with
 * mitre gates and balance beams, arched stone street bridges, elevated high footbridges spanning
 * between tower pairs, and multi-tiered viewing galleries overlooking a reach. Worker-safe.
 * @module
 */

import { dim } from '../math/color.js';
import { lerp } from '../math/scalar.js';
import { addRampDeck } from './fort-parts.js';
import { createCourtyardParts } from './house-kit-courtyard-parts.js';
import { plainUnitShapes, TRS } from './primitives.js';

let towerArch;

/**
 * Builds a stepped canal lock chamber with masonry cheeks, stepped upper sill, two pairs of mitre
 * lock gates with iron hinge straps, weighted timber balance beams, and narrow gate footwalks.
 * @param {object} ctx - Shared canal-network build context.
 * @param {object} canal - Parent canal reach specification.
 * @param {object} lk - Lock descriptor `{ s, length?, drop?, gateAngle? }`.
 * @param {number} baseWaterY - Upper reach water surface elevation in metres.
 * @returns {object} Lock summary `{ s, u, v, upperY, lowerY, length }`.
 */
export function buildCanalLock(ctx, canal, lk, baseWaterY) {
  const { CANAL_NETWORK, canalSampleAt, stone, wood, iron, stoneCol, copingCol, wetCol, woodCol, ironCol, groundAt, solid, recordDeck } =
      ctx,
    length = lk.length ?? CANAL_NETWORK.lockLength,
    drop = lk.drop ?? CANAL_NETWORK.lockDrop,
    w = canal.width ?? CANAL_NETWORK.width,
    wallW = (canal.wallWidth ?? CANAL_NETWORK.wallWidth) + 0.55,
    bedD = canal.bedDepth ?? CANAL_NETWORK.bedDepth,
    sample = canalSampleAt(canal.pts, lk.s),
    upperY = baseWaterY,
    lowerY = upperY - drop,
    streetY = Math.max(groundAt(sample.u, sample.v), upperY + (canal.freeboard ?? CANAL_NETWORK.freeboard)),
    bedLow = lowerY - bedD,
    upU = sample.u - sample.du * (length * 0.5),
    upV = sample.v - sample.dv * (length * 0.5),
    loU = sample.u + sample.du * (length * 0.5),
    loV = sample.v + sample.dv * (length * 0.5);

  stone.box(upU, bedLow, -upV, 1.4, upperY - bedD * 0.45 - bedLow, w + 0.4, dim(wetCol, 0.8), sample.ang);

  for (const side of [-1, 1]) {
    const across = w / 2 + wallW / 2,
      wu = sample.u + sample.nu * across * side,
      wv = sample.v + sample.nv * across * side;
    stone.box(
      wu,
      bedLow - CANAL_NETWORK.footSink,
      -wv,
      length + 2.4,
      streetY - (bedLow - CANAL_NETWORK.footSink),
      wallW,
      dim(stoneCol, 0.92),
      sample.ang,
    );
    stone.box(wu, streetY, -wv, length + 2.6, CANAL_NETWORK.copingHeight, wallW + 0.2, copingCol, sample.ang);
    solid(wu, wv, length * 0.5 + 1.2, wallW * 0.5, sample.ang);
  }

  const gateSpecs = [
    { u: upU, v: upV, sillY: upperY - bedD * 0.45 },
    { u: loU, v: loV, sillY: bedLow },
  ];
  const mitreAngle = lk.gateAngle ?? 0.34,
    leafLen = (w * 0.5) / Math.cos(mitreAngle) + 0.08;
  for (const g of gateSpecs) {
    const gateH = streetY + 0.15 - g.sillY;
    for (const side of [-1, 1]) {
      const hu = g.u + sample.nu * (w * 0.5) * side,
        hv = g.v + sample.nv * (w * 0.5) * side,
        leafAng = sample.ang - side * (Math.PI / 2 + mitreAngle),
        lu = hu + Math.cos(leafAng) * (leafLen * 0.5),
        lv = hv + Math.sin(leafAng) * (leafLen * 0.5);
      wood.box(lu, g.sillY, -lv, leafLen, gateH, 0.28, dim(woodCol, 0.88), leafAng);
      for (const hFrac of [0.3, 0.62, 0.88]) {
        iron.box(lu, g.sillY + gateH * hFrac, -lv, leafLen * 0.94, 0.09, 0.32, ironCol, leafAng);
      }
      // The walkway rides on the leaves. A straight crossing between the hinges would
      // hang over the water, detached from both halves of the gate at their meeting point.
      const top = streetY + 0.3,
        dx = Math.cos(leafAng),
        dv = Math.sin(leafAng),
        railU = lu - side * dv * 0.43,
        railV = lv + side * dx * 0.43;
      wood.box(lu, top - 0.16, -lv, leafLen, 0.16, 1.05, dim(woodCol, 1.25), leafAng);
      recordDeck(lu, lv, leafLen / 2, 0.525, leafAng, top, 'wood');
      for (const t of [-0.46, 0, 0.46]) {
        iron.box(railU + t * dx * leafLen, top, -railV - t * dv * leafLen, 0.08, 0.98, 0.08, ironCol, leafAng);
      }
      wood.box(railU, top + 0.96, -railV, leafLen, 0.1, 0.11, woodCol, leafAng);
      const beamLen = 3.2,
        bu = hu - dx * (beamLen * 0.45),
        bv = hv - dv * (beamLen * 0.45);
      iron.box(hu, g.sillY, -hv, 0.4, top + 0.55 - g.sillY, 0.4, ironCol, leafAng);
      wood.box(bu, top + 0.18, -bv, beamLen, 0.24, 0.24, dim(woodCol, 0.96), leafAng);
      iron.box(hu - dx * 2.8, top + 0.1, -hv + dv * 2.8, 0.45, 0.4, 0.4, ironCol, leafAng);
    }
  }
  return { s: lk.s, u: sample.u, v: sample.v, upperY, lowerY, length };
}

/** Metres a street bridge's spandrel stops short of its paving: each of the deck's twelve slabs slopes where its spandrel is level,
 * so the stone beside the slabs stays under them; the parapet is seated that far down into it. */
const SPANDREL_SEAT = 0.18;

/**
 * Builds an arched stone street bridge spanning a canal reach at chainage `br.s`.
 * @param {object} ctx - Shared canal-network build context.
 * @param {object} canal - Parent canal reach specification.
 * @param {object} br - Bridge descriptor `{ s, width?, archRise?, parapet? }`.
 * @param {number} waterY - Water surface height beneath the bridge in metres.
 * @returns {object} Bridge summary `{ s, u, v, width, span, crownY }`.
 */
export function buildCanalStreetBridge(ctx, canal, br, waterY) {
  const { CANAL_NETWORK, canalSampleAt, stone, stoneCol, copingCol, groundAt, solid, decks, addedDecks, frame } = ctx,
    w = canal.width ?? CANAL_NETWORK.width,
    wallW = canal.wallWidth ?? CANAL_NETWORK.wallWidth,
    bw = br.width ?? CANAL_NETWORK.bridgeWidth,
    rise = br.archRise ?? CANAL_NETWORK.bridgeArchRise,
    parapetH = br.parapet ?? CANAL_NETWORK.bridgeParapet,
    sample = canalSampleAt(canal.pts, br.s),
    streetY = Math.max(groundAt(sample.u, sample.v), waterY + (canal.freeboard ?? CANAL_NETWORK.freeboard)),
    span = w + wallW * 1.6,
    crownY = streetY + rise * 0.65,
    crossAng = sample.ang + Math.PI / 2,
    segs = 12,
    segLen = span / segs,
    footY = waterY - (canal.bedDepth ?? CANAL_NETWORK.bedDepth) - 0.6,
    seat = SPANDREL_SEAT;

  for (const side of [-1, 1]) {
    const au = sample.u + sample.nu * (w * 0.5 + wallW * 0.65) * side,
      av = sample.v + sample.nv * (w * 0.5 + wallW * 0.65) * side;
    stone.box(au, footY, -av, wallW * 1.4, streetY - footY, bw + 0.6, dim(stoneCol, 0.9), crossAng);
  }

  for (let i = 0; i < segs; i++) {
    const f0 = (i + 0.5) / segs - 0.5,
      t = f0 * 2,
      roadY = lerp(streetY, crownY, 1 - Math.abs(t)),
      archY = Math.min(roadY - 0.55, crownY - 0.55 - rise * t * t),
      su = sample.u + sample.nu * (f0 * span),
      sv = sample.v + sample.nv * (f0 * span),
      spandrelH = roadY - archY - seat;
    stone.box(su, archY, -sv, segLen + 0.08, spandrelH, bw, dim(stoneCol, 0.93 + 0.07 * (i % 2)), crossAng);
    for (const face of [-1, 1]) {
      const fu = su + sample.du * (bw * 0.5 + 0.06) * face,
        fv = sv + sample.dv * (bw * 0.5 + 0.06) * face;
      // the ring of the arch: a course of coping stone along the soffit, standing a little proud of the spandrel's face and seated in it
      stone.box(fu, archY, -fv, segLen + 0.06, 0.36, 0.22, dim(copingCol, 0.94 + 0.08 * (i % 2)), crossAng);
      const pu = su + sample.du * (bw * 0.5 - 0.22) * face,
        pv = sv + sample.dv * (bw * 0.5 - 0.22) * face;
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
      bw,
      copingCol,
      crossAng,
      0,
      slope,
    );
  }
  for (const face of [-1, 1]) {
    solid(sample.u + sample.du * (bw * 0.5 - 0.22) * face, sample.v + sample.dv * (bw * 0.5 - 0.22) * face, span * 0.5, 0.3, crossAng);
  }
  if (frame) {
    const half = span * 0.5;
    addRampDeck(
      decks,
      frame.world,
      sample.u - sample.nu * half,
      sample.v - sample.nv * half,
      sample.u,
      sample.v,
      streetY,
      crownY,
      bw - 0.9,
      0.35,
    );
    addedDecks.push(decks[decks.length - 1]);
    addRampDeck(
      decks,
      frame.world,
      sample.u,
      sample.v,
      sample.u + sample.nu * half,
      sample.v + sample.nv * half,
      crownY,
      streetY,
      bw - 0.9,
      0.35,
    );
    addedDecks.push(decks[decks.length - 1]);
  }
  return { s: br.s, u: sample.u, v: sample.v, width: bw, span, crownY };
}

/**
 * Builds an elevated high footbridge spanning between flanking towers over a canal or street.
 * @param {object} ctx - Shared canal-network build context.
 * @param {object} hb - High bridge spec `{ a?, b?, s?, span?, height?, width?, parapet?, archRise?, towers? }`.
 * @param {object | null} [canal=null] - Optional canal reach when specified by chainage `s`.
 * @returns {object | null} High bridge summary `{ a, b, deckY, width, span }`.
 */
export function buildCanalHighBridge(ctx, hb, canal = null) {
  const { CANAL_NETWORK, canalSampleAt, stone, stoneCol, copingCol, groundAt, solid, recordDeck } = ctx;
  let a = hb.a,
    b = hb.b;
  if ((!a || !b) && canal) {
    const sample = canalSampleAt(canal.pts, hb.s ?? 0),
      halfSpan = (hb.span ?? (canal.width ?? CANAL_NETWORK.width) + 6) * 0.5;
    a = [sample.u - sample.nu * halfSpan, sample.v - sample.nv * halfSpan];
    b = [sample.u + sample.nu * halfSpan, sample.v + sample.nv * halfSpan];
  }
  if (!a || !b) return null;
  const du = b[0] - a[0],
    dv = b[1] - a[1],
    span = Math.hypot(du, dv);
  if (span < 2) return null;
  const ux = du / span,
    uv = dv / span,
    nx = -uv,
    nv = ux,
    ang = Math.atan2(uv, ux),
    midU = (a[0] + b[0]) * 0.5,
    midV = (a[1] + b[1]) * 0.5,
    baseY = Math.max(groundAt(a[0], a[1]), groundAt(b[0], b[1])),
    deckY = baseY + (hb.height ?? CANAL_NETWORK.highBridgeHeight),
    bw = hb.width ?? CANAL_NETWORK.highBridgeWidth,
    parapetH = hb.parapet ?? CANAL_NETWORK.highBridgeParapet,
    archRise = hb.archRise ?? Math.min(2.6, span * 0.16),
    clear = hb.towers === false ? span : Math.max(0.1, span - (hb.towers?.width ?? CANAL_NETWORK.highBridgeTowerWidth)),
    segs = Math.max(7, Math.round(clear / 1.8)),
    segLen = clear / segs;

  if (hb.towers !== false) {
    const tw = hb.towers?.width ?? CANAL_NETWORK.highBridgeTowerWidth,
      radius = Math.min(bw * 0.39, tw * 0.31),
      pier = tw / 2 - radius,
      spring = deckY + 2.6,
      crown = spring + radius + 0.65;
    // A road runs right through each tower. Keep the piers solid and give carts
    // the same clear width through the arch as the deck under it.
    towerArch ??= createCourtyardParts({ U: plainUnitShapes(), palette: {} }).archOpening;
    for (const [u, v] of [a, b]) {
      const ey = groundAt(u, v),
        top = Math.max(crown, ey + (hb.towers?.height ?? (hb.height ?? CANAL_NETWORK.highBridgeHeight) + 5.5)),
        put = (gb, geo, col, x, y, out, w, h, d, roll = 0) =>
          gb.add(geo, col, TRS(u + x * nx + out * ux, y, -v - x * nv - out * uv, w, h, d, ang + Math.PI / 2, 0, roll));
      stone.box(u, ey - 1.5, -v, tw + 0.5, 2.7, tw + 0.5, dim(stoneCol, 0.86), ang);
      stone.box(u, ey + 1.2, -v, tw, deckY - ey - 1.2, tw, dim(stoneCol, 0.94), ang);
      for (const side of [-1, 1]) {
        const across = side * (radius + pier / 2),
          x = u + nx * across,
          z = v + nv * across;
        stone.box(x, deckY - 0.02, -z, tw, spring - deckY + 0.04, pier, stoneCol, ang);
        stone.box(x, spring - 0.18, -z, tw + 0.2, 0.21, pier + 0.15, copingCol, ang);
        solid(x, z, tw / 2, pier / 2, ang);
        // Narrow stair lights on each face, with a projecting sill.
        for (let y = ey + 3; y < deckY - 2.6; y += 3.4) {
          for (const [du, dv, turn] of [
            [ux, uv, ang],
            [nx, nv, ang + Math.PI / 2],
          ]) {
            const edge = (side * tw) / 2;
            stone.box(u + du * edge, y, -v - dv * edge, 0.12, 1.45, 0.56, dim(stoneCol, 0.19), turn);
            stone.box(u + du * edge, y - 0.16, -v - dv * edge, 0.42, 0.18, 0.96, copingCol, turn);
          }
        }
      }
      towerArch(stone, stone, put, stoneCol, copingCol, 0, spring, radius, 0, tw, 0, tw / 2, top);
      for (const band of [ey + 1.15, deckY - 1.4, top - 0.55]) stone.box(u, band, -v, tw + 0.38, 0.24, tw + 0.38, copingCol, ang);
      stone.box(u, top - 0.15, -v, tw + 0.68, 0.32, tw + 0.68, dim(copingCol, 0.94), ang);
      stone.box(u, top + 0.17, -v, tw - 0.24, 0.65, tw - 0.24, stoneCol, ang);
      stone.box(u, top + 0.82, -v, tw + 0.12, 0.18, tw + 0.12, copingCol, ang);
      recordDeck(u, v, tw / 2, radius, ang, deckY);
    }
  }

  for (let i = 0; i < segs; i++) {
    const f0 = (i + 0.5) / segs - 0.5,
      t = f0 * 2,
      su = midU + ux * (f0 * clear),
      sv = midV + uv * (f0 * clear),
      soffitY = deckY - 0.45 - archRise * (t * t),
      spandrelH = Math.max(0.45, deckY - soffitY);
    stone.box(su, soffitY, -sv, segLen + 0.08, spandrelH, bw, dim(stoneCol, 0.95 + 0.05 * (i % 2)), ang);
    for (const side of [-1, 1]) {
      const pu = su + nx * (bw * 0.5 - 0.16) * side,
        pv = sv + nv * (bw * 0.5 - 0.16) * side;
      stone.box(pu, deckY, -pv, segLen + 0.04, 0.32, 0.3, dim(stoneCol, 0.96), ang);
      stone.box(pu, deckY + 0.32, -pv, 0.22, parapetH - 0.44, 0.22, dim(copingCol, 0.94), ang);
      stone.box(pu, deckY + parapetH - 0.14, -pv, segLen + 0.06, 0.14, 0.36, copingCol, ang);
    }
  }
  recordDeck(midU, midV, clear * 0.5, bw * 0.5 - 0.32, ang, deckY, 'stone');
  return { a, b, deckY, width: bw, span };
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
    w = canal.width ?? CANAL_NETWORK.width,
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
      baseAcross = w * 0.5 + wallW;

    for (let t = 0; t < tiers; t++) {
      const stepBack = t * 0.75,
        floorY = streetY + t * tierH,
        across = baseAcross + stepBack + depth * 0.5,
        gu = sample.u + sample.nu * across * side,
        gv = sample.v + sample.nv * across * side,
        frontAcross = baseAcross + stepBack + 0.18,
        fu = sample.u + sample.nu * frontAcross * side,
        fv = sample.v + sample.nv * frontAcross * side,
        backAcross = baseAcross + stepBack + depth - 0.25,
        bu = sample.u + sample.nu * backAcross * side,
        bv = sample.v + sample.nv * backAcross * side;

      if (t === 0) {
        stone.box(gu, floorY - 0.35, -gv, bayLen + 0.08, 0.35, depth, dim(stoneCol, 0.94), sample.ang);
      } else {
        wood.box(gu, floorY - 0.22, -gv, bayLen + 0.08, 0.22, depth + 0.3, dim(woodCol, 0.95), sample.ang);
        for (const end of [-0.4, 0.4]) {
          wood.box(
            fu + sample.du * (bayLen * end),
            floorY - 0.65,
            -fv - sample.dv * (bayLen * end),
            0.24,
            0.45,
            0.6,
            dim(woodCol, 0.84),
            sample.ang,
          );
        }
      }
      stone.box(bu, floorY, -bv, bayLen + 0.08, tierH, 0.48, dim(stoneCol, 0.9 + 0.04 * (t % 2)), sample.ang);

      const postU = fu - sample.du * (bayLen * 0.48),
        postV = fv - sample.dv * (bayLen * 0.48);
      if (t === 0) stone.box(postU, floorY, -postV, 0.48, tierH, 0.48, copingCol, sample.ang);
      else wood.box(postU, floorY, -postV, 0.24, tierH, 0.24, woodCol, sample.ang);

      wood.box(fu, floorY + 0.96, -fv, bayLen + 0.06, 0.1, 0.16, dim(woodCol, 1.05), sample.ang);
      for (let b = 0; b < 4; b++) {
        const bf = (b + 0.5) / 4 - 0.5;
        wood.box(fu + sample.du * (bf * bayLen), floorY, -fv - sample.dv * (bf * bayLen), 0.09, 0.96, 0.09, woodCol, sample.ang);
      }
      if (t === tiers - 1) wood.box(gu, floorY + tierH - 0.05, -gv, bayLen + 0.2, 0.18, depth + 0.9, roofCol, sample.ang);
      recordDeck(gu, gv, bayLen * 0.5, depth * 0.45, sample.ang, floorY, t === 0 ? 'stone' : 'wood');
    }
  }
}
