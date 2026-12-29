/**
 * Tells whether trees or rocks drawn as instances stand between the camera and what it films.
 *
 * ```js
 * const sight = createInstanceSight();
 * ```
 *
 * @level part
 * @need a camera that does not film into a tree
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

const NEARBY = 24, // metres about an eye within which plants are gathered,
  AGAIN = 12; // and how far it goes before they are gathered anew
const CROWN_SLICES = 8; // vertical bands for real-tree radial crown profiles

function computeHeightSlices(geometry, cx, cz, y0, y1) {
  const pos = geometry.attributes.position?.array;
  if (!pos || !(y1 > y0)) return null;
  const span = y1 - y0,
    radii = new Float32Array(CROWN_SLICES).fill(-1);
  for (let i = 0; i < pos.length; i += 3) {
    const distance = Math.hypot(pos[i] - cx, pos[i + 2] - cz),
      t = (pos[i + 1] - y0) / span,
      s = Math.max(0, Math.min(CROWN_SLICES - 1, Math.floor(t * CROWN_SLICES)));
    if (distance > radii[s]) radii[s] = distance;
  }
  // Interpolate empty interior bands (e.g. long straight trunk or sparse cone segments) between populated neighbours.
  for (let slice = 0; slice < CROWN_SLICES; slice++) {
    if (radii[slice] >= 0) continue;
    let below = slice - 1,
      above = slice + 1;
    while (below >= 0 && radii[below] < 0) below--;
    while (above < CROWN_SLICES && radii[above] < 0) above++;
    if (below >= 0 && above < CROWN_SLICES)
      radii[slice] = radii[below] + ((radii[above] - radii[below]) * (slice - below)) / (above - below);
    else if (below >= 0) radii[slice] = radii[below];
    else if (above < CROWN_SLICES) radii[slice] = radii[above];
    else radii[slice] = 0;
  }
  return radii;
}

function sliceRadiusAt(body, lowY, highY) {
  const { slices, y0, y1 } = body,
    span = y1 - y0;
  if (highY < y0 || lowY > y1 || !(span > 0)) return 0;
  const firstSlice = Math.max(0, Math.min(CROWN_SLICES - 1, Math.floor(((lowY - y0) / span) * CROWN_SLICES))),
    s1 = Math.max(0, Math.min(CROWN_SLICES - 1, Math.floor(((highY - y0) / span) * CROWN_SLICES)));
  let r = 0;
  for (let s = firstSlice; s <= s1; s++) if (slices[s] > r) r = slices[s];
  return r;
}

function sphereFromMatrices(geometry, matrices, count) {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const center = geometry.boundingSphere?.center,
    gx = center ? center.x : 0,
    gy = center ? center.y : 0,
    gz = center ? center.z : 0,
    geoR = geometry.boundingSphere?.radius ?? 10;
  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity,
    maxScale = 1;
  for (let i = 0; i < count * 16; i += 16) {
    const x = matrices[i + 12] + matrices[i] * gx + matrices[i + 4] * gy + matrices[i + 8] * gz,
      y = matrices[i + 13] + matrices[i + 1] * gx + matrices[i + 5] * gy + matrices[i + 9] * gz,
      z = matrices[i + 14] + matrices[i + 2] * gx + matrices[i + 6] * gy + matrices[i + 10] * gz,
      sx = Math.hypot(matrices[i], matrices[i + 1], matrices[i + 2]),
      sy = Math.hypot(matrices[i + 4], matrices[i + 5], matrices[i + 6]),
      sz = Math.hypot(matrices[i + 8], matrices[i + 9], matrices[i + 10]),
      widest = Math.max(sx, sy, sz);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
    if (widest > maxScale) maxScale = widest;
  }
  const cx = (minX + maxX) * 0.5,
    cy = (minY + maxY) * 0.5,
    cz = (minZ + maxZ) * 0.5,
    radius = Math.hypot(maxX - cx, maxY - cy, maxZ - cz) + geoR * maxScale;
  return { center: { x: cx, y: cy, z: cz }, radius };
}

/**
 * An index of upright instanced obstacles. Instance transforms, camera and subject use the same coordinate frame; register meshes
 * before releasing CPU geometry.
 *
 * @param {object} [options]
 * @param {number} [options.widthFraction=0.7] The share of a crown's breadth that counts as solid.
 * @param {number} [options.nearSubject=0.6] Metres about the subject within which nothing counts.
 * @returns {object} `add` a mesh, `obstructed` for a line of sight, `around` for a camera's own place, `crowns` for the eye behind a visitor who flies
 *   (`createVisitorBird`'s `spaces.crowns`), told a function that gives the space's id, and `clear` for a place that is left.
 */
export function createInstanceSight({ widthFraction = 0.7, nearSubject = 0.6 } = {}) {
  const bySpace = new Map(), // space id -> [entry]
    byGroup = new WeakMap(), // Object3D group -> [entry]
    spaceGroups = new Map(), // space id -> Object3D group
    bodies = new WeakMap(); // a model's position attribute -> its body

  // The body of a model, read off its bounds: `from`, the share of its height where its crown begins (0 for a bush or a rock);
  // `trunk`, the trunk's radius in the model's units. Real foliage models carrying `aLeaf` also record a height-banded radial
  // crown profile so drooping conifer boughs down to eye height and high palm crowns above eye height are both represented accurately.
  function bodyOf(geometry, from, trunk) {
    const key = geometry.attributes.position,
      known = bodies.get(key);
    if (known && known.frac === from && known.trunk === trunk) return known;
    let x0, x1, y0, y1, z0, z1;
    if (key.array) {
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      ({
        min: { x: x0, y: y0, z: z0 },
        max: { x: x1, y: y1, z: z1 },
      } = geometry.boundingBox);
    } else {
      const { center: localCenter, radius: localRadius } = geometry.boundingSphere;
      [x0, x1, y0, y1, z0, z1] = [
        localCenter.x - localRadius * 0.7,
        localCenter.x + localRadius * 0.7,
        0,
        localCenter.y + localRadius * 0.7,
        localCenter.z - localRadius * 0.7,
        localCenter.z + localRadius * 0.7,
      ];
    }
    const cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2,
      top = Math.max(y1, 0),
      slices = key.array && geometry.attributes.aLeaf?.array ? computeHeightSlices(geometry, cx, cz, y0, y1) : null,
      body = {
        frac: from,
        x: cx,
        z: cz,
        r: (widthFraction * Math.max(x1 - x0, z1 - z0)) / 2,
        from: Math.max(y0, 0) + from * (top - Math.max(y0, 0)),
        top,
        trunk,
        y0,
        y1,
        slices,
      };
    bodies.set(key, body);
    return body;
  }

  function bucketOf(target) {
    if (target && typeof target === 'object') {
      let list = byGroup.get(target);
      if (!list) {
        list = [];
        byGroup.set(target, list);
      }
      return list;
    }
    return bySpace.get(target) ?? bySpace.set(target, []).get(target);
  }

  // Files an instanced mesh or immutable placement descriptor `{ geometry, matrices, count, boundingSphere? }` as plants
  // that can stand in a line of sight or around a visitor's eye in `target` (a space id or an Object3D group).
  function addSightPlants(target, source, from = 0, trunk = 0) {
    if (!source) return;
    const list = bucketOf(target);
    if (source.matrices) {
      const { geometry, matrices, count = Math.floor(matrices.length / 16) } = source;
      if (!count || !geometry?.attributes?.position) return;
      const sphere = source.boundingSphere ?? sphereFromMatrices(geometry, matrices, count);
      list.push({ mesh: null, matrices, count, sphere, body: bodyOf(geometry, from, trunk) });
      return;
    }
    if (!source.boundingSphere) source.computeBoundingSphere();
    list.push({ mesh: source, matrices: null, count: 0, sphere: null, body: bodyOf(source.geometry, from, trunk) });
  }

  function bindGroup(spaceId, group) {
    if (group) spaceGroups.set(spaceId, group);
  }

  function listsFor(spaceId) {
    const a = bySpace.get(spaceId),
      g = spaceGroups.get(spaceId),
      b = g ? byGroup.get(g) : null;
    return a && b ? [a, b] : a ? [a] : b ? [b] : null;
  }

  // True if a plant of space `spaceId` stands in the middle of the picture a lens at p takes of its subject at `at` (points with
  // x, y, z): across the line of sight, or within `spread` of it (a tangent: the share of the picture round its middle that must
  // be clear, as the angle it takes from the lens), or round the lens itself. A bush beside the line a few metres from the lens
  // fills the foreground as surely as one on it.
  function plantInTheWay(spaceId, plant, at, spread) {
    const lists = listsFor(spaceId);
    if (!lists) return false;
    const dx = at.x - plant.x,
      dy = at.y - plant.y,
      dz = at.z - plant.z,
      flat2 = dx * dx + dz * dz,
      flat = Math.sqrt(flat2),
      reach = Math.sqrt(flat2 + dy * dy),
      mx = (plant.x + at.x) / 2,
      my = (plant.y + at.y) / 2,
      mz = (plant.z + at.z) / 2;
    for (let li = 0; li < lists.length; li++) {
      const list = lists[li];
      for (let k = 0; k < list.length; k++) {
        const entry = list[k],
          { mesh, body } = entry,
          bounds = mesh ? mesh.boundingSphere : entry.sphere,
          count = mesh ? mesh.count : entry.count;
        if (!count || !bounds) continue;
        if (Math.hypot(bounds.center.x - mx, bounds.center.y - my, bounds.center.z - mz) > bounds.radius + reach * (0.5 + spread)) continue;
        const matrices = mesh ? mesh.instanceMatrix.array : entry.matrices;
        for (let i = 0; i < count * 16; i += 16) {
          const wide = Math.hypot(matrices[i], matrices[i + 1], matrices[i + 2]),
            tall = Math.hypot(matrices[i + 4], matrices[i + 5], matrices[i + 6]),
            x = matrices[i + 12] + matrices[i] * body.x + matrices[i + 8] * body.z,
            z = matrices[i + 14] + matrices[i + 2] * body.x + matrices[i + 10] * body.z,
            u = flat2 > 1e-6 ? Math.min(1, Math.max(0, ((x - plant.x) * dx + (z - plant.z) * dz) / flat2)) : 0;
          if ((1 - u) * flat < nearSubject) continue;
          const room = u * flat * spread, // how far the middle of the picture reaches round the line of sight there, in metres
            aside = Math.hypot(plant.x + dx * u - x, plant.z + dz * u - z) - room,
            rise = plant.y + dy * u - matrices[i + 13]; // the line's height over the plant's foot where it passes nearest
          if (body.slices && tall > 1e-4) {
            const rad = sliceRadiusAt(body, (rise - room) / tall, (rise + room) / tall);
            if (rad > 0 && aside < rad * widthFraction * wide) return true;
          } else {
            const crown = body.from * tall;
            if (aside < body.r * wide && rise + room > crown && rise - room < body.top * tall) return true;
            if (aside < body.trunk * wide && rise - room < crown && rise + room > 0) return true;
          }
        }
      }
    }
    return false;
  }

  // True if a lens at `eye` (x, y, z) stands within `room` metres of a plant of space `spaceId`: inside or against its crown, or its
  // trunk. A still taken from there shows the inside of the crown, a few lumps of leaves filling the picture.
  function plantAround(spaceId, eye, room = 0) {
    const lists = listsFor(spaceId);
    if (!lists) return false;
    for (let li = 0; li < lists.length; li++) {
      const list = lists[li];
      for (let k = 0; k < list.length; k++) {
        const entry = list[k],
          { mesh, body } = entry,
          bounds = mesh ? mesh.boundingSphere : entry.sphere,
          count = mesh ? mesh.count : entry.count;
        if (!count || !bounds) continue;
        if (Math.hypot(bounds.center.x - eye.x, bounds.center.y - eye.y, bounds.center.z - eye.z) > bounds.radius + room) continue;
        const matrices = mesh ? mesh.instanceMatrix.array : entry.matrices;
        for (let i = 0; i < count * 16; i += 16) {
          const wide = Math.hypot(matrices[i], matrices[i + 1], matrices[i + 2]),
            tall = Math.hypot(matrices[i + 4], matrices[i + 5], matrices[i + 6]),
            aside = Math.hypot(
              matrices[i + 12] + matrices[i] * body.x + matrices[i + 8] * body.z - eye.x,
              matrices[i + 14] + matrices[i + 2] * body.x + matrices[i + 10] * body.z - eye.z,
            ),
            rise = eye.y - matrices[i + 13];
          if (body.slices && tall > 1e-4) {
            const rad = sliceRadiusAt(body, (rise - room) / tall, (rise + room) / tall);
            if (rad > 0 && aside < rad * wide + room) return true;
          } else {
            if (aside < body.r * wide + room && rise + room > body.from * tall && rise - room < body.top * tall) return true;
            if (aside < body.trunk * wide + room && rise - room < body.from * tall && rise + room > 0) return true;
          }
        }
      }
    }
    return false;
  }

  // The plants of a space as `createCrowns` tells of a world's, for the eye behind a visitor who flies: those about it are gathered every few metres of its way, and only they are asked.
  function crownsIn(spaceId) {
    const near = []; // [x, foot, z, breadth's scale, height's scale, body] of each
    let from = null,
      atX = NaN,
      atY = 0,
      atZ = 0;
    function gather(x, y, z) {
      near.length = 0;
      from = spaceId();
      atX = x;
      atY = y;
      atZ = z;
      for (const list of listsFor(from) ?? [])
        for (const { mesh, matrices: placed, count: many, sphere, body } of list) {
          const bounds = mesh ? mesh.boundingSphere : sphere,
            count = mesh ? mesh.count : many;
          if (!count || !bounds || Math.hypot(bounds.center.x - x, bounds.center.y - y, bounds.center.z - z) > bounds.radius + NEARBY)
            continue;
          const matrices = mesh ? mesh.instanceMatrix.array : placed;
          for (let i = 0; i < count * 16; i += 16) {
            const dx = matrices[i + 12] - x,
              dz = matrices[i + 14] - z;
            if (dx * dx + dz * dz > NEARBY * NEARBY) continue;
            const wide = Math.hypot(matrices[i], matrices[i + 1], matrices[i + 2]),
              tall = Math.hypot(matrices[i + 4], matrices[i + 5], matrices[i + 6]),
              foot = matrices[i + 13];
            if (y - foot - body.top * tall > NEARBY || foot - y > NEARBY) continue;
            near.push([
              x + dx + matrices[i] * body.x + matrices[i + 8] * body.z,
              foot,
              z + dz + matrices[i + 2] * body.x + matrices[i + 10] * body.z,
              wide,
              tall,
              body,
            ]);
          }
        }
    }
    return {
      distance(x, y, z, far = NEARBY) {
        if (!(Math.hypot(x - atX, y - atY, z - atZ) < AGAIN) || from !== spaceId()) gather(x, y, z);
        let nearest = Math.min(far, NEARBY - AGAIN);
        for (let i = 0; i < near.length; i++) {
          const [px, foot, pz, wide, tall, body] = near[i],
            low = body.from * tall,
            high = body.top * tall,
            rise = y - foot,
            level = clamp(rise, low, high) / tall,
            round = (body.slices ? sliceRadiusAt(body, level, level) : body.r) * wide,
            aside = Math.hypot(x - px, z - pz) - round;
          nearest = Math.min(nearest, Math.hypot(Math.max(0, aside), Math.max(0, low - rise, rise - high)));
        }
        return nearest;
      },
    };
  }

  return {
    add: addSightPlants,
    crowns: crownsIn,
    bindGroup,
    obstructed: plantInTheWay,
    around: plantAround,
    clear: spaceId => {
      bySpace.delete(spaceId);
      spaceGroups.delete(spaceId);
    },
  };
}
