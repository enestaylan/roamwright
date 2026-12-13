// What the meshes a scene shows are made of, and what its uninstanced ones cost a page that shows frames. An opt-in
// measurement for the self-measuring probe (`perf-probe.js`).
import * as THREE from 'three';
import { withoutLocalLightLoops } from './local-lights.js';
import { materialPartCuts, setObjectsDrawn, shaderCutVariants } from './perf-probe-cuts.js';
import { measureGroundParts } from './perf-probe-passes.js';
import { skipUnusedMetallicMultiscattering } from './surface-light.js';

/**
 * The top-level things a scene shows (all but its lights) and its visible meshes by how they are drawn: one draw for many copies
 * (`instanced`: instanced and batched meshes) or one draw each (`single`).
 *
 * @param {THREE.Scene} scene
 * @returns {{ drawn: THREE.Object3D[], meshes: { instanced: THREE.Mesh[], single: THREE.Mesh[] } }}
 */
export function visibleParts(scene) {
  const drawn = scene.children.filter(child => child.visible && !child.isLight),
    meshes = { instanced: [], single: [] };
  scene.traverseVisible(mesh => {
    if (mesh.isMesh) meshes[mesh.isInstancedMesh || mesh.isBatchedMesh ? 'instanced' : 'single'].push(mesh);
  });
  return { drawn, meshes };
}

const NEAR_METRES = 120; // a mesh whose bounds come this near the eye is one of the scene's near meshes
const _centre = new THREE.Vector3();

/**
 * What a mesh asks of the card's geometry side as it is drawn now: its triangles and the runs of its vertex shader within the
 * range it draws (a batch draws the corners it holds so far, not its buffer), with every copy of an instanced or batched mesh
 * counted (a batched mesh's copies are the most it holds: it draws those not hidden).
 *
 * @param {THREE.Mesh} mesh
 * @returns {{ triangles: number, vertexRuns: number, copies: number }}
 */
export function meshWeight(mesh) {
  const geometry = mesh.geometry,
    position = geometry.getAttribute('position'),
    held = geometry.index ? geometry.index.count : (position?.count ?? 0),
    drawn = Number.isFinite(geometry.drawRange?.count) ? Math.min(geometry.drawRange.count, held) : held,
    copies = mesh.isInstancedMesh ? mesh.count : mesh.isBatchedMesh ? (mesh.maxInstanceCount ?? 1) : 1,
    // an indexed mesh runs its vertex shader once for each corner it shares; one that is not, once for each corner drawn
    runs = geometry.index ? Math.min(position?.count ?? 0, drawn) : drawn;
  return { triangles: (drawn / 3) * copies, vertexRuns: runs * copies, copies };
}

/**
 * Whether a mesh's bounds come within `metres` of the camera: false where its geometry has no bounds to tell by.
 *
 * @param {THREE.Mesh} mesh
 * @param {THREE.Camera} camera
 * @param {number} metres
 * @returns {boolean}
 */
function comesNear(mesh, camera, metres) {
  const sphere = mesh.geometry.boundingSphere;
  if (!sphere) return false;
  return _centre.copy(sphere.center).applyMatrix4(mesh.matrixWorld).distanceTo(camera.position) - sphere.radius < metres;
}

/**
 * A count in short form: thousands and millions with one decimal, each three digits grouped no further.
 *
 * @param {number} count
 * @returns {string}
 */
function shortCount(count) {
  if (count >= 1e6) return `${(count / 1e6).toFixed(1)} million`;
  if (count >= 1e3) return `${Math.round(count / 1e3)} thousand`;
  return String(Math.round(count));
}

/**
 * Says what the meshes of a scene are made of, and what its uninstanced ones cost, by turns against the scene as it is:
 *
 * - the few with most triangles hidden, then the other ones;
 * - every mesh of a material without uniforms of its own drawn in one unlit colour (the same draws and triangles, no lit shader);
 * - for the near ones (whose bounds come within {@link NEAR_METRES} of the camera): not casting shadows, drawn with no corners
 *   (the draw and its state, no geometry), and in the unlit colour. A near mesh that costs as much drawn empty as hidden is paid
 *   for its draw; one that costs as much unlit, for its shadow or its pixels.
 *
 * @param {{ byTurns: Function }} sampler Frame sampler from `createFrameSampler`.
 * @param {object} options
 * @param {THREE.Scene} options.scene
 * @param {THREE.Camera} options.camera Where the scene is seen from.
 * @param {(text: string) => void} options.tell Given the list of the heaviest meshes (one line each) as it is made.
 * @param {(ms: number) => Promise<void>} options.wait
 * @param {number} [options.rebuiltMs=2000] To wait once while the unlit colour's programs compile.
 * @param {number} [options.most=8] How many of the heaviest meshes to list, by triangles.
 * @returns {Promise<string[]>} One line for each by-turns figure.
 */
export async function measureMeshKinds(sampler, { scene, camera, tell, wait, rebuiltMs = 2000, most = 8 }) {
  const { meshes } = visibleParts(scene),
    singles = meshes.single.map(mesh => ({ mesh, ...meshWeight(mesh) })),
    instanced = meshes.instanced.map(mesh => ({ mesh, ...meshWeight(mesh) })),
    sum = (rows, field) => rows.reduce((total, row) => total + row[field], 0),
    singleTriangles = sum(singles, 'triangles');
  tell(
    `${singles.length} uninstanced meshes: ${shortCount(singleTriangles)} triangles in ${shortCount(sum(singles, 'vertexRuns'))} vertex runs; ` +
      `${instanced.length} instanced: ${shortCount(sum(instanced, 'triangles'))} triangles in ${shortCount(sum(instanced, 'vertexRuns'))} runs`,
  );
  const heaviest = [...singles, ...instanced].sort((a, b) => b.triangles - a.triangles).slice(0, most);
  for (const { mesh, triangles, vertexRuns, copies } of heaviest) {
    const material = []
      .concat(mesh.material || [])
      .map(part => part.type)
      .join('+');
    tell(
      `${mesh.name || mesh.parent?.name || mesh.type} (${mesh.type}, ${material}${copies > 1 ? ` x ${copies}` : ''}): ` +
        `${shortCount(triangles)} triangles in ${shortCount(vertexRuns)} runs${mesh.castShadow ? ', casting shadows' : ''}` +
        `${comesNear(mesh, camera, NEAR_METRES) ? `, within ${NEAR_METRES} m` : ''}`,
    );
  }
  // The few with most triangles: the shortest row of the list, from the heaviest down, that holds half of what the uninstanced draw.
  const ranked = [...singles].sort((a, b) => b.triangles - a.triangles),
    show = (rows, on) => rows.forEach(row => (row.mesh.visible = on)),
    cast = (rows, on) => rows.forEach(row => (row.mesh.castShadow = on)),
    // drawn with no corner: the draw and its state are handed over, no geometry (a batch that sets its own range as it is fed
    // sets it back on such a frame)
    empty = (rows, on) =>
      rows.forEach(row => {
        if (!row.range) row.range = [row.mesh.geometry.drawRange.start, row.mesh.geometry.drawRange.count];
        row.mesh.geometry.setDrawRange(on ? 0 : row.range[0], on ? 0 : row.range[1]);
      }),
    paintable = row => ![].concat(row.mesh.material || []).some(part => part.uniforms);
  let heavyCount = 0,
    held = 0;
  while (heavyCount < ranked.length && (held < singleTriangles / 2 || heavyCount === 0)) held += ranked[heavyCount++].triangles;
  const heavy = ranked.slice(0, heavyCount),
    light = ranked.slice(heavyCount),
    near = singles.filter(row => comesNear(row.mesh, camera, NEAR_METRES)),
    nearPainted = near.filter(paintable),
    // Only a mesh of a material without uniforms of its own takes the unlit colour: one with uniforms is a shader the page itself
    // sets each frame through them, and would be left reading a colour that has none.
    painted = [...singles, ...instanced].filter(paintable),
    unlit = new THREE.MeshBasicMaterial({ color: 0x808040 }),
    worn = new Map(painted.map(row => [row, row.mesh.material])),
    paint = (rows, on) => rows.forEach(row => (row.mesh.material = on ? unlit : worn.get(row)));
  paint(painted, true); // the unlit colour's programs compile before a figure is taken
  await wait(rebuiltMs);
  paint(painted, false);
  const told = [];
  if (heavy.length)
    told.push(
      `without the ${heavy.length} uninstanced meshes with most triangles (${Math.round((held / (singleTriangles || 1)) * 100)}% of theirs) ` +
        `${await sampler.byTurns(
          () => show(heavy, false),
          () => show(heavy, true),
        )}`,
    );
  if (light.length)
    told.push(
      `without the other ${light.length} uninstanced meshes ${await sampler.byTurns(
        () => show(light, false),
        () => show(light, true),
      )}`,
    );
  told.push(
    `${painted.length} meshes of a material without uniforms in one unlit colour ${await sampler.byTurns(
      () => paint(painted, true),
      () => paint(painted, false),
    )}`,
  );
  if (near.length) {
    const casting = near.filter(row => row.mesh.castShadow);
    told.push(`the ${near.length} uninstanced meshes within ${NEAR_METRES} m hold ${shortCount(sum(near, 'triangles'))} triangles`);
    told.push(
      `without the near ones ${await sampler.byTurns(
        () => show(near, false),
        () => show(near, true),
      )}`,
    );
    if (casting.length)
      told.push(
        `the ${casting.length} near ones not casting shadows ${await sampler.byTurns(
          () => cast(casting, false),
          () => cast(casting, true),
        )}`,
      );
    told.push(
      `the near ones drawn with no corner ${await sampler.byTurns(
        () => empty(near, true),
        () => empty(near, false),
      )}`,
    );
    if (nearPainted.length)
      told.push(
        `the ${nearPainted.length} near ones in one unlit colour ${await sampler.byTurns(
          () => paint(nearPainted, true),
          () => paint(nearPainted, false),
        )}`,
      );
  }
  unlit.dispose();
  return told;
}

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

/**
 * The name a group of meshes goes by: the mesh's own, its parent's, or else its program's (the first two parts of the material's
 * cache key up to its first space, as `surf:leaf`).
 *
 * @param {THREE.Mesh} mesh
 * @returns {string}
 */
export function meshGroupName(mesh) {
  if (mesh.name || mesh.parent?.name) return mesh.name || mesh.parent.name;
  const material = [].concat(mesh.material)[0],
    key = material?.customProgramCacheKey() ?? '';
  // a material that keeps three's own key (the text of its compile hook) goes by its type
  return key.startsWith('onBeforeCompile') ? material.type : key.split(/\s/)[0].split(':').slice(0, 2).join(':') || mesh.type;
}

// What a mesh sends the card anew each frame: an instanced mesh's per-copy attributes and a skinned mesh's bone texture.
function sentEachFrame(meshes) {
  const sent = new Set();
  for (const mesh of meshes) {
    if (mesh.isInstancedMesh) {
      sent.add(mesh.instanceMatrix);
      for (const attribute of Object.values(mesh.geometry.attributes)) if (attribute.isInstancedBufferAttribute) sent.add(attribute);
    }
    if (mesh.isSkinnedMesh && mesh.skeleton?.boneTexture) sent.add(mesh.skeleton.boneTexture);
  }
  return [...sent];
}

// Holds what is sent each frame (`sentEachFrame`) from the card, or lets it go: an own `needsUpdate` that ignores being set
// shadows the prototype's setter (which counts a version up) until it is deleted.
function holdUploads(sent, held) {
  for (const thing of sent)
    if (held) Object.defineProperty(thing, 'needsUpdate', { configurable: true, set() {}, get: () => false });
    else delete thing.needsUpdate;
}

// The far crowd batches (`crowd-skinning.js`): the baked distant, remote and packed press figures, apart from the rigged near ones
const FAR_CROWD = /^Crowd (distant|remote|press)/;

/**
 * What each family of {@link meshFamilies} costs, by turns against the scene as it is: each family hidden, the far crowd
 * batches alone, the heaviest groups of the other meshes ({@link meshGroupName}) hidden one at a time, an optional separate
 * effects scene (`fxScene`), the crowds and figures kept but casting no shadows, and the shadow maps not drawn again. Hiding
 * masks `layers.mask` as well as `visible` so per-frame visibility updaters cannot re-enable a hidden family mid-trial.
 *
 * Each figure is told as its trial ends, so a run cut short by its time keeps what it measured. Trials go by name for `only`:
 * a family's name (`crowds`, `figures`, `ground`, `other instanced`, `other single`), `far crowds`, `effects`, `groups`
 * (the heaviest other groups), `casting` (no shadows from crowds and figures), `held` (the crowds' and figures' per-frame
 * uploads held back while they are drawn as before) and `redraw` (no shadow map drawn again).
 *
 * @param {{ byTurns: Function }} sampler Frame sampler from `createFrameSampler`.
 * @param {THREE.Scene} scene
 * @param {string|null} [onlyGroup=null] Measure only this exact {@link meshGroupName}, without the broad family and shadow trials.
 * @param {THREE.Scene|null} [fxScene=null] Optional separate effects/particles scene to measure when `onlyGroup` is absent.
 * @param {object} [options]
 * @param {(line: string) => void} [options.tell] Told each line as its trial ends.
 * @param {string[]|null} [options.only=null] The trials to run, by name; all when `null`.
 * @param {{ shadowMap: { autoUpdate: boolean } }|null} [options.renderer=null] The renderer, for the `redraw` trial (skipped
 *   without one).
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
    for (const name of ['crowds', 'figures']) {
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
  if (runs('held')) {
    // drawn as before but sent to the card no more: what a frame's uploads of the crowds' per-figure rows and the figures' bones
    // cost apart from drawing them
    for (const name of ['crowds', 'figures']) {
      const sent = sentEachFrame(families[name]);
      if (sent.length)
        note(
          `the ${name}' ${sent.length} per-frame uploads held ${await sampler.byTurns(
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

/**
 * Every near uninstanced mesh (bounds within 120 m of the camera) but the ground, including multi-material and live-uniform meshes.
 *
 * @param {THREE.Scene} scene
 * @param {THREE.Camera} camera
 * @returns {THREE.Mesh[]}
 */
export function nearUninstancedMeshes(scene, camera) {
  return visibleParts(scene).meshes.single.filter(mesh => mesh.name !== 'ground' && comesNear(mesh, camera, NEAR_METRES));
}

/**
 * The near uninstanced meshes (bounds within 120 m of the camera) but the ground, restricted to one material each. Existing
 * piece batches and their material views are included: they are single submissions even though their pieces are batched.
 *
 * @param {THREE.Scene} scene
 * @param {THREE.Camera} camera
 * @returns {THREE.Mesh[]}
 */
export function nearSingleMeshes(scene, camera) {
  return nearUninstancedMeshes(scene, camera).filter(mesh => mesh.material?.isMaterial);
}

/**
 * The near single-material meshes whose material has no uniform record of its own, so an unlit copy can stand in for it.
 *
 * @param {THREE.Scene} scene
 * @param {THREE.Camera} camera
 * @returns {THREE.Mesh[]}
 */
export function nearOwnMaterials(scene, camera) {
  return nearSingleMeshes(scene, camera).filter(mesh => !mesh.material.uniforms);
}

/**
 * Measures the near uninstanced meshes' material part by part, by turns: a copy of itself (the check), then each of
 * {@link materialPartCuts} (all fragment work, with and without the vertex work past the projection, the light, the colour
 * stage, the colour's texture reads, the normal's perturbation, the roughness's variation, the discards, medium precision),
 * and every mesh in one shared stand-in: Standard and Lambert lighting of the same plain colour, a lit one with no fragment
 * work, and an unlit colour (no material switches, one program). First it tells which programs the meshes are
 * drawn with (meshes and triangles each, a material's own program key where it has a short one), and with each cut how
 * many of the copies' shader texts it changed (a cut that changes none prices nothing) and how many failed to compile.
 *
 * @param {{ byTurns: Function }} sampler Frame sampler from `createFrameSampler`.
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer Active renderer.
 * @param {THREE.Scene} options.scene Scene to inspect.
 * @param {THREE.Camera} options.camera Where the scene is seen from.
 * @param {(text: string) => void} options.tell Given the census, one line for each program, as it is made.
 * @param {(ms: number) => Promise<void>} options.wait
 * @param {string[]} [options.samplers=['map', 'uTex']] The colour textures whose reads one cut makes constant (`uTex`: the
 *   projected surface materials').
 * @param {string[] | null} [options.only=null] The keys of the trials to run (the check always runs): a cut's key from
 *   {@link materialPartCuts}, `shared-standard`, `shared-lambert`, `shared-flat` or `shared-unlit`; all when not given.
 * @param {number} [options.rebuiltMs=2000] To wait for each trial's programs to compile.
 * @returns {Promise<string[]>} One line for each by-turns figure.
 */
export async function measureNearMaterialParts(
  sampler,
  { renderer, scene, camera, tell, wait, samplers = ['map', 'uTex'], only = null, rebuiltMs = 2000 },
) {
  const near = nearOwnMaterials(scene, camera),
    worn = near.map(mesh => mesh.material),
    programs = new Map();
  for (const mesh of near) {
    const key = mesh.material.customProgramCacheKey(),
      name = `${mesh.material.type}${key.length <= 60 ? ` ${key}` : ''}${mesh.material.alphaTest > 0 ? ', alpha-tested' : ''}`,
      row = programs.get(name) ?? { meshes: 0, triangles: 0 };
    row.meshes++;
    row.triangles += meshWeight(mesh).triangles;
    programs.set(name, row);
  }
  tell(`${near.length} near meshes of their own material, in ${programs.size} kinds of program`);
  for (const [name, row] of [...programs].sort((a, b) => b[1].triangles - a[1].triangles))
    tell(`${name}: ${row.meshes} meshes, ${shortCount(row.triangles)} triangles`);
  const cuts = [['a copy of itself (the check: the same)', 'same', {}], ...materialPartCuts({ samplers })].map(([what, key, cut]) => {
    const tally = { programs: 0 },
      counted = step =>
        step &&
        (text => {
          const after = step(text);
          if (after !== text) tally.programs++; // each program compiles once, so this counts the programs the cut changed
          return after;
        }),
      copies = shaderCutVariants(near, key, {
        ...cut,
        before: counted(cut.before),
        after: counted(cut.after),
        vertex: counted(cut.vertex),
      });
    return { key, what, copies, note: () => (cut.before || cut.after || cut.vertex ? `${tally.programs} shader texts cut` : '') };
  });
  // Stand-ins shared by every near mesh: no material switches between them, one program. The Standard and Lambert pair prices
  // the lighting programs on the same plain colour; carrying a Standard material's patch onto Lambert would not compile.
  const flatStandIn = new THREE.MeshStandardMaterial(),
    standardStandIn = new THREE.MeshStandardMaterial({ color: 0x808040 }),
    lambertStandIn = new THREE.MeshLambertMaterial({ color: 0x808040 }),
    unlitStandIn = new THREE.MeshBasicMaterial({ color: 0x808040 }),
    [flatCut] = materialPartCuts().filter(([, key]) => key === 'flat'),
    [sharedFlat] = shaderCutVariants([new THREE.Mesh(undefined, flatStandIn)], 'shared-flat', flatCut[2]),
    standIns = [
      ['in one shared Standard material', 'shared-standard', standardStandIn],
      ['in one shared Lambert material', 'shared-lambert', lambertStandIn],
      ['in one shared lit material, without any fragment work', 'shared-flat', sharedFlat],
      ['in one shared unlit colour', 'shared-unlit', unlitStandIn],
    ].map(([what, key, material]) => ({ key, what, copies: near.map(() => material), note: () => '' })),
    trials = [...cuts, ...standIns].filter(trial => trial.key === 'same' || !only || only.includes(trial.key));
  const wear = materials => () => near.forEach((mesh, at) => (mesh.material = materials[at]));
  for (const trial of trials) {
    wear(trial.copies)(); // each trial's programs compile before the first turn
    await wait(rebuiltMs);
  }
  wear(worn)();
  const told = [];
  for (const { what, copies, note } of trials) {
    const failed = new Set(copies.filter(copy => renderer?.properties.get(copy).currentProgram?.diagnostics?.runnable === false)),
      notes = [note(), failed.size ? `${failed.size} copies did not compile` : ''].filter(Boolean).join(', ');
    told.push(`${what}${notes ? ` (${notes})` : ''} ${await sampler.byTurns(wear(copies), wear(worn))}`);
  }
  for (const copy of new Set([...cuts, ...standIns].flatMap(trial => trial.copies))) copy.dispose();
  flatStandIn.dispose();
  return told;
}

/**
 * Measures the near uninstanced meshes' lighting by turns: a copy, no light, no environment reads, no sun shadows, no fog, no
 * point or spot loops, and no unused metallic multiscattering at zero metalness. The local-loop trial is an upper bound
 * meaningful only when those local lights are dark; the report says how many are on. Multi-material meshes and materials with
 * their own uniform records are left out, as replacing them would lose the page's live values or its material groups.
 *
 * @param {{ byTurns: Function }} sampler Frame sampler from `createFrameSampler`.
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer Active renderer.
 * @param {THREE.Scene} options.scene Scene to inspect.
 * @param {THREE.Camera} options.camera Where the scene is seen from.
 * @param {(ms: number) => Promise<void>} options.wait
 * @param {number} [options.rebuiltMs=2000] To wait for each shader variant to compile.
 * @returns {Promise<string>}
 */
export async function measureNearLightParts(sampler, { renderer, scene, camera, wait, rebuiltMs = 2000 }) {
  const painted = nearOwnMaterials(scene, camera),
    worn = painted.map(mesh => mesh.material);
  let lights = 0,
    active = 0,
    localPatched = 0,
    metallicPatched = 0;
  scene.traverse(light => {
    if (!light.isPointLight && !light.isSpotLight) return;
    lights++;
    if (light.intensity > 0) active++;
  });
  const localCut = text => {
    const include = '#include <lights_fragment_begin>',
      cut = text.includes(include)
        ? text.replace(include, withoutLocalLightLoops(THREE.ShaderChunk.lights_fragment_begin))
        : withoutLocalLightLoops(text);
    if (cut !== text) localPatched++;
    return cut;
  };
  const metallicCut = text => {
    const include = '#include <lights_physical_pars_fragment>';
    let cut = text;
    if (text.includes(include))
      cut = text.replace(include, skipUnusedMetallicMultiscattering(THREE.ShaderChunk.lights_physical_pars_fragment));
    else if (text.includes('computeMultiscattering( material.dfg, material.diffuseColor')) cut = skipUnusedMetallicMultiscattering(text);
    if (cut !== text) metallicPatched++;
    return cut;
  };
  const report = await measureGroundParts(sampler, {
    renderer,
    ground: painted,
    worn,
    lightAlone: true,
    detailCuts: false,
    label: `the ${painted.length} near meshes`,
    extraCuts: [
      ['without the point and spot loops', 'local-less', localCut],
      ['without unused metallic multiscattering', 'dielectric-only', metallicCut],
    ],
    wait,
    rebuiltMs,
  });
  return `${active} of ${lights} point and spot lights on; ${localPatched} local-loop and ${metallicPatched} metallic shader variants cut; ${report}`;
}
