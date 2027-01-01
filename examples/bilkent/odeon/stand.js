/**
 * Stands the Odeon in the campus. It is built by the workers once the campus stands, or before it does for who begins beside it; its chairs and its cloths are drawn from near by.
 * @module
 */
import { floodWash } from 'roamwright/rendering/light/flood-light.js';
import * as THREE from 'three';
import { releaseArray } from 'roamwright/geometry/meshes/geometry-view.js';
import { createPrismField } from 'roamwright/motion/solids/prism-field.js';
import { hangingRows, plantBed } from 'roamwright/geometry/plants/planted-bed.js';
import { createFlowerBeds } from 'roamwright/rendering/plants/flower-beds.js';
import { createPlantBeds } from 'roamwright/rendering/plants/plant-beds.js';
import { createSmallPlants } from 'roamwright/rendering/plants/plant-material.js';
import { standRounds } from 'roamwright/rendering/batches/copies-in-rounds.js';
import { createPaneNet } from 'roamwright/rendering/materials/pane-net.js';
import { createPiercedSheet } from 'roamwright/rendering/materials/pierced-sheet.js';
import { sheetGeometry, sheetMesh } from 'roamwright/rendering/materials/sheet-mesh.js';
import { sailclothWork } from 'roamwright/rendering/ships/sailcloth-material.js';
import { inBreaths } from 'roamwright/runtime/frames/in-steps.js';
import { createCityMaterial, settUniforms, travertineUniforms } from 'roamwright/rendering/towns/city-material.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createBasinWater } from 'roamwright/rendering/water/basin-water.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { isInReach } from 'roamwright/math/numbers/kept-in-reach.js';
import { createBirdFlock } from 'roamwright/rendering/animals/bird-flock.js';
import { createFrontFlags } from 'roamwright/rendering/towns/front-flags.js';
import { SWALLOWS, flags } from './dressing.js';
import { FOOTLIGHTS, STAGE, REFLECTED, FILTERED } from './lights.js';
import { banks } from './ends.js';
import { brink, overhang } from './behind.js';
import { AMONG_CLOTHS, AT, CHAIR, FOYER, HOUSE, LEVELS, UNDER_CLOTH, VEINED } from './figures.js';
import { COURT_PAVING, flowerBoxes, planted } from './forecourt.js';

const BESIDE = 420, // metres from it within which whoever arrives waits for it
  // metres from which its hung cloths are drawn, its chairs, those with their holes and tubes, and its water; on Ultra from however far
  NEAR = { cloth: 380, chairs: 420, whole: 14, water: 260, swallows: 170 },
  HUNTS = 9, // metres a second
  WEDGES = 16, // the chairs are drawn in pieces: so many round it
  RINGS = [0, 17, 22, 28, 31, 34, 37, 60]; // and so many out from its middle, metres

// What grows in the planters: junipers that creep out over the stone.
const JUNIPER = [
  { names: ['thicket', 'bush', 'thicket'], every: 1.05, size: [0.6, 0.95], from: 0.1, leaf: [0x47543f, 0x52613f, 0x5d6a45] },
  { names: ['bush'], every: 1.7, size: [0.75, 1.1], from: 0.7, share: 0.6, clump: 3, leaf: [0x4b5a40, 0x3f4d38] },
];
// And on the banks past both its ends, thinner: junipers, with firethorn that stands up between them.
const ON_BANKS = [
  { names: ['thicket', 'bush'], every: 1.6, size: [0.8, 1.35], from: 0.25, leaf: [0x47543f, 0x52613f, 0x5d6a45] },
  { names: ['bush'], every: 3.4, size: [1.3, 2], from: 1, share: 0.5, clump: 5, leaf: [0x4b5a40, 0x55633c] },
];
// Over the stairs behind the rows, on both sides, bushes lean over the wall of the bank and ivy hangs down it (22).
const alongBrink = (edgeOf, { seed, ...how }) => [1, -1].flatMap(mirror => hangingRows(edgeOf(mirror), { ...how, seed: seed + mirror }));
function plantJunipers(group, { wind, time, isSoon }) {
  const { shrubBatchMaterial: material, castMaterial: casts } = createSmallPlants({ seed: 21, uTime: time, ...wind });
  return createPlantBeds({ material, casts, seed: 21 })[isSoon ? 'standSoon' : 'standRows'](group, [
    ...planted().flatMap(({ points, y }, i) => plantBed(points, { layers: JUNIPER, heightAt: () => y, seed: 21 + i })),
    ...banks().flatMap(({ points, heightAt }, i) => plantBed(points, { layers: ON_BANKS, heightAt, seed: 61 + i })),
    { names: ['hangingIvy', 'hangingIvy'], rows: alongBrink(overhang, { every: 0.5, share: 0.85, size: [0.3, 0.8], seed: 3 }) },
    { names: ['bramble', 'thicket'], rows: alongBrink(brink, { every: 0.9, share: 0.9, size: [0.95, 1.5], seed: 9 }) },
  ]);
}

// Once the card has its arrays, the page lets them go.
function released(geometry) {
  geometry.boundingSphere ?? geometry.computeBoundingSphere();
  for (const attribute of [...Object.values(geometry.attributes), geometry.index]) attribute?.onUpload(releaseArray);
  return geometry;
}

// The chairs, each whole or in few faces by how near one is.
function standChairs(seats, { near, far }, group, frameMaterial) {
  const shell = createPiercedSheet({ color: CHAIR.colour, cloth: UNDER_CLOTH }),
    models = {
      whole: [
        { geometry: sheetGeometry(near.shell), material: shell },
        { geometry: released(cityMesh(near.frame, frameMaterial).geometry), material: frameMaterial },
      ],
      plain: { geometry: sheetGeometry(far.shell), material: shell },
    };
  return standRounds(seats, models, { parent: group, rings: RINGS, wedges: WEDGES });
}

// Its flags wave from however far they are seen. The swallows hunt by day over the forecourt.
function stir({ group, camera, kit }) {
  const flying = createFrontFlags(flags(), { uniforms: kit.uniforms, wind: [4.4, 2] }),
    random = mulberry32(83),
    flocks = SWALLOWS.map(({ count }) => createBirdFlock({ kind: 'swallow', count, lens: camera, random }));
  flying.mesh.castShadow = false;
  group.add(flying.mesh, ...flocks.map(({ mesh }) => mesh));
  return (now, eye, reach) => {
    flying.update(now);
    const isDay = kit.uniforms.uNight.value < 0.5;
    for (let i = 0; i < flocks.length; i++) {
      const flock = flocks[i],
        centre = SWALLOWS[i];
      flock.mesh.visible = isDay && isInReach(flock.mesh.visible, eye.distanceTo(centre), reach);
      if (!flock.mesh.visible) continue;
      const { x, y, z, wide, deep } = centre;
      flock.update(x, y, z, wide, deep, now, HUNTS);
    }
  };
}

// Whether an eye is in the hall under the stage: from there neither a chair nor a cloth is to be seen.
const isInFoyer = ({ x, y, z }) =>
  x > FOYER.back && x < HOUSE.glass.x && Math.abs(z) < FOYER.wall && y > LEVELS.foyer && y < LEVELS.foyer + FOYER.high;

/**
 * @param {object} world What `createWorld` hands to `build`.
 * @param {object} o
 * @param {object} o.kit The campus's materials (`premises.kit`). @param {Promise<unknown>} o.after When the campus stands.
 * @returns {{ first: Promise<unknown> | null, ready: Promise<void>, update: (seconds: number) => void }} `first` is waited for as the world opens: by who begins beside it.
 */
export function standOdeon(world, { kit, after }) {
  const { worldGroup, camera, workers, spaces, sky, breathe } = world,
    group = new THREE.Group(),
    time = { value: 0 },
    eye = new THREE.Vector3(),
    chairs = { isShown: false, within: NEAR.whole },
    isBeside = Math.hypot(camera.position.x - AT.x, camera.position.z - AT.z) < BESIDE;
  let show = () => {},
    stirs = () => {},
    water = null,
    sheets = null,
    farther = 1; // times as far as `NEAR` says
  group.position.set(AT.x, AT.y, AT.z);
  worldGroup.add(group);
  world.followLevel?.({}, ({ reach = 1 }) => (farther = Math.max(1, reach)));

  async function raise() {
    const [body, roof, chair] = await Promise.all(['odeon body', 'odeon roof', 'odeon chair'].map(job => workers.run(job)));
    const outside = createCityMaterial(
      { ...kit.uniforms, ...settUniforms([COURT_PAVING]), ...travertineUniforms(VEINED) },
      { cloth: UNDER_CLOTH, floods: [...STAGE, ...FOOTLIGHTS.map(({ beam }) => beam)] },
    );
    const [stone, panes, slender] = [[body.faces, outside], [body.panes, kit.painted], [body.slender, kit.outside]].map(([faces, material]) => cityMesh(faces, material)); // prettier-ignore
    for (const mesh of [stone, panes, slender]) {
      released(mesh.geometry);
      group.add(mesh);
    }
    panes.castShadow = slender.castShadow = false;
    await breathe();
    const wash = { level: kit.uniforms.uNight, through: 0.8 },
      filtered = floodWash(FILTERED, wash),
      lit = floodWash(REFLECTED, wash),
      clothed = over => inBreaths(sailclothWork({ seed: 9, wind: sky?.wind?.uniforms ?? null, time, cloth: over }), breathe),
      cloth = await clothed(null),
      hung = await clothed(AMONG_CLOTHS);
    sheets = sheetMesh(roof.sheets, lit(hung));
    const glass = sheetMesh(roof.net, lit(createPaneNet({ glass: 0xa3aaa4, solid: 0.42 })), { shadows: false });
    glass.renderOrder = 2;
    group.add(sheetMesh(roof.skin, filtered(cloth)), sheets);
    group.add(glass);
    await breathe();
    show = standChairs(body.seats, chair, group, outside);
    group.updateMatrixWorld(true);
    const field = createPrismField(body.solids);
    spaces.addOverhead(field);
    spaces.solids.add(field);
    await breathe();
    if (sky?.wind) await plantJunipers(worldGroup, { wind: sky.wind.uniforms, time, isSoon: !isBeside });
    await breathe();
    worldGroup.add(createFlowerBeds(flowerBoxes()).mesh);
    await breathe();
    stirs = stir({ group: worldGroup, camera, kit });
    water = createBasinWater({ parent: worldGroup, basins: body.basins, time, around: 0.25, foam: 0.6 });
  }
  const ready = isBeside ? raise() : after.then(raise);
  world.waitNear({ x: AT.x, z: AT.z, radius: BESIDE, ready, group });
  return {
    ...{ ready, first: isBeside ? ready : null },
    update(seconds) {
      time.value += seconds;
      worldGroup.worldToLocal(eye.copy(camera.position));
      stirs(time.value, eye, NEAR.swallows * farther);
      eye.sub(group.position);
      const away = eye.length(),
        isOut = !isInFoyer(eye);
      chairs.isShown = isOut && away < NEAR.chairs * farther;
      chairs.within = NEAR.whole * farther;
      show(eye, chairs);
      if (sheets) sheets.visible = isOut && away < NEAR.cloth * farther;
      if (!water) return;
      const isSeen = away < NEAR.water * farther;
      water.mesh.visible = isSeen;
      for (let i = 0; i < water.jets.length; i++) water.jets[i].visible = isSeen;
      if (isSeen) water.update(seconds);
    },
  };
}
