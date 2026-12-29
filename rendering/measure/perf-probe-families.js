/**
 * The per-family cost probe (`?probe=families`): a scene's visible meshes sorted into families, and each family, the far crowd
 * batches, the heaviest other groups, the shadow casters, the per-frame uploads and the shadow maps' redraw priced by turns. Request `only=shadow bounds` for rigid caster culling alone.
 *
 * ```js
 * scene.add(new THREE.Mesh(geometry, material));
 * const families = Object.keys(meshFamilies(scene));
 * ```
 *
 * @level page
 * @need what the crowds, the ground, the houses and the figures each cost in a frame
 * @module
 */

import { createShadowCasterCulling } from '../shadows/shadow-caster-bounds.js';
import { setObjectsDrawn } from './perf-probe-cuts.js';
import { meshGroupName, meshWeight, shortCount } from './perf-probe-meshes.js';

/**
 * Sorts a scene's visible meshes into the families a scene's frame is read by: the crowd batches (named `Crowd …` by
 * `crowd-batches.js`), the skinned figures (a scene's cast and its riders and beasts), the ground (meshes named `ground`), and
 * the rest (the sets, buildings, plants, effects and sky) by how they are drawn: many copies in one draw, or one draw each.
 *
 * @param {THREE.Scene} scene
 * @returns {{ crowds: THREE.Mesh[], figures: THREE.Mesh[], ground: THREE.Mesh[], 'other instanced': THREE.Mesh[],
 *   'other single': THREE.Mesh[] }}
 */
export function meshFamilies(scene) {
  const families = { crowds: [], figures: [], ground: [], 'other instanced': [], 'other single': [] };
  scene.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    let family = 'other single';
    if (mesh.name.startsWith('Crowd')) family = 'crowds';
    else if (mesh.isSkinnedMesh) family = 'figures';
    else if (mesh.name === 'ground') family = 'ground';
    else if (mesh.isInstancedMesh || mesh.isBatchedMesh) family = 'other instanced';
    families[family].push(mesh);
  });
  return families;
}

const HEAVIEST_GROUPS = 3; // groups of the other instanced and the other single meshes measured alone

// What a family sends the card anew each frame, in two kinds: the per-copy attributes of its instanced meshes (`rows`), and
// the data textures its programs read (`textures`): a skinned mesh's bone texture, and any data texture among the uniforms
// the renderer compiled for a mesh's material (a crowd's pose rows, which no mesh or material holds itself). A data texture
// that is not written again each frame costs nothing to hold.
function sentEachFrame(meshes, renderer) {
  const rows = new Set(),
    textures = new Set();
  for (const mesh of meshes) {
    if (mesh.isInstancedMesh) {
      rows.add(mesh.instanceMatrix);
      for (const attribute of Object.values(mesh.geometry.attributes)) if (attribute.isInstancedBufferAttribute) rows.add(attribute);
    }
    if (mesh.isSkinnedMesh && mesh.skeleton?.boneTexture) textures.add(mesh.skeleton.boneTexture);
    const uniforms = renderer?.properties?.get(mesh.material)?.uniforms;
    if (uniforms) for (const uniform of Object.values(uniforms)) if (uniform?.value?.isDataTexture) textures.add(uniform.value);
  }
  return { rows: [...rows], textures: [...textures] };
}

// Holds what is sent each frame (`sentEachFrame`) from the card, or lets it go: an own `needsUpdate` that ignores being set
// shadows the prototype's setter (which counts a version up) until it is deleted.
function holdUploads(sent, held) {
  for (const thing of sent)
    if (held) Object.defineProperty(thing, 'needsUpdate', { configurable: true, set() {}, get: () => false });
    else delete thing.needsUpdate;
}

// The far crowd batches (`crowd-skinning.js`): the baked distant, remote, packed press and mass figures, apart from the rigged near ones
const FAR_CROWD = /^Crowd (distant|remote|press|mass)/;

/**
 * What each family of {@link meshFamilies} costs, by turns against the scene as it is: each family hidden, the far crowd
 * batches alone, the heaviest groups of the other meshes ({@link rendering/measure/perf-probe-meshes!meshGroupName | meshGroupName}) hidden one at a time, an optional separate
 * effects scene (`fxScene`), each family kept but casting no shadows, and the shadow maps not drawn again. Hiding
 * masks `layers.mask` as well as `visible` so per-frame visibility updaters cannot re-enable a hidden family mid-trial.
 *
 * Each figure is told as its trial ends, so a run cut short by its time keeps what it measured. Trials go by name for `only`:
 * a family's name (`crowds`, `figures`, `ground`, `other instanced`, `other single`), `far crowds`, `effects`, `groups`
 * (the heaviest other groups), `casting` (each family casting no shadow), `held` (the crowds' and figures' per-frame
 * instance rows, and apart from them their data textures, held back while they are drawn as before) and `redraw` (no shadow map drawn again).
 *
 * @param {{ byTurns: Function }} sampler Frame sampler from `createFrameSampler`.
 * @param {THREE.Scene} scene
 * @param {string|null} [onlyGroup=null] Measure only this exact {@link rendering/measure/perf-probe-meshes!meshGroupName | meshGroupName}, without the broad family and shadow trials.
 * @param {THREE.Scene|null} [fxScene=null] Optional separate effects/particles scene to measure when `onlyGroup` is absent.
 * @param {object} [options]
 * @param {(line: string) => void} [options.tell] Told each line as its trial ends.
 * @param {string[]|null} [options.only=null] The trials to run, by name; all when `null`.
 * @param {{ shadowMap: { autoUpdate: boolean }, properties?: { get: (material: object) => object } }|null} [options.renderer=null]
 *   The renderer, for the `redraw` trial (skipped without one) and the compiled uniforms the `held` trial reads.
 * @param {number} [options.heaviest=3] How many of the heaviest other groups of each kind the `groups` trial measures.
 * @returns {Promise<string[]>} One line for each by-turns figure, or an explicit miss when `onlyGroup` names nothing visible.
 */
export async function measureMeshFamilies(
  sampler,
  scene,
  onlyGroup = null,
  fxScene = null,
  { tell = () => {}, only = null, renderer = null, heaviest = HEAVIEST_GROUPS } = {},
) {
  const families = meshFamilies(scene),
    saved = new Map(),
    show = (meshes, on) => setObjectsDrawn(meshes, on, saved),
    told = [],
    runs = name => !onlyGroup && (!only || only.includes(name)),
    note = line => {
      told.push(line);
      tell(line);
    };
  const leftOut = async (label, meshes) =>
    note(
      `without the ${label} ${await sampler.byTurns(
        () => show(meshes, false),
        () => show(meshes, true),
      )}`,
    );
  for (const [name, meshes] of Object.entries(families))
    if (meshes.length && runs(name)) await leftOut(`${name} (${meshes.length} meshes)`, meshes);
  const far = families.crowds.filter(mesh => FAR_CROWD.test(mesh.name));
  if (far.length && runs('far crowds')) {
    const triangles = far.reduce((sum, mesh) => sum + meshWeight(mesh).triangles, 0);
    await leftOut(`far crowds (${far.length} meshes, ${shortCount(triangles)} triangles)`, far);
  }
  if (fxScene && runs('effects')) {
    const fxMeshes = [];
    fxScene.traverseVisible(node => {
      if (node.isMesh || node.isPoints || node.isSprite) fxMeshes.push(node);
    });
    if (fxMeshes.length) await leftOut(`effects (${fxMeshes.length} items)`, fxMeshes);
  }
  // the heaviest groups of what is neither crowd, figure nor ground, each alone: a scene's herds and wagons apart from the plants
  if (onlyGroup || !only || only.includes('groups'))
    for (const name of ['other instanced', 'other single']) {
      const groups = new Map();
      for (const mesh of families[name]) {
        const group = meshGroupName(mesh),
          row = groups.get(group) ?? groups.set(group, { meshes: [], triangles: 0 }).get(group);
        row.meshes.push(mesh);
        row.triangles += meshWeight(mesh).triangles;
      }
      const ranked = [...groups].sort((a, b) => b[1].triangles - a[1].triangles),
        measured = onlyGroup ? ranked.filter(([group]) => group === onlyGroup) : ranked.slice(0, heaviest);
      for (const [group, { meshes, triangles }] of measured)
        await leftOut(`${name} ${group} (${meshes.length} meshes, ${shortCount(triangles)} triangles)`, meshes);
    }
  if (runs('casting'))
    for (const name of Object.keys(families)) {
      const casting = families[name].filter(mesh => mesh.castShadow),
        cast = on => casting.forEach(mesh => (mesh.castShadow = on));
      if (casting.length)
        note(
          `the ${casting.length} ${name} meshes casting no shadow ${await sampler.byTurns(
            () => cast(false),
            () => cast(true),
          )}`,
        );
    }
  // Requested explicitly: price tight rigid bounds on the directional lights without extending the normal family sweep.
  if (!onlyGroup && only?.includes('shadow bounds')) {
    const switches = [];
    scene.traverseVisible(light => {
      if (light.isDirectionalLight && light.castShadow) {
        const toggle = createShadowCasterCulling(light);
        switches.push({ toggle, previous: toggle(false) });
      }
    });
    const set = enabled => switches.forEach(({ toggle }) => toggle(enabled));
    if (switches.length) {
      try {
        note(
          `rigid caster boxes on ${switches.length} directional lights ${await sampler.byTurns(
            () => set(true),
            () => set(false),
          )}`,
        );
      } finally {
        for (const { toggle, previous } of switches) toggle(previous);
      }
    } else note('no active directional shadows for the caster bounds trial');
  }
  if (runs('held')) {
    // drawn as before but sent to the card no more: what a frame's uploads of the crowds' per-figure rows and pose textures and
    // the figures' bones cost apart from drawing them, each kind alone
    for (const name of ['crowds', 'figures']) {
      const { rows, textures } = sentEachFrame(families[name], renderer);
      for (const [sent, what] of [
        [rows, 'per-frame instance uploads'],
        [textures, 'data textures'],
      ])
        if (sent.length)
          note(
            `the ${name}' ${sent.length} ${what} held ${await sampler.byTurns(
              () => holdUploads(sent, true),
              () => holdUploads(sent, false),
            )}`,
          );
    }
  }
  if (renderer && runs('redraw')) {
    const shadows = renderer.shadowMap;
    note(
      `the shadow maps not drawn again ${await sampler.byTurns(
        () => (shadows.autoUpdate = false),
        () => (shadows.autoUpdate = true),
      )}`,
    );
  }
  if (onlyGroup && !told.length) note(`no visible group named ${onlyGroup} among the other meshes`);
  return told;
}
