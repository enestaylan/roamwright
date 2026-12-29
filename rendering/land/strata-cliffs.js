/**
 * Cliffs of bedded rock over a whole land, tile by tile, finer near the eye.
 *
 * ```js
 * const [cells, spacing] = [32, 4];
 * const field = createStrataField({ seed: 11, cells, spacing });
 * const cliffs = createStrataCliffs({
 *   ...{ field, tiles: createStrataTiles({ size: cells * spacing, ...field }), half: (cells * spacing) / 2, terrain: groundAt, camera, parent: scene },
 *   heights: { data: new Float32Array((cells + 1) ** 2), side: cells, spacing }, // the land's own ground
 *   material: () => ({ material, depth: new THREE.MeshDepthMaterial() }),
 * });
 * ```
 *
 * @level place
 * @need cliffs of layered rock over a whole land, with overhangs and ledges
 * @module
 */

import * as THREE from 'three';
import { releaseArray } from '../../geometry/meshes/geometry-view.js';

/**
 * The vertex stage of bedded rock laid over a land in tiles (`createStrataTiles`): it moves each vertex between levels of
 * detail as the eye nears (geomorphing, so nothing jumps and neighbouring tiles at different levels meet without cracks), makes
 * the rock ride on whatever level the terrain chunk under it is drawing (so it is never swallowed or left floating), and hides
 * a tile's vertices in every mesh but the one that draws its level. One program draws every level (`uLevel`, the material's
 * own): a coarser level's mesh lacks the finer levels' attributes, which only the finer levels' branches read.
 *
 * The uniforms are {@link createStrataCliffs}'s `uniforms`, shared by its three materials.
 *
 * @param {object} options
 * @param {number} options.half - Half the land's size in metres; the land is centred on the origin.
 * @param {number} options.heightSide - Cells along each side of the land's height grid; its texture holds one point more.
 * @param {number} options.heightSpacing - Metres between two points of the height grid.
 * @param {number} options.chunkMetres - Metres along a side of the terrain's finest chunks, which are drawn coarser with distance.
 * @param {number} options.tilesSide - Rock tiles along each side of the land.
 * @returns {string} GLSL for the head of a vertex shader: the attributes, `cliffMorph()` and the scratch it fills.
 */
export function strataVertexGLSL({ half, heightSide, heightSpacing, chunkMetres, tilesSide }) {
  return `/* glsl */
attribute vec3 aParam; attribute vec4 aRock; attribute float aYY;
attribute vec3 aM1, aN1, aM2, aN2;
uniform vec3 uEye, uLodD; uniform vec2 uR; uniform sampler2D uShown, uHM; uniform int uLevel;
vec3 cP, cN; float cHide;
float cliffH(ivec2 c) { return texelFetch(uHM, clamp(c, ivec2(0), ivec2(${heightSide})), 0).r; }
float cliffTri(vec2 p, int s) {
  vec2 g = (p + ${half.toFixed(1)}) / (${heightSpacing.toFixed(6)} * float(s)), i = floor(g), t = g - i; ivec2 a = ivec2(i) * s;
  float h00 = cliffH(a), h10 = cliffH(a + ivec2(s, 0)), h01 = cliffH(a + ivec2(0, s)), h11 = cliffH(a + ivec2(s, s));
  return t.x + t.y <= 1.0 ? h00 + (h10 - h00) * t.x + (h01 - h00) * t.y : h11 + (h01 - h11) * (1.0 - t.x) + (h10 - h11) * (1.0 - t.y);
}
void cliffMorph() {
  if (uLevel == 0) {
    float d = distance(uEye, aM2), m0 = smoothstep(uR.x * 0.65, uR.x, d), m1 = smoothstep(uR.y * 0.65, uR.y, d);
    cP = mix(mix(position, aM1, m0), aM2, m1); cN = normalize(mix(mix(normal, aN1, m0), aN2, m1));
  } else if (uLevel == 1) {
    float m1 = smoothstep(uR.y * 0.65, uR.y, distance(uEye, aM1));
    cP = mix(position, aM1, m1); cN = normalize(mix(normal, aN1, m1));
  } else {
    cP = position; cN = normal;
  }
  float ch = ${chunkMetres.toFixed(4)};            // the terrain chunk under this point, and the level it is drawn at, as the terrain chooses it
  vec2 cc = (floor((aParam.xy + ${half.toFixed(1)}) / ch) + 0.5) * ch - ${half.toFixed(1)}, dd = max(abs(uEye.xz - cc) - ch * 0.5, 0.0);
  float dl = length(vec3(dd, max(0.0, uEye.y - 120.0) * 0.6));
  int s = dl < uLodD.x ? 1 : dl < uLodD.y ? 2 : dl < uLodD.z ? 4 : 8;
  if (s > 1) cP.y += cliffTri(aParam.xy, s) - cliffTri(aParam.xy, 1);
  int t = int(aParam.z + 0.5);
  cHide = abs(texelFetch(uShown, ivec2(t % ${tilesSide}, t / ${tilesSide}), 0).r - float(uLevel)) > 0.5 ? 1.0 : 0.0;
}`;
}

/**
 * The rock of a land in tiles at three levels of detail, chosen by each tile's distance from the eye: the finest within
 * `reach[0]`, the middle one within `reach[1]`, the coarse one beyond. The coarse level of every tile is built when the land
 * begins (by a worker pool where there is one, else on the page) and meshed as it comes back; the finer levels are built when
 * first needed, a few boxes asked of the pool at once or, on the page, a slice of a box a frame within a frame budget. A mesh
 * holds many tiles: a small table says which level each tile shows, and the vertex stage hides a tile's vertices in every mesh
 * but the one that draws its level. Fine meshes long out of reach are let go.
 *
 * Every level casts the shadow of the tiles it shows (the depth material hides the rest as the picture's does). The meshes are
 * drawn before the terrain and leave a mirror's layer alone (layer 1).
 *
 * @param {object} options
 * @param {ReturnType<import('../../geometry/land/strata-tiles.js').createStrataTiles>} options.tiles - The rock's tiles and boxes of
 *   tiles (`createStrataTiles`).
 * @param {ReturnType<import('../../geometry/land/strata-field.js').createStrataField>} options.field - The rock's shape
 *   (`createStrataField`): where it stands and the surface point of each level.
 * @param {number} options.half - Half the land's size in metres; the land is centred on the origin.
 * @param {{ data: Float32Array, side: number, spacing: number }} options.heights - The ground's heights as the page has them
 *   once coloured (one value per point of a square grid of `side` cells, `spacing` metres apart), read by the vertex stage.
 * @param {(x: number, z: number) => number} options.terrain - The terrain's height at a place, in metres.
 * @param {number[]} [options.reach=[45, 160]] - Metres from the eye within which the finest and the middle levels are drawn.
 * @param {{ reach: number[], chunkMetres: number }} [options.terrainDetail] - The terrain's own levels: the distances in metres
 *   at which its chunks are drawn coarser, and the metres of its finest chunk.
 * @param {{ position: import('three').Vector3 }} options.camera - The eye.
 * @param {import('three').Object3D} options.parent - What the meshes join.
 * @param {(options: { level: number, uniforms: object, vertex: string }) => { material: import('three').Material, depth: import('three').Material }} options.material -
 *   The picture's material and shadow-depth material of one level, made for `level` with the shared uniforms and the vertex
 *   stage (`createStrataMaterial`).
 * @param {boolean} [options.releaseAfterUpload=false] - Drop box vertex and index arrays after upload when ground queries use the field alone.
 * @param {() => number} [options.lodScale=() => 1] - A quality setting that stretches or shrinks every distance.
 * @param {{ pooled: () => boolean, size: () => number, prepare: Function, run: Function, spread: Function }} [options.pool] -
 *   A worker pool (`createPool`): without one, or once one fails, every box is built on the page.
 * @param {{ task: Function }} [options.budget] - A frame budget (`createFrameBudget`) that spreads the page's building over frames.
 * @param {{ preparation: string, plan: string, box: string }} [options.jobs] - The pool's job names: the preparation that gives a
 *   worker the ground, the plan a worker hands back, and a box of tiles at a level.
 * @param {() => object} [options.preparation] - What a worker is given by the preparation job: the ground as the page has it,
 *   and what the rock is planned from.
 * @param {number} [options.preparationCost=8] - The preparation's weight among the pool's ordinary jobs.
 * @param {() => void} [options.planHere] - Plans the rock on the page: where it stands and its tiles.
 * @param {(plan: object) => void} [options.takePlan] - Takes a worker's plan on the page.
 * @param {number} [options.mostAsked=4] - Boxes asked of the pool at once while flying.
 * @param {(ground: (x: number, z: number) => number) => void} [options.onBuilt] - Called once the materials are made, with the
 *   ground to stand on over the rock ({@link createStrataCliffs}'s `ground`).
 * @returns {{ preparation: string, begin: Function, planned: Function, build: Function, update: Function, busy: Function,
 *   ground: Function, uniforms: object, vertex: string }} `begin()`: shapes the rock and begins the coarse level of every tile, as
 *   soon as the ground is coloured; `planned()`: the promise of the plan; `build()`: the promise of the coarse level's meshes,
 *   begun once the plan stands; `update()`: each frame's choice of levels and slice of building; `busy()`: whether a box is
 *   being built; `ground(x, z)`: the rock's surface where a cliff stands proud of the terrain, else the terrain's height.
 */
export function createStrataCliffs({
  tiles,
  field,
  half,
  heights,
  terrain,
  reach = [45, 160],
  terrainDetail = { reach: [330, 680, 1250], chunkMetres: 64 * heights.spacing },
  camera,
  parent,
  material,
  lodScale = () => 1,
  releaseAfterUpload = false,
  pool = { pooled: () => false, size: () => 0, prepare() {}, run: () => Promise.reject(), spread() {} },
  budget = {
    task:
      step =>
      (...args) => (step(...args), true),
  }, // without a frame budget, a box is built whole
  jobs = { preparation: 'strata ground', plan: 'strata plan', box: 'strata box' },
  preparation = () => ({}),
  preparationCost = 8,
  planHere = () => {},
  takePlan = () => {},
  mostAsked = 4,
  onBuilt = () => {},
}) {
  const { tileSize: TILE, tilesSide: TILES_SIDE, boxArrays, boxKey, boxNow, tilesIn } = tiles;
  const { cliffMask, cliffPoint } = field;
  const boxes = [new Map(), new Map(), new Map()]; // built meshes per level, by box
  const vertex = strataVertexGLSL({
    half,
    heightSide: heights.side,
    heightSpacing: heights.spacing,
    chunkMetres: terrainDetail.chunkMetres,
    tilesSide: TILES_SIDE,
  });
  const uniforms = {
    uEye: { value: new THREE.Vector3() },
    uR: { value: new THREE.Vector2() },
    uLodD: { value: new THREE.Vector3() },
    uShown: { value: null },
    uHM: { value: null },
  };
  const shown = new Float32Array(TILES_SIDE * TILES_SIDE).fill(3);
  const tileById = new Map();
  const asked = new Set(); // the boxes being built, by level and key ('1/3:4'), until their meshes stand
  const answers = []; // boxes the pool has built, to be meshed one a frame: [level, key, arrays]
  let coarse = null, // the promise of the coarse level's arrays, box by box, once begun
    built = null, // concurrent callers share one build after the coarse arrays have been consumed
    planned = null, // the promise of the plan: where the rock stands and its tiles
    mats = null,
    job = null, // a box the page builds itself, a slice a frame: { lv, key, it }
    onPage = !pool.pooled(); // true once boxes are built on the page alone (no workers, or one could not build a box)

  // A box's mesh from its arrays (createStrataTiles), and its tiles' heights for choosing their level.
  function meshBox(level, key, { attributes, index, bounds }) {
    for (let i = 0; i < bounds.length; i += 3) {
      const t = tileById.get(bounds[i]);
      t.y0 = Math.min(t.y0, bounds[i + 1]);
      t.y1 = Math.max(t.y1, bounds[i + 2]);
    }
    const geo = new THREE.BufferGeometry();
    for (const [name, [array, size]] of Object.entries(attributes)) geo.setAttribute(name, new THREE.BufferAttribute(array, size));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.computeBoundingSphere();
    geo.boundingSphere.radius += 8;
    geo.computeBoundingBox();
    geo.boundingBox.expandByScalar(8);
    if (releaseAfterUpload) {
      for (const attribute of Object.values(geo.attributes)) attribute.onUpload(releaseArray);
      geo.index.onUpload(releaseArray);
    }
    const mesh = new THREE.Mesh(geo, mats[level].material);
    mesh.customDepthMaterial = mats[level].depth;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.layers.set(1);
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    mesh.renderOrder = -1; // drawn before the terrain, so the ground it covers is not shaded for nothing
    parent.add(mesh);
    boxes[level].set(key, { key, mesh, list: tilesIn(level, key) });
  }
  // A box built on the page, as a generator that yields now and then so the work spreads over frames.
  function* buildBox(lv, key) {
    meshBox(lv, key, yield* boxArrays(lv, tilesIn(lv, key)));
  }
  // A box's arrays from the pool, or from the page where the pool cannot build it.
  function askPool(level, key) {
    return pool.run(jobs.box, { lv: level, key }, [], jobs.preparation).catch(() => {
      onPage = true;
      return boxNow(level, key);
    });
  }

  // Shapes the rock and begins the coarse level of every tile: as soon as the ground is coloured, so that the pool's workers
  // plan the rock and build those boxes while the page goes on with the land's other builders. The page takes the plan from
  // the worker that made it (or makes it itself where there are none).
  function begin() {
    if (planned) return;
    // what a worker shapes the rock from, as the page has it now (a worker works the normals and slopes out from the heights:
    // less to copy each time this is sent)
    if (!onPage) pool.prepare(jobs.preparation, preparation(), preparationCost);
    planned = onPage
      ? Promise.resolve(planHere())
      : pool.run(jobs.plan, null, [], jobs.preparation).then(
          plan => takePlan(plan),
          () => {
            onPage = true;
            planHere();
          },
        );
    // what stands on the plan beside the rock may be placed side by side: a second worker holds it
    if (!onPage) pool.spread(jobs.preparation, pool.size() > 2 ? 2 : 1);
    coarse = planned.then(() => {
      for (const t of tiles.tiles) tileById.set(t.id, t);
      const keys = [...new Set(tiles.tiles.map(t => boxKey(t, 2)))];
      return Promise.all(keys.map(key => (onPage ? boxNow(2, key) : askPool(2, key)))).then(arrays => [keys, arrays]);
    });
  }
  // Kept once the plan of the rock is on the page: what reads it (the rock's own meshes and ground, and whatever else is kept
  // off it) waits for it.
  function plannedOnce() {
    if (!planned) begin();
    return planned;
  }
  // The rock's materials and ground; the promise is kept once the coarse level stands, meshed in the order of its boxes.
  function build() {
    if (built) return built;
    if (!planned) begin();
    if (!mats) {
      const heightMap = new THREE.DataTexture(heights.data, heights.side + 1, heights.side + 1, THREE.RedFormat, THREE.FloatType);
      heightMap.needsUpdate = true;
      const shader = new THREE.DataTexture(shown, TILES_SIDE, TILES_SIDE, THREE.RedFormat, THREE.FloatType);
      shader.needsUpdate = true;
      uniforms.uHM.value = heightMap;
      uniforms.uShown.value = shader;
      mats = [0, 1, 2].map(level => material({ level, uniforms, vertex }));
      onBuilt(ground);
    }
    built = coarse
      .then(([keys, arrays]) => {
        for (let i = 0; i < keys.length; i++) {
          if (!boxes[2].has(keys[i])) meshBox(2, keys[i], arrays[i]);
          arrays[i] = null;
        }
        coarse = null;
      })
      .catch(error => {
        planned = coarse = built = null;
        throw error;
      });
    return built;
  }
  // The ground is the rock where a cliff stands proud of the terrain, so nobody walks inside it: find the point of the rock
  // surface (at the 1 m level) that lies over (x, z) by stepping its ground point until it lands there.
  const onCliff = { p: [0, 0, 0] };
  function ground(x, z) {
    const t = terrain(x, z);
    if (cliffMask(x, z) < 0.005) return t;
    let qx = x,
      qz = z;
    for (let i = 0; i < 4; i++) {
      cliffPoint(qx, qz, 1, onCliff);
      qx += x - onCliff.p[0];
      qz += z - onCliff.p[2];
    }
    return Math.max(t, onCliff.p[1]);
  }

  // Each frame: which level each tile wants by its distance, which it can show (a finer level may still be building), and a
  // slice of building.
  const eye = new THREE.Vector3();
  // A tile's box at each level, worked out once: the key is text, and was made anew for every tile at every frame
  const keyOf = (t, lv) => (t.keys ??= [boxKey(t, 0), boxKey(t, 1), boxKey(t, 2)])[lv];
  // Whether every tile of a box lies beyond `reach` (a loop: a closure for every box at every frame made garbage)
  function allBeyond(list, reach) {
    for (let i = 0; i < list.length; i++) if (list[i].d <= reach) return false;
    return true;
  }
  function update() {
    if (!mats) return;
    eye.copy(camera.position);
    uniforms.uEye.value.copy(eye);
    const scale = lodScale(),
      nearReach = reach[0] * scale,
      farReach = reach[1] * scale,
      [near, middle, far] = terrainDetail.reach;
    uniforms.uR.value.set(nearReach, farReach);
    uniforms.uLodD.value.set(near * scale, middle * scale, far * scale);
    let need = null,
      needD = 1e9,
      changed = false;
    for (const b of boxes[0].values()) b.mesh.visible = false;
    for (const b of boxes[1].values()) b.mesh.visible = false;
    for (const b of boxes[2].values()) b.mesh.visible = false;
    for (const t of tiles.tiles) {
      const dx = Math.max(t.x0 - 6 - eye.x, 0, eye.x - t.x0 - TILE - 6),
        dz = Math.max(t.z0 - 6 - eye.z, 0, eye.z - t.z0 - TILE - 6),
        dy = Math.max(t.y0 - 6 - eye.y, 0, eye.y - t.y1 - 6);
      const distance = Math.sqrt(dx * dx + dy * dy + dz * dz),
        want = distance < nearReach ? 0 : distance < farReach ? 1 : 2;
      let level = want;
      while (level < 2 && !boxes[level].has(keyOf(t, level))) {
        if (distance < needD && !asked.has(level + '/' + keyOf(t, level))) {
          need = { lv: level, key: keyOf(t, level) };
          needD = distance;
        }
        level++;
      }
      if (shown[t.id] !== level) {
        shown[t.id] = level;
        changed = true;
      }
      boxes[level].get(keyOf(t, level)).mesh.visible = true;
      t.d = distance;
    }
    if (changed) uniforms.uShown.value.needsUpdate = true;
    buildNeeded(need);
    for (let level = 0; level < 2; level++)
      for (const block of boxes[level].values()) {
        // release fine meshes long out of reach
        if (allBeyond(block.list, level ? farReach + 250 : nearReach + 120)) {
          block.mesh.removeFromParent();
          block.mesh.geometry.dispose();
          boxes[level].delete(block.key);
        }
      }
  }
  // Builds the finer boxes the tiles near the eye need: asked of the pool, a few at once, and meshed one a frame as they come
  // back; or on the page, a few milliseconds a frame.
  function buildNeeded(need) {
    if (need && (onPage ? !job : asked.size < mostAsked)) {
      const { lv: level, key } = need;
      asked.add(level + '/' + key);
      if (onPage) job = { lv: level, key, it: buildBox(level, key) };
      else askPool(level, key).then(arrays => answers.push([level, key, arrays]));
    }
    if (answers.length) installAnswer();
    while (job && buildNextTile());
  }
  const installAnswer = budget.task(() => {
    const answer = answers.shift();
    meshBox(...answer);
    asked.delete(answer[0] + '/' + answer[1]);
  });
  const buildNextTile = budget.task(() => {
    if (job.it.next().done) {
      asked.delete(job.lv + '/' + job.key);
      job = null;
    }
  });
  const busy = () => asked.size > 0;

  return { preparation: jobs.preparation, begin, planned: plannedOnce, build, update, busy, ground, uniforms, vertex };
}
