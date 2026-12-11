// Shade trees of courtyards, gardens, estates and village greens. A trunk forks into boughs, the boughs into branches and twigs,
// and the crown is made of leaf sprays set on them: flat, ragged fans of leaves lying in layers and lit from both sides, with
// shadow and sky between them, so that from a roof or from the air a crown reads as foliage on branches.
import * as THREE from 'three';
import { TAU } from '../math/scalar.js';
import { mulberry32 } from '../math/random.js';
import { C, TRS } from '../geometry/primitives.js';

/**
 * The shade trees bound to a world's ground, group, leaf material and level of detail.
 * @param {object} o
 * @param {Function} o.ground - `ground(x, z)`: the ground's height in metres, for a tree planted without one.
 * @param {THREE.Object3D} o.group - Where the trees' meshes are added.
 * @param {Function} o.leafMaterial - Returns the material every tree is drawn with (vertex colours, an `aLeaf` attribute, both
 *   sides), made when the first trees are grown.
 * @param {Function} o.standColourDrift - The kit's stand drift (`createPlantTints`).
 * @param {Function} o.addCell - Takes each cell of trees, `{ mesh, lo, impostor, cx, cy, cz, r }`, for a level of detail.
 * @returns {{buildShadeTrees: Function}} `buildShadeTrees(planted)`: grows the trees planted, `[x, z, size, y?]` each (two forms,
 *   each turned, stretched and tinted its own way, in cells of 120 m), and hands their cells to `addCell`.
 */
export function createShadeTrees({ ground: terrainHeight, group: worldGroup, leafMaterial, standColourDrift, addCell }) {
  const FORM_SEEDS = [9371, 5113]; // two trees grown differently; each planting takes one, turned and stretched its own way
  const CELL = 120; // trees are drawn in squares of this size, so those off screen are skipped and far ones take their light version
  const BARK = C(0x4d3d2e),
    GREENS = [0x4a6b33, 0x3d5c2c, 0x587838, 0x35522a, 0x66823f].map(hex => C(hex));

  const newParts = () => ({ p: [], n: [], c: [], l: [] });
  const add3 = (a, d, k) => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
  const unit = v => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // Two unit vectors square to d and to each other, so that u × v = d
  function across(d) {
    const u = unit(Math.abs(d[1]) < 0.9 ? cross([0, 1, 0], d) : cross([1, 0, 0], d));
    return [u, cross(d, u)];
  }
  function vertex(G, p, n, col, shade, leaf) {
    G.p.push(p[0], p[1], p[2]);
    G.n.push(n[0], n[1], n[2]);
    G.c.push(col[0] * shade, col[1] * shade, col[2] * shade);
    G.l.push(leaf);
  }
  // A limb from a to b, tapering from radius ra to rb
  function limb(G, a, b, ra, rb, sides, R) {
    const [u, v] = across(unit(add3(b, a, -1)));
    const ring = k => {
      const t = (k / sides) * TAU;
      return [u[0] * Math.cos(t) + v[0] * Math.sin(t), u[1] * Math.cos(t) + v[1] * Math.sin(t), u[2] * Math.cos(t) + v[2] * Math.sin(t)];
    };
    for (let k = 0; k < sides; k++) {
      const n0 = ring(k),
        n1 = ring(k + 1),
        s0 = 0.78 + 0.4 * R(),
        s1 = 0.78 + 0.4 * R();
      const a0 = add3(a, n0, ra),
        a1 = add3(a, n1, ra),
        b0 = add3(b, n0, rb),
        b1 = add3(b, n1, rb);
      for (const [p, n, s] of [
        [a0, n0, s0],
        [a1, n1, s1],
        [b1, n1, s1],
        [a0, n0, s0],
        [b1, n1, s1],
        [b0, n0, s0],
      ])
        vertex(G, p, n, BARK, s, 0);
    }
  }
  // A spray of leaves at `at`: a ragged star of leaves lying across `facing`, each point its own length, droop and tone, the heart dark.
  // `shade` darkens the sprays deep in the crown.
  function spray(G, at, facing, r, points, shade, R) {
    const m = unit([facing[0] + (R() - 0.5) * 0.6, facing[1], facing[2] + (R() - 0.5) * 0.6]),
      [e1, e2] = across(m),
      green = GREENS[(R() * GREENS.length) | 0],
      turn = R() * TAU,
      rim = [];
    for (let k = 0; k < points; k++) {
      const t = turn + ((k + (R() - 0.5) * 0.6) / points) * TAU,
        reach = r * (k % 2 ? 0.45 + 0.25 * R() : 0.8 + 0.5 * R()), // long and short by turns: the outline of leaves, not of a disc
        out = [
          e1[0] * Math.cos(t) + e2[0] * Math.sin(t),
          e1[1] * Math.cos(t) + e2[1] * Math.sin(t),
          e1[2] * Math.cos(t) + e2[2] * Math.sin(t),
        ],
        lift = k % 2 ? 0.1 : -(0.1 + 0.4 * R()); // the long leaves hang, the short ones between them stand
      rim.push({
        p: add3(add3(at, out, reach), m, r * lift),
        n: unit([
          m[0] + out[0] * 0.9 + (R() - 0.5) * 0.5,
          m[1] + out[1] * 0.9 + (R() - 0.5) * 0.5,
          m[2] + out[2] * 0.9 + (R() - 0.5) * 0.5,
        ]),
        s: shade * (k % 2 ? 0.62 + 0.2 * R() : 0.9 + 0.4 * R()),
      });
    }
    const heart = add3(at, m, r * 0.16);
    for (let k = 0; k < points; k++) {
      const a = rim[k],
        b = rim[(k + 1) % points];
      vertex(G, heart, m, green, shade * 0.55, 1);
      vertex(G, a.p, a.n, green, a.s, 1);
      vertex(G, b.p, b.n, green, b.s, 1);
    }
  }
  // One tree. The near one has every twig and spray; the far one keeps the trunk, the boughs and fewer, larger sprays in the same places.
  function growTree(seed, near) {
    const R = mulberry32(seed),
      fine = mulberry32(seed + 1), // what only the near tree has is drawn from its own numbers, so both grow the same limbs
      rf = (a, b) => a + R() * (b - a),
      G = newParts();
    const dirOf = (az, el) => [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)];
    const fork = [rf(-0.25, 0.25), rf(2.3, 3.0), rf(-0.25, 0.25)],
      knee = [fork[0] * 0.2 + rf(-0.12, 0.12), fork[1] * 0.5, fork[2] * 0.2 + rf(-0.12, 0.12)],
      trunkSides = near ? 8 : 5;
    limb(G, [0, -0.45, 0], knee, 0.36, 0.26, trunkSides, fine);
    limb(G, knee, fork, 0.26, 0.2, trunkSides, fine);
    if (near)
      for (let k = 0; k < 5; k++) {
        const t = k * 1.26 + fine() * 0.5; // roots spreading at the foot
        limb(G, [Math.cos(t) * 0.62, -0.3, Math.sin(t) * 0.62], [Math.cos(t) * 0.12, 0.8, Math.sin(t) * 0.12], 0.16, 0.1, 5, fine);
      }
    const heart = [fork[0], fork[1] + 2.2, fork[2]], // the middle of the crown: sprays face away from it
      BOUGHS = 5;
    const leaves = (at, r, deep) => {
      const out = unit(add3(at, heart, -1)),
        facing = [out[0] * 0.75, 0.55 + 0.45 * Math.max(out[1], 0), out[2] * 0.75],
        shade = (deep ? 0.62 : 0.82) + 0.34 * Math.min(1, Math.max(0, (at[1] - fork[1]) / 4));
      spray(G, at, facing, near ? r : r * 1.5, near ? 16 : 10, shade, fine);
    };
    for (let i = 0; i <= BOUGHS; i++) {
      const leader = i === BOUGHS,
        az = (i / BOUGHS) * TAU + rf(-0.35, 0.35),
        el = leader ? rf(1.2, 1.45) : rf(0.42, 0.9),
        len = leader ? rf(2.4, 3.0) : rf(2.4, 3.2),
        dir = dirOf(az, el);
      const mid = add3(fork, dir, len * 0.5),
        end = add3(mid, unit([dir[0], dir[1] + 0.4, dir[2]]), len * 0.5); // a bough leaves the trunk low and turns up towards the light
      limb(G, fork, mid, 0.14, 0.095, near ? 6 : 3, fine);
      limb(G, mid, end, 0.095, 0.05, near ? 6 : 3, fine);
      for (let j = 0; j < 3; j++) {
        const from = j === 0 ? mid : j === 1 ? add3(mid, add3(end, mid, -1), 0.55) : end,
          baz = az + (j - 1) * rf(0.7, 1.15) + rf(-0.2, 0.2),
          bel = el * 0.55 + rf(0.0, 0.4),
          tip = add3(from, dirOf(baz, bel), rf(1.2, 1.9) * (leader ? 0.8 : 1)),
          size = rf(0.7, 0.95);
        if (!near) {
          leaves(tip, size, false);
          leaves(add3(from, add3(tip, from, -1), 0.45), size * 0.9, true);
          continue;
        }
        limb(G, from, tip, 0.045, 0.02, 5, fine);
        leaves(tip, size, false);
        for (const drop of [0.4, 0.85]) leaves(add3(tip, [fine() - 0.5, -drop - 0.2 * fine(), fine() - 0.5], 0.95), size * 0.9, drop > 0.5); // layers under the first
        leaves(add3(from, add3(tip, from, -1), 0.45), size * 0.85, true);
        for (const part of [0.3, 0.6, 0.9]) {
          const root = add3(from, add3(tip, from, -1), part), // twigs to either side, each with its spray
            twig = add3(
              root,
              dirOf(baz + (part > 0.5 && part < 0.7 ? 1.3 : -1.2) + fine() * 0.4, bel * 0.6 + fine() * 0.5),
              0.7 + 0.5 * fine(),
            );
          limb(G, root, twig, 0.02, 0.01, 3, fine);
          leaves(twig, size * (0.7 + 0.25 * fine()), false);
        }
      }
      leaves(add3(end, [0, 0.25, 0], 1), rf(0.7, 0.95), false);
      if (near)
        for (const part of [0.15, 0.6])
          leaves(add3(add3(mid, add3(end, mid, -1), part), [fine() - 0.5, 0.3, fine() - 0.5], 0.9), 0.8, true); // foliage along the bough itself
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(G.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(G.c, 3));
    g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(G.l, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }

  // The two trees' near and far forms and the leaves' material, made when the first trees are grown and shared by every planting after
  let grown = null;
  function treeForms() {
    return (grown ??= {
      material: leafMaterial(),
      forms: FORM_SEEDS.map(seed => ({ near: growTree(seed, true), far: growTree(seed, false) })),
    });
  }
  // Grows the trees a pass planted ([x, z, size] each) and hands them to the tree cells (a level of detail shows the near or the
  // far version of each square).
  function buildShadeTrees(planted) {
    if (!planted.length) return;
    const { material: leafBothSides, forms } = treeForms(),
      rng = mulberry32(7741),
      cells = new Map(),
      tint = new THREE.Color(),
      drift = [1, 1, 1];
    for (const [x, z, size, y] of planted) {
      const form = (rng() * forms.length) | 0,
        key = Math.floor(x / CELL) + ':' + Math.floor(z / CELL) + ':' + form;
      let cell = cells.get(key);
      if (!cell) cells.set(key, (cell = { form, trees: [] }));
      cell.trees.push([x, z, size, y ?? terrainHeight(x, z), rng() * TAU, 0.9 + 0.25 * rng(), 0.84 + 0.3 * rng(), 0.92 + 0.16 * rng()]);
    }
    for (const { form, trees } of cells.values()) {
      const near = new THREE.InstancedMesh(forms[form].near, leafBothSides, trees.length),
        far = new THREE.InstancedMesh(forms[form].far, leafBothSides, trees.length);
      trees.forEach(([x, z, size, y, turn, tall, light, warm], i) => {
        standColourDrift(x, z, (light - 0.84) / 0.3, drift);
        near.setMatrixAt(i, TRS(x, y - 0.1, z, size, size * tall, size, turn));
        near.setColorAt(i, tint.setRGB(drift[0] * (0.94 + warm * 0.06), drift[1], drift[2] * 0.93));
      });
      far.instanceMatrix = near.instanceMatrix;
      far.instanceColor = near.instanceColor;
      near.computeBoundingSphere();
      if (near.geometry.boundingBox || near.geometry.attributes?.position?.array) near.computeBoundingBox();
      far.boundingSphere = near.boundingSphere;
      if (near.boundingBox) far.boundingBox = near.boundingBox;
      far.visible = false;
      for (const mesh of [near, far]) {
        mesh.castShadow = mesh === near;
        mesh.receiveShadow = true;
        mesh.matrixAutoUpdate = false;
        worldGroup.add(mesh);
      }
      const { center, radius } = near.boundingSphere;
      addCell({
        mesh: near,
        lo: far,
        impostor: { geometry: forms[form].near, silhouette: 'round', crownStart: 0.34, crownWidthScale: 1.15 },
        cx: center.x,
        cy: center.y,
        cz: center.z,
        r: radius,
      });
    }
  }
  return { buildShadeTrees };
}
