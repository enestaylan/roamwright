/**
 * The front of a flood running over a land: a wall of churned water with a ragged lip and a crest that breaks white, falling back to deep water behind it,
 * which thins out over the last of the way to its sides and to where it came from. Laid anew for each moment, in place.
 *
 * ```js
 * import { Scene } from 'three';
 * import { createSurgeFront } from 'roamwright/rendering/water/surge-front.js';
 *
 * const scene = new Scene(), front = createSurgeFront({ from: -120, to: 120, back: -200, ground: (x, z) => 0.02 * z });
 * scene.add(front.mesh);
 * front.at(-40, { clock: 1.5, high: 9 }); // its lip has come to z = -40
 * ```
 *
 * @level part
 * @need a flood that comes over a plain, a burst dam, a great wave running up a shore
 * @module
 */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Mesh, MeshStandardMaterial } from 'three';
import { writeSmoothNormals } from '../../geometry/meshes/smooth-normals.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';

const ROWS = 18,
  CREST = 3,
  CHURNED = { foam: 0xe4dfd2, silt: 0x8a6c46, mud: 0x6c5434 },
  // Its first rows from its foot: metres behind the lip, height as a share of the wall's, how much of it is foam.
  LIP = [
    [0, 0, 0.6], // the foot, spume where it strikes the ground
    [0.9, 0.42, 0.22],
    [1.6, 0.8, 0.4],
    [-0.8, 1, 0.75], // the crest, thrown forward
    [2.6, 0.86, 0.65],
    [6, 0.62, 0.4],
    [11, 0.42, 0.22],
  ];

/**
 * @param {object} options Metres. It runs towards +z of what its mesh hangs in.
 * @param {number} options.from Its two sides, in x.
 * @param {number} options.to
 * @param {number} options.back The z it comes from.
 * @param {(x: number, z: number) => number} options.ground
 * @param {number} [options.x=0] What is added to x and to z where it is laid and the ground is read; the sides, the back and the lip are told without it.
 * @param {number} [options.z=0]
 * @param {number} [options.step=6] Between its columns.
 * @param {number} [options.side=90] How far in from its sides it thins out.
 * @param {number} [options.thins=0.45] And over what share of the way back.
 * @param {{ foam?: number, silt?: number, mud?: number }} [options.tones]
 * @returns {{ mesh: Mesh, at: (lip: number, moment: { clock: number, high?: number, top?: number }) => void, fade: (share: number) => void }} `at` lays
 *   it with its lip at that z, `high` metres over the land, wavering with `clock`, seconds; the water behind the lip lies no higher than `top`, level, as it
 *   fills a basin. `fade` is how much of it one sees.
 */
export function createSurgeFront({ from, to, back, ground, x: ox = 0, z: oz = 0, step = 6, side = 90, thins = 0.45, tones }) {
  const { foam, silt, mud } = { ...CHURNED, ...tones },
    [white, brown, dark, color] = [new Color(foam), new Color(silt), new Color(mud), new Color()],
    columns = Math.max(2, Math.round((to - from) / step) + 1),
    across = Array.from({ length: columns }, (_, i) => lerp(from, to, i / (columns - 1))),
    points = new Float32Array(columns * ROWS * 3),
    tint = new Float32Array(columns * ROWS * 4), // its fourth: how much water stands there
    kept = keptBySides(across, { from, to, side }),
    mesh = frontMesh(points, tint, columns),
    { position, color: colors } = mesh.geometry.attributes;

  function layRow(j, lip, { clock, high, top }) {
    const lips = j < LIP.length,
      last = LIP.at(-1)[0],
      reach = Math.max(last + 1, lip - back),
      [behind, rise, froth] = lips ? LIP[j] : [last + (reach - last) * ((j - LIP.length + 1) / (ROWS - LIP.length)) ** 2, 0, 0.06],
      loose = j === 0 || j === CREST; // its foot and its crest run the more ragged
    for (let i = 0; i < columns; i++) {
      const u = across[i],
        n = churn(u, j, clock),
        // short broken stretches a column or two long, flickering as the water heaves and breaks
        broken = Math.sin(u * 0.83 + clock * 4.3 + j * 1.9) * Math.sin(u * 0.37 - clock * 2.9),
        ragged = Math.sin(u * 0.045 + clock * 2.6) * 4 + Math.sin(u * 0.17 - clock * 3.7) * 2.2,
        wavers = lips ? ragged + n * (loose ? 3.5 : 1.2) + broken * (loose ? 2.5 : 0.8) : 0,
        x = ox + u,
        z = oz + lip - behind + wavers,
        tail = 1 - sstep(1 - thins * (0.75 + 0.25 * Math.sin(u * 0.037 + 0.8)), 1, behind / reach),
        k = j * columns + i;
      let height = Math.max(1.4, high * 0.3) + 0.35 * n; // deep and heaving behind it
      if (lips) height = rise ? high * rise * (1 + (j === CREST ? 0.2 * n + 0.14 * broken : 0.08 * n)) : 0.25;
      points[k * 3] = x;
      points[k * 3 + 1] = Math.min(ground(x, z) + height, top + (lips ? height : 0));
      points[k * 3 + 2] = z;
      color
        .copy(brown)
        .lerp(dark, 0.5 + 0.5 * Math.sin(u * 0.03 + j * 1.3 + clock * 0.7)) // where it runs thick with sand
        .lerp(white, Math.min(1, Math.max(0, froth * (1 + 0.5 * n + 0.7 * broken)))); // in patches and streaks, never one white line
      tint[k * 4] = color.r;
      tint[k * 4 + 1] = color.g;
      tint[k * 4 + 2] = color.b;
      tint[k * 4 + 3] = kept[k] * tail;
    }
  }

  return {
    mesh,
    at(lip, { clock, high = 2.6, top = Infinity }) {
      const moment = { clock, high, top };
      for (let j = 0; j < ROWS; j++) layRow(j, lip, moment);
      position.needsUpdate = colors.needsUpdate = true;
      writeSmoothNormals(mesh.geometry);
    },
    fade(share) {
      mesh.material.opacity = share;
    },
  };
}

// The churn: waves along the front running and breaking at their own rates, short ones over long ones, -1 to 1.
const churn = (u, j, clock) =>
  Math.sin(u * 0.13 + clock * 2.3 + j * 0.9) * 0.5 +
  Math.sin(u * 0.41 - clock * 3.7 + j * 2.1) * 0.3 +
  Math.sin(u * 0.029 + clock * 1.1) * 0.2;

// How much of the water its sides leave, over a band whose inner line wanders from row to row.
function keptBySides(across, { from, to, side }) {
  return Array.from({ length: ROWS }, (_, j) =>
    across.map(u => {
      const band = side * (0.7 + 0.3 * Math.sin(j * 1.7 + u * 0.05) * Math.sin(j * 0.6 + u * 0.013 + 1.3));
      return sstep(0, band, Math.min(u - from, to - u));
    }),
  ).flat();
}

function frontMesh(points, tint, columns) {
  const index = [],
    geometry = new BufferGeometry();
  for (let j = 1; j < ROWS; j++)
    for (let i = 1; i < columns; i++) {
      const [a, d] = [(j - 1) * columns + i - 1, j * columns + i - 1];
      index.push(a, d, a + 1, a + 1, d, d + 1);
    }
  geometry.setAttribute('position', new BufferAttribute(points, 3).setUsage(DynamicDrawUsage));
  geometry.setAttribute('color', new BufferAttribute(tint, 4).setUsage(DynamicDrawUsage));
  geometry.setIndex(index);
  // rough: churned water and foam give back no sheen of the sky
  const water = new MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0, transparent: true, side: DoubleSide }),
    mesh = new Mesh(geometry, water);
  mesh.frustumCulled = false;
  return mesh;
}
