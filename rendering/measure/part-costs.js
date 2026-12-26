/**
 * What each part of a drawn scene costs the frame: the frame is measured whole, then again with one part hidden at a time, and
 * each part's figure is what the frame gains without it. The parts need not add up to the whole (what one hides, another may
 * have covered), and a gain no larger than the smallest parts read is the measurement's own noise. For finding what to make
 * cheaper before anything is thinned: the dearest part is seldom the one that looks busiest.
 *
 * A part is a visible child of `root` that holds something drawn; a child that holds many meshes under several children is
 * measured child by child, and parts of one name are hidden and measured together.
 *
 * ```js
 * const hill = new THREE.Mesh(geometry, material);
 * hill.name = 'hill';
 * scene.add(hill);
 * const { whole, parts } = await partCosts(scene, leastFrame(async () => ({ ms: hill.visible ? 9 : 6 }))); // `ms` is a bench of the page's
 * console.log(whole, parts[0].name, parts[0].gain); // 9 'hill' 3: what the frame gains without it
 * ```
 *
 * @level world
 * @need which parts of a frame cost what
 * @module
 */

/**
 * The meshes, points and lines under `object` that are drawn, and their triangles in thousands (instances counted).
 *
 * @param {THREE.Object3D} object The top of the branch.
 * @returns {{ meshes: number, triangles: number }} How many are drawn, and thousands of triangles.
 */
export function drawnUnder(object) {
  let meshes = 0,
    triangles = 0;
  object.traverseVisible(part => {
    if (!(part.isMesh || part.isPoints || part.isLine)) return;
    meshes++;
    const geometry = part.geometry,
      corners = geometry ? (geometry.index ? geometry.index.count : (geometry.attributes?.position?.count ?? 0)) : 0;
    triangles += (corners / 3) * (part.isInstancedMesh ? part.count : 1);
  });
  return { meshes, triangles: Math.round(triangles / 1000) };
}

const nameOf = object => object.name || object.type || 'Object3D';

/**
 * The parts of `root`, by name: `Map<name, object[]>`. A top child with more than `split` meshes under several children is taken
 * apart.
 *
 * @param {THREE.Object3D} root The scene or group.
 * @param {number} [split=6] Meshes above which a part is taken apart.
 * @returns {Map<string, THREE.Object3D[]>} The parts by name.
 */
export function partsOf(root, split = 6) {
  const parts = new Map(),
    put = (name, object) => (parts.get(name) ?? parts.set(name, []).get(name)).push(object);
  for (const top of root.children) {
    if (!top.visible) continue;
    const { meshes } = drawnUnder(top);
    if (!meshes) continue;
    if (top.children.length > 1 && meshes > split) {
      for (const child of top.children) if (child.visible && drawnUnder(child).meshes) put(`${nameOf(top)}/${nameOf(child)}`, child);
    } else put(nameOf(top), top);
  }
  return parts;
}

function describe(object) {
  const materials = new Set();
  object.traverse(part => {
    const material = Array.isArray(part.material) ? part.material[0] : part.material;
    if (!material || materials.size >= 4) return;
    materials.add(
      (material.name || material.type) +
        (material.transparent ? ':T' : '') +
        (material.alphaTest ? ':A' : '') +
        (part.isInstancedMesh ? ` x${part.count}` : ''),
    );
  });
  const at = object.position;
  return `${nameOf(object)} {${[...materials].join(' | ')}} at ${Math.round(at.x)},${Math.round(at.y)},${Math.round(at.z)}`;
}

/**
 * A steady measure of the view as it stands, for `partCosts`: some frames to settle, then the least of several runs.
 * @param {(frames: number) => Promise<{ ms: number }>} bench Draws so many frames and tells what one of them cost.
 * @param {{ settle?: number, runs?: number, frames?: number }} [options] Frames before the first run, how many runs, and the frames of each.
 * @returns {() => Promise<number>} Milliseconds.
 */
export function leastFrame(bench, { settle = 6, runs = 3, frames = 14 } = {}) {
  return async () => {
    await bench(settle);
    let ms = Infinity;
    for (let i = 0; i < runs; i++) ms = Math.min(ms, (await bench(frames)).ms);
    return ms;
  };
}

/**
 * Measures the frame without each part in turn. `measure` is the caller's own: it draws the view as it stands for a while and
 * resolves to the frame's cost (the least of several runs, in milliseconds); it is awaited once for the whole frame and once for
 * every part, so a view of forty parts takes forty-one measurements. Every part is shown again before the next is hidden, and
 * all are shown again if `measure` throws.
 * @param {{ children: object[] }} root the scene, or any group of it
 * @param {() => Promise<number>} measure
 * @param {{ top?: number, members?: number, mostMembers?: number, split?: number, skip?: (name: string) => boolean }} [options]
 *   `top`: how many parts to return, dearest first; `members`: of how many of the dearest that hold several objects each object
 *   is also measured alone; `mostMembers`: a part of more objects than this is not taken apart; `skip`: parts left unmeasured.
 * @returns {Promise<{ whole: number, parts: { gain: number, name: string, objects: number, meshes: number, triangles: number }[], members: { gain: number, of: string, what: string, meshes: number, triangles: number }[] }>}
 */
export async function partCosts(root, measure, { top = 8, members = 3, mostMembers = 40, split = 6, skip = () => false } = {}) {
  const whole = await measure(),
    groups = partsOf(root, split),
    parts = [],
    alone = [];
  const without = async objects => {
    for (const object of objects) object.visible = false;
    try {
      return whole - (await measure());
    } finally {
      for (const object of objects) object.visible = true;
    }
  };
  const round = ms => Math.round(ms * 100) / 100;
  for (const [name, objects] of groups) {
    if (skip(name)) continue;
    let meshes = 0,
      triangles = 0;
    for (const object of objects) {
      const drawn = drawnUnder(object);
      meshes += drawn.meshes;
      triangles += drawn.triangles;
    }
    parts.push({ gain: round(await without(objects)), name, objects: objects.length, meshes, triangles });
  }
  parts.sort((a, b) => b.gain - a.gain);
  for (const part of parts.slice(0, members)) {
    const objects = groups.get(part.name);
    if (objects.length < 2 || objects.length > mostMembers) continue;
    for (const object of objects)
      alone.push({ gain: round(await without([object])), of: part.name, what: describe(object), ...drawnUnder(object) });
  }
  alone.sort((a, b) => b.gain - a.gain);
  return { whole: round(whole), parts: parts.slice(0, top), members: alone };
}
