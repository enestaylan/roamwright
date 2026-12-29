/**
 * Merged single-draw city impostor ring for aerial and horizon views beyond an authored urban core.
 * Emits flat-shaded masonry blocks, pitched or terraced roofs, occasional skyline towers, and an
 * optional perimeter curtain wall with bastion towers and avenue gates into transferable typed
 * arrays (`cityRingArrays`) or a Three.js `BufferGeometry` (`cityRingGeometry`).
 *
 * ```js
 * const ring = createCityRing({ seed: 7, innerRadius: 120, outerRadius: 280, blockSpacing: 40 });
 * ```
 *
 * @level place
 * @need a city that goes on to the horizon round the part I built
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { clamp, sstep, TAU } from '../../math/numbers/scalar.js';

function srgbToLinear(byte) {
  const c = clamp(byte, 0, 255) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function hexLinear(hex, scale = 1) {
  return [srgbToLinear(((hex >> 16) & 255) * scale), srgbToLinear(((hex >> 8) & 255) * scale), srgbToLinear((hex & 255) * scale)];
}

function createPacker(initialQuads = 2048) {
  let capV = initialQuads * 4,
    capI = initialQuads * 6,
    vertexCount = 0,
    indexCount = 0;
  let pos = new Float32Array(capV * 3),
    norm = new Float32Array(capV * 3),
    col = new Float32Array(capV * 3),
    idx = new Uint32Array(capI);

  function grow(needV, needI) {
    if (vertexCount + needV > capV) {
      while (vertexCount + needV > capV) capV *= 2;
      const np = new Float32Array(capV * 3),
        nn = new Float32Array(capV * 3),
        nc = new Float32Array(capV * 3);
      np.set(pos);
      nn.set(norm);
      nc.set(col);
      pos = np;
      norm = nn;
      col = nc;
    }
    if (indexCount + needI > capI) {
      while (indexCount + needI > capI) capI *= 2;
      const ni = new Uint32Array(capI);
      ni.set(idx);
      idx = ni;
    }
  }

  function pushVert(x, y, z, nx, ny, nz, colour) {
    const o = vertexCount * 3;
    pos[o] = x;
    pos[o + 1] = y;
    pos[o + 2] = z;
    norm[o] = nx;
    norm[o + 1] = ny;
    norm[o + 2] = nz;
    col[o] = colour[0];
    col[o + 1] = colour[1];
    col[o + 2] = colour[2];
    return vertexCount++;
  }

  function faceNormal(ax, ay, az, bx, by, bz, cx, cy, cz) {
    const ux = bx - ax,
      uy = by - ay,
      uz = bz - az,
      vx = cx - ax,
      vy = cy - ay,
      vz = cz - az;
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const inv = 1 / (Math.hypot(nx, ny, nz) || 1);
    return [nx * inv, ny * inv, nz * inv];
  }

  function tri(ax, ay, az, bx, by, bz, cx, cy, cz, c0, c1 = c0, c2 = c0) {
    grow(3, 3);
    const [nx, ny, nz] = faceNormal(ax, ay, az, bx, by, bz, cx, cy, cz);
    idx[indexCount++] = pushVert(ax, ay, az, nx, ny, nz, c0);
    idx[indexCount++] = pushVert(bx, by, bz, nx, ny, nz, c1);
    idx[indexCount++] = pushVert(cx, cy, cz, nx, ny, nz, c2);
  }

  function quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, ca, cb = ca, cc = ca, cd = ca) {
    grow(4, 6);
    const [nx, ny, nz] = faceNormal(ax, ay, az, bx, by, bz, cx, cy, cz);
    const i0 = pushVert(ax, ay, az, nx, ny, nz, ca);
    const i1 = pushVert(bx, by, bz, nx, ny, nz, cb);
    const i2 = pushVert(cx, cy, cz, nx, ny, nz, cc);
    const i3 = pushVert(dx, dy, dz, nx, ny, nz, cd);
    idx[indexCount++] = i0;
    idx[indexCount++] = i1;
    idx[indexCount++] = i2;
    idx[indexCount++] = i0;
    idx[indexCount++] = i2;
    idx[indexCount++] = i3;
  }

  function finish() {
    const index = vertexCount <= 65535 ? new Uint16Array(idx.subarray(0, indexCount)) : idx.slice(0, indexCount);
    return {
      position: pos.slice(0, vertexCount * 3),
      normal: norm.slice(0, vertexCount * 3),
      color: col.slice(0, vertexCount * 3),
      index,
      vertices: vertexCount,
      triangles: indexCount / 3,
    };
  }

  return { tri, quad, finish };
}

// Emit one building mass (4 vertical walls with subtle street-level AO + pitched/hipped/flat roof).
// Orient long axis along local X by rotating 90 degrees when d > w so roof geometry needs one branch.
function emitBuilding(pack, x, y0, z, w, d, height, rot, wallHex, roofHex, roofStyle, roofRise, shade) {
  const swap = d > w;
  const wide = swap ? d : w,
    deep = swap ? w : d,
    angle = swap ? rot + Math.PI * 0.5 : rot;
  const halfWide = wide * 0.5,
    halfDeep = deep * 0.5,
    c = Math.cos(angle),
    s = Math.sin(angle);
  const wx = (lx, lz) => x + lx * c - lz * s;
  const wz = (lx, lz) => z + lx * s + lz * c;
  const yTop = y0 + height;
  const wallLow = hexLinear(wallHex, shade * 0.78),
    wallHigh = hexLinear(wallHex, shade),
    roofCol = hexLinear(roofHex, shade * 1.03),
    roofPeak = hexLinear(roofHex, shade * 1.12);

  const x0 = wx(-halfWide, halfDeep),
    z0 = wz(-halfWide, halfDeep),
    x1 = wx(halfWide, halfDeep),
    z1 = wz(halfWide, halfDeep),
    x2 = wx(halfWide, -halfDeep),
    z2 = wz(halfWide, -halfDeep),
    x3 = wx(-halfWide, -halfDeep),
    z3 = wz(-halfWide, -halfDeep);
  pack.quad(x0, y0, z0, x1, y0, z1, x1, yTop, z1, x0, yTop, z0, wallLow, wallLow, wallHigh, wallHigh);
  pack.quad(x1, y0, z1, x2, y0, z2, x2, yTop, z2, x1, yTop, z1, wallLow, wallLow, wallHigh, wallHigh);
  pack.quad(x2, y0, z2, x3, y0, z3, x3, yTop, z3, x2, yTop, z2, wallLow, wallLow, wallHigh, wallHigh);
  pack.quad(x3, y0, z3, x0, y0, z0, x0, yTop, z0, x3, yTop, z3, wallLow, wallLow, wallHigh, wallHigh);

  if (roofStyle === 'flat' || roofRise <= 0.1) {
    pack.quad(x0, yTop, z0, x1, yTop, z1, x2, yTop, z2, x3, yTop, z3, roofCol);
    return;
  }

  const eaveHalfWide = halfWide + 0.45,
    eaveHalfDeep = halfDeep + 0.45,
    yPeak = yTop + roofRise;
  const rx0 = wx(-eaveHalfWide, eaveHalfDeep),
    rz0 = wz(-eaveHalfWide, eaveHalfDeep),
    rx1 = wx(eaveHalfWide, eaveHalfDeep),
    rz1 = wz(eaveHalfWide, eaveHalfDeep),
    rx2 = wx(eaveHalfWide, -eaveHalfDeep),
    rz2 = wz(eaveHalfWide, -eaveHalfDeep),
    rx3 = wx(-eaveHalfWide, -eaveHalfDeep),
    rz3 = wz(-eaveHalfWide, -eaveHalfDeep);
  const ridgeHalf = roofStyle === 'gable' ? eaveHalfWide : Math.max(0.2, (wide - deep) * 0.38);
  const px0 = wx(-ridgeHalf, 0),
    pz0 = wz(-ridgeHalf, 0),
    px1 = wx(ridgeHalf, 0),
    pz1 = wz(ridgeHalf, 0);
  const endCol = roofStyle === 'gable' ? wallHigh : roofCol;
  const endPeak = roofStyle === 'gable' ? wallHigh : roofPeak;
  pack.quad(rx0, yTop, rz0, rx1, yTop, rz1, px1, yPeak, pz1, px0, yPeak, pz0, roofCol, roofCol, roofPeak, roofPeak);
  pack.quad(rx2, yTop, rz2, rx3, yTop, rz3, px0, yPeak, pz0, px1, yPeak, pz1, roofCol, roofCol, roofPeak, roofPeak);
  pack.tri(rx1, yTop, rz1, rx2, yTop, rz2, px1, yPeak, pz1, endCol, endCol, endPeak);
  pack.tri(rx3, yTop, rz3, rx0, yTop, rz0, px0, yPeak, pz0, endCol, endCol, endPeak);
}

// Emit an octagonal bastion or skyline tower with a conical cap.
function emitTower(pack, x, y0, z, radius, height, wallHex, roofHex, capHeight, shade = 1) {
  const sides = 8;
  const wallLow = hexLinear(wallHex, shade * 0.78);
  const wallHigh = hexLinear(wallHex, shade);
  const roofCol = hexLinear(roofHex, shade);
  const roofPeak = hexLinear(roofHex, shade * 1.12);
  const yTop = y0 + height;
  const rCap = radius * 1.16;
  for (let i = 0; i < sides; i++) {
    const fromAngle = (i / sides) * TAU,
      toAngle = ((i + 1) / sides) * TAU;
    const x0 = x + Math.cos(fromAngle) * radius,
      z0 = z - Math.sin(fromAngle) * radius;
    const x1 = x + Math.cos(toAngle) * radius,
      z1 = z - Math.sin(toAngle) * radius;
    pack.quad(x0, y0, z0, x1, y0, z1, x1, yTop, z1, x0, yTop, z0, wallLow, wallLow, wallHigh, wallHigh);
    if (capHeight > 0.1) {
      const cx0 = x + Math.cos(fromAngle) * rCap,
        cz0 = z - Math.sin(fromAngle) * rCap;
      const cx1 = x + Math.cos(toAngle) * rCap,
        cz1 = z - Math.sin(toAngle) * rCap;
      pack.tri(cx0, yTop, cz0, cx1, yTop, cz1, x, yTop + capHeight, z, roofCol, roofCol, roofPeak);
    } else {
      pack.tri(x0, yTop, z0, x1, yTop, z1, x, yTop, z, roofCol);
    }
  }
}

// Emit a curtain wall segment between (ax, az) and (bx, bz) seated into ground.
function emitWallSegment(pack, ax, ay, az, bx, by, bz, height, thickness, wallHex, capHex) {
  const dx = bx - ax,
    dz = bz - az,
    len = Math.hypot(dx, dz);
  if (len < 1) return;
  const nx = (-dz / len) * (thickness * 0.5),
    nz = (dx / len) * (thickness * 0.5);
  const yBase = Math.min(ay, by) - 3;
  const topA = ay + height,
    topB = by + height;
  const low = hexLinear(wallHex, 0.8),
    high = hexLinear(wallHex, 1),
    cap = hexLinear(capHex, 1.04);

  const aLx = ax + nx,
    aLz = az + nz,
    aRx = ax - nx,
    aRz = az - nz;
  const bLx = bx + nx,
    bLz = bz + nz,
    bRx = bx - nx,
    bRz = bz - nz;

  pack.quad(aLx, yBase, aLz, bLx, yBase, bLz, bLx, topB, bLz, aLx, topA, aLz, low, low, high, high);
  pack.quad(bRx, yBase, bRz, aRx, yBase, aRz, aRx, topA, aRz, bRx, topB, bRz, low, low, high, high);
  pack.quad(aLx, topA, aLz, bLx, topB, bLz, bRx, topB, bRz, aRx, topA, aRz, cap);
  // End caps so gates show solid masonry faces.
  pack.quad(aRx, yBase, aRz, aLx, yBase, aLz, aLx, topA, aLz, aRx, topA, aRz, low, low, high, high);
  pack.quad(bLx, yBase, bLz, bRx, yBase, bRz, bRx, topB, bRz, bLx, topB, bLz, low, low, high, high);
}

function hitsAvenue(dx, dz, avenues) {
  for (let i = 0; i < avenues.length; i++) {
    const a = avenues[i];
    const u = dx * a.cos - dz * a.sin;
    const v = dx * a.sin + dz * a.cos;
    if (a.minAlong !== undefined && v < a.minAlong) continue;
    if (a.maxAlong !== undefined && v > a.maxAlong) continue;
    if (Math.abs(u - a.offset) < a.halfWidth) return true;
  }
  return false;
}

// The curtain wall round the city, with its towers, and gates where the great avenues leave it.
function cityWall({
  wall,
  wallPalette,
  roofPalette,
  wallRadius,
  seed,
  mask,
  heightAt,
  centerX,
  centerZ,
  minGround,
  preparedAvenues,
  pack,
}) {
  const segs = Math.max(16, wall.segments ?? 48);
  const wHeight = wall.height ?? 13;
  const wThick = wall.thickness ?? 4.5;
  const wColor = wall.color ?? wallPalette[0];
  const capColor = wall.capColor ?? wallPalette[wallPalette.length - 1];
  const tColor = wall.towerColor ?? wallPalette[0];
  const tRoof = wall.roofColor ?? roofPalette[0];
  const gateHalf = (wall.gateWidth ?? 24) * 0.5;
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * TAU;
    const rad = wallRadius * (0.96 + 0.04 * Math.cos(a * 4 + seed));
    const dx = Math.cos(a) * rad,
      dz = Math.sin(a) * rad;
    const m = mask ? mask(dx, dz) : 1;
    const y = heightAt(centerX + dx, centerZ + dz);
    const ok = m >= 0.45 && Number.isFinite(y) && y >= minGround;
    pts.push({ dx, dz, x: centerX + dx, z: centerZ + dz, y, ok });
  }
  const wallAvenues = preparedAvenues.map(a => ({ ...a, halfWidth: Math.max(a.halfWidth, gateHalf) }));
  for (let i = 0; i < segs; i++) {
    const from = pts[i],
      to = pts[(i + 1) % segs];
    if (!from.ok || !to.ok) continue;
    const mx = (from.dx + to.dx) * 0.5,
      mz = (from.dz + to.dz) * 0.5;
    if (hitsAvenue(mx, mz, wallAvenues)) {
      // Flank avenue openings with paired gatehouse towers.
      emitTower(pack, from.x, from.y - 3, from.z, 6.2, wHeight + 8, tColor, tRoof, 4.5);
      emitTower(pack, to.x, to.y - 3, to.z, 6.2, wHeight + 8, tColor, tRoof, 4.5);
      continue;
    }
    emitWallSegment(pack, from.x, from.y, from.z, to.x, to.y, to.z, wHeight, wThick, wColor, capColor);
    if (i % 2 === 0) {
      emitTower(pack, from.x, from.y - 3, from.z, 5.2, wHeight + 5.5, tColor, tRoof, 3.8);
    }
  }
}

/**
 * Build merged typed arrays for a surrounding far city ring (streets, varied urban blocks, roofs,
 * optional skyline towers and optional perimeter curtain wall with gates).
 * @param {object} [options]
 * @param {number} [options.centerX=0] World X centre.
 * @param {number} [options.centerZ=0] World Z centre.
 * @param {number} [options.seed=1] Deterministic PRNG seed.
 * @param {(x:number, z:number)=>number} [options.heightAt] Ground height sampler in metres.
 * @param {number} [options.innerRadius=260] Inner clear radius when `exclude` is omitted.
 * @param {number} [options.outerRadius=960] Maximum extent of the far city blocks in metres.
 * @param {(dx:number, dz:number)=>boolean} [options.exclude] Local-offset predicate returning true inside the near authored block.
 * @param {(dx:number, dz:number)=>number} [options.mask] Local-offset density/shape mask in 0..1 (e.g. zero over a bay).
 * @param {number} [options.waterLevel=-Infinity] Skip blocks and walls below `waterLevel + waterMargin`.
 * @param {number} [options.waterMargin=1.5] Clearance above `waterLevel` in metres.
 * @param {number} [options.blockSpacing=34] Nominal centre-to-centre block grid spacing in metres.
 * @param {number} [options.streetWidth=7] Street gap between adjacent blocks in metres.
 * @param {Array<{bearing?:number,offset?:number,width?:number,minAlong?:number,maxAlong?:number}>} [options.avenues] Clear main arteries.
 * @param {number[]} [options.wallPalette] Packed sRGB masonry wall tones.
 * @param {number[]} [options.roofPalette] Packed sRGB roof tones.
 * @param {'hip'|'gable'|'flat'|'mixed'} [options.roofStyle='hip'] Roof profile style.
 * @param {[number,number]} [options.heightRange=[7,15]] Min and max building eave height in metres.
 * @param {number} [options.edgeTaper=0.55] Height multiplier near the outer city edge.
 * @param {number} [options.density=0.84] Share of eligible lots built.
 * @param {number} [options.towerChance=0.018] Chance of an occasional taller skyline tower.
 * @param {object} [options.wall] Optional perimeter curtain wall (`radius`, `height`, `thickness`, `color`, `capColor`, `towerColor`, `roofColor`, `segments`, `gateWidth`).
 * @returns {{position:Float32Array,normal:Float32Array,color:Float32Array,index:Uint16Array|Uint32Array,vertices:number,triangles:number}}
 */
export function cityRingArrays({
  centerX = 0,
  centerZ = 0,
  seed = 1,
  heightAt = () => 0,
  innerRadius = 260,
  outerRadius = 960,
  exclude,
  mask,
  waterLevel = -Infinity,
  waterMargin = 1.5,
  blockSpacing = 34,
  streetWidth = 7,
  avenues = [],
  wallPalette = [0xc9bea4, 0xb8ab90, 0xd1c7b0, 0xa89a80],
  roofPalette = [0x7a3b2c, 0x6a3428, 0x5c4034, 0x864a34],
  roofStyle = 'hip',
  heightRange = [7, 15],
  edgeTaper = 0.55,
  density = 0.84,
  towerChance = 0.018,
  wall,
} = {}) {
  const rng = mulberry32(seed);
  const pack = createPacker(2048);
  const preparedAvenues = avenues.map(a => ({
    sin: Math.sin(a.bearing ?? 0),
    cos: Math.cos(a.bearing ?? 0),
    offset: a.offset ?? 0,
    halfWidth: (a.width ?? 18) * 0.5,
    minAlong: a.minAlong,
    maxAlong: a.maxAlong,
  }));

  const wallRadius = wall?.radius ?? outerRadius;
  const maxExtent = Math.max(outerRadius, wallRadius) + blockSpacing;
  const halfCells = Math.ceil(outerRadius / blockSpacing);
  const [minH, maxH] = heightRange;
  const usable = Math.max(10, blockSpacing - streetWidth);
  const minGround = waterLevel + waterMargin;
  const insideExclude = exclude ?? ((dx, dz) => Math.hypot(dx, dz) < innerRadius);

  // Subtle sector rotation so outer quarters read organically instead of one uniform grid.
  const sectorAngles = [0, 0.09, -0.08, 0.14, -0.12, 0.05];

  for (let row = -halfCells; row <= halfCells; row++) {
    for (let col = -halfCells; col <= halfCells; col++) {
      const gx = col * blockSpacing + (rng() - 0.5) * (streetWidth * 0.6);
      const gz = row * blockSpacing + (rng() - 0.5) * (streetWidth * 0.6);
      const distance = Math.hypot(gx, gz);
      if (distance > outerRadius || distance > maxExtent) continue;
      if (wall && distance > wallRadius - 18) continue;
      if (insideExclude(gx, gz)) continue;
      if (hitsAvenue(gx, gz, preparedAvenues)) continue;
      const cover = mask ? clamp(mask(gx, gz), 0, 1) : 1;
      if (cover < 0.35) continue;
      if (rng() > density * (0.55 + 0.45 * cover)) continue;

      const wx = centerX + gx,
        wz = centerZ + gz;
      const groundY = heightAt(wx, wz);
      if (!Number.isFinite(groundY) || groundY < minGround) continue;

      const sector = Math.floor(((Math.atan2(gz, gx) + Math.PI) / TAU) * sectorAngles.length) % sectorAngles.length;
      const baseRot = sectorAngles[sector] + (rng() - 0.5) * 0.08;
      const radialT = sstep(innerRadius, outerRadius, distance);
      const scaleH = (1 - radialT * (1 - edgeTaper)) * (0.78 + 0.22 * cover);

      // Two coupled masses per city block give a dense street rhythm without excessive triangles.
      const subCount = rng() < 0.68 ? 2 : 1;
      for (let q = 0; q < subCount; q++) {
        const off = subCount === 2 ? (q - 0.5) * (usable * 0.48) : 0;
        const alongX = (col + row) % 2 === 0;
        const lx = gx + (alongX ? off * Math.cos(baseRot) : -off * Math.sin(baseRot));
        const lz = gz + (alongX ? off * Math.sin(baseRot) : off * Math.cos(baseRot));
        if (insideExclude(lx, lz) || hitsAvenue(lx, lz, preparedAvenues)) continue;
        const bx = centerX + lx,
          bz = centerZ + lz;
        const by = heightAt(bx, bz);
        if (by < minGround) continue;
        const bw = (alongX ? usable * 0.46 : usable * 0.82) * (0.78 + rng() * 0.28);
        const bd = (alongX ? usable * 0.82 : usable * 0.46) * (0.78 + rng() * 0.28);
        const bh = (minH + rng() * (maxH - minH)) * scaleH;
        const wHex = wallPalette[(rng() * wallPalette.length) | 0];
        const rHex = roofPalette[(rng() * roofPalette.length) | 0];
        const style = roofStyle === 'mixed' ? (rng() < 0.65 ? 'hip' : rng() < 0.85 ? 'gable' : 'flat') : roofStyle;
        const rise = style === 'flat' ? 0 : 1.8 + rng() * 2.1;
        const shade = 0.88 + rng() * 0.2;
        emitBuilding(pack, bx, by - 2.6, bz, bw, bd, bh + 2.6, baseRot, wHex, rHex, style, rise, shade);
      }

      if (rng() < towerChance * cover) {
        const th = (maxH * 1.35 + rng() * 11) * scaleH;
        const wHex = wallPalette[(rng() * wallPalette.length) | 0];
        const rHex = roofPalette[(rng() * roofPalette.length) | 0];
        emitTower(pack, wx, groundY - 2.5, wz, 4.2 + rng() * 2.2, th + 2.5, wHex, rHex, roofStyle === 'flat' ? 0 : 4.2 + rng() * 2.5);
      }
    }
  }

  // Optional outer perimeter curtain wall with bastion towers and gate breaks at main avenues.
  if (wall) {
    cityWall({ wall, wallPalette, roofPalette, wallRadius, seed, mask, heightAt, centerX, centerZ, minGround, preparedAvenues, pack });
  }

  return pack.finish();
}

/**
 * Build a Three.js `BufferGeometry` for a surrounding far city impostor ring.
 * @param {object} [options] Same options as {@link cityRingArrays}.
 * @returns {THREE.BufferGeometry}
 */
export function cityRingGeometry(options) {
  const { position, normal, color, index } = cityRingArrays(options);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Create a static, single-draw `THREE.Mesh` for a surrounding far city impostor ring.
 * @param {object} [options] Same options as {@link cityRingArrays}.
 * @param {THREE.Material} [material] Optional shared vertex-coloured material.
 * @returns {THREE.Mesh|null} Static city ring mesh, or null when no geometry was emitted.
 */
export function createCityRing(options, material) {
  const geometry = cityRingGeometry(options);
  if (geometry.attributes.position.count === 0) {
    geometry.dispose();
    return null;
  }
  const mat = material ?? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  return mesh;
}
