// Ground laid out in areas, in forms that share nothing but the calls: a town's square with a fountain, a park on a slope, a villa's garden with a
// pool; and setts side by side, in arcs, in flat fans, and in broad ones of dark stone. `?form=square|park|garden|fans`; `looks` of each are in FORMS.
import * as THREE from 'three';
import { CityFaces, SURFACE, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { laySlopingStreets } from 'roamwright/rendering/towns/street-heights.js';
import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
import { basinArea, roundOutline } from 'roamwright/geometry/ground/basin.js';
import { workedHeights } from 'roamwright/geometry/ground/ground-heights.js';
import { layGround } from 'roamwright/geometry/ground/laid-ground.js';
import { createCityMaterial, cityUniforms } from 'roamwright/rendering/towns/city-material.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createBasinWater } from 'roamwright/rendering/water/basin-water.js';

const box = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]; // prettier-ignore
const rect = { x0: -48, z0: -48, x1: 48, z1: 48 };

export const FORMS = {
  square() {
    const pool = basinArea({
      ...{ points: roundOutline(0, 0, 5.5), y: 0, rise: 0.45, depth: 0.6, floor: { surface: 'tile', colour: 0x5f98a0 } },
      jets: [
        { x: 0, z: 0, high: 3.2, thick: 0.09 },
        ...Array.from({ length: 8 }, (_, i) => ({
          x: Math.cos(i * 0.785) * 4.2,
          z: Math.sin(i * 0.785) * 4.2,
          high: 1.6,
          toX: Math.cos(i * 0.785) * 1.4,
          toZ: Math.sin(i * 0.785) * 1.4,
        })),
      ],
    });
    return {
      ...{
        rect,
        basins: [pool],
        heightAt: workedHeights({ heightAt: (x, z) => x * 0.02 - z * 0.015, grades: [{ points: box(-24, -18, 24, 18), y: 0, blend: 12 }] }),
      },
      base: { surface: 'flags', colour: 0x9d978c, wear: 0.5, seed: 1 },
      areas: [
        {
          line: [
            [-48, 24],
            [48, 24],
          ],
          width: 8,
          surface: 'asphalt',
          colour: 0x54545a,
          rise: -0.13,
          seed: 2,
          group: 'road',
          edge: { width: 0.15 },
        },
        { points: box(-24, -18, 24, 18), y: 0, surface: 'setts', colour: 0x9a8f80, edge: { width: 0.35, rise: 0, colour: 0xc9c2b2 } },
        { points: roundOutline(0, 0, 9), y: 0, surface: 'granite', colour: 0xb7ada0, edge: { width: 0.25, colour: 0x5f5a55 } },
        ...[-17, 17].map(x => ({
          points: box(x - 3, -13, x + 3, 13),
          y: 0.1,
          surface: 'grass',
          colour: 0x66803a,
          edge: { width: 0.35, y: 0.45, colour: 0xc9c2b2, surface: 'stone' },
        })),
        pool.area,
      ],
      eye: [-19, 5, 21],
      aim: [2, 0.4, -1], // prettier-ignore
    };
  },
  park() {
    const y = z => (z > 14 ? 0 : z > -8 ? 2.4 : 4.8);
    return {
      ...{
        rect,
        basins: [],
        heightAt: workedHeights({
          heightAt: (x, z) => -z * 0.12 + Math.sin(x * 0.1) * 0.6,
          grades: [box(-20, 14, 20, 30), box(-20, -8, 20, 9), box(-20, -30, 20, -13)].map((points, i) => ({
            points,
            y: i * 2.4,
            blend: 5,
          })),
        }),
      },
      areas: [
        ...[box(-20, 14, 20, 30), box(-20, -8, 20, 9), box(-20, -30, 20, -13)].map((points, i) => ({
          points,
          y: i * 2.4,
          surface: 'grass',
          colour: 0x5f7a36,
          edge: { width: 0.45, rise: 0.06, surface: 'stone', colour: 0xa89c86 },
        })),
        ...[box(-3, 14, 3, 30), box(-3, -8, 3, 9), box(-3, -30, 3, -13)].map((points, i) => ({
          points,
          y: i * 2.4 + 0.01,
          surface: 'gravel',
          colour: 0xb09c78,
          edge: { width: 0.1, rise: 0.03 },
        })),
      ],
      flights: [
        {
          from: [0, 14.4],
          to: [0, 9],
          width: 6,
          steps: 15,
          y0: y(20),
          y1: y(0),
          landings: [{ after: 7, long: 1 }],
          cheeks: { width: 0.45, rise: 0.25, surface: 'stone', colour: 0xa89c86 },
          rail: { at: [0.5] },
        },
        {
          from: [0, -7.8],
          to: [0, -13],
          width: 6,
          steps: 15,
          y0: y(0),
          y1: y(-20),
          landings: [{ after: 7, long: 1 }],
          cheeks: { width: 0.45, rise: 0.25, surface: 'stone', colour: 0xa89c86 },
          rail: { at: [0.5] },
        },
      ],
      eye: [-13, 6, 36],
      aim: [1, 2.4, 0], // prettier-ignore
    };
  },
  fans() {
    const field = (i, more) => ({
      ...{
        points: box(-7.5 + i * 5, -14, -2.9 + i * 5, 14),
        y: 0,
        surface: 'setts',
        colour: 0x9c948b,
        wear: 0.4,
        edge: { width: 0.35, colour: 0xb09d92 },
      },
      ...more,
    });
    return {
      ...{ rect, basins: [], heightAt: () => 0, base: { surface: 'granite', colour: 0xb09d92, wear: 0.35 } },
      areas: [field(0, { seed: 2 }), field(1, { seed: 4 }), field(2, { seed: 5, colour: 0x6c6a69 })],
      fans: [{}, { wide: 1.4, sett: 0.09, joint: 0.01, dark: 0.45, relief: 0.006, spread: 0.4 }],
      ...{ eye: [0, 1.75, 6.5], aim: [0, 0.35, 1.5] },
    };
  },
  garden() {
    const swim = basinArea({
      points: box(-6, -2, 6, 4),
      y: 0.6,
      rise: 0.02,
      depth: 1.8,
      full: 0.94,
      rim: { width: 0.5, colour: 0xd8cfbd, surface: 'stone' },
      floor: { surface: 'tile', colour: 0x6fc0cc, seed: 15 },
    });
    return {
      ...{
        rect,
        basins: [swim],
        heightAt: workedHeights({ heightAt: (x, z) => -z * 0.05, grades: [{ points: box(-12, -8, 12, 8), y: 0.6, blend: 3 }] }),
      },
      areas: [
        {
          points: [
            [-12, -8],
            [-12, 8],
            [8, 8],
            [12, 4],
            [12, -8],
          ],
          y: 0.6,
          surface: 'wood',
          colour: 0x9b7650,
          edge: { width: 0.2, surface: 'wood', colour: 0x7a5a3a, rise: 0 },
        },
        {
          line: [
            [-4.2, 11],
            [-6, 20],
            [6, 34],
            [20, 40],
          ],
          width: 1.6,
          surface: 'gravel',
          colour: 0xbda98a,
          rise: 0.02,
          edge: { width: 0.08, rise: 0.03, surface: 'metal', colour: 0x6a4a35 },
        },
        swim.area,
      ],
      flights: [{ from: [-4.2, 11], to: [-4.2, 8], width: 2.4, steps: 5, y1: 0.6, surface: 'wood', colour: 0x9b7650 }],
      holes: [{ points: box(-10, -20, 10, -8), y: -2 }],
      eye: [-12, 5.5, 17],
      aim: [1, 0.4, 0], // prettier-ignore
    };
  },
};

// Compare the same texels with the sun behind the wall, over its end and in front.
// The narrow strip at the left sees no sky. Both ends share one sloping street.
async function checkWall(renderer) {
  const scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(-6, 6, 12, 0, 0.1, 30),
    target = new THREE.WebGLRenderTarget(120, 120),
    land = await createLaidLand({ parent: new THREE.Group(), size: 24, breathe: async () => {} }),
    { uniforms } = land,
    material = createCityMaterial(uniforms),
    faces = new CityFaces();
  faces.use(SURFACE.render, [0.6, 0.6, 0.6], 0);
  for (const base of [0, 80]) {
    faces.place(wallFrame([-6, 0], [6, 0], base).frame);
    faces.shade = 0;
    faces.panel(0, 0, 2, 12);
    faces.shade = 1;
    faces.panel(2, 0, 12, 12);
  }
  const wall = cityMesh(faces, material),
    sun = new THREE.DirectionalLight(0xffffff, 1);
  scene.add(wall, new THREE.AmbientLight(0xffffff, 2), sun);
  laySlopingStreets(uniforms, { heightAt: x => x * 0.25, x: -8, z: -8, width: 16, depth: 16 });
  const pixel = new Uint8Array(4),
    dark = new THREE.Color(0, 0, 0),
    clear = new THREE.Color(0.46, 0.32, 0.17);
  function read(x, y, loss, side = -1, base = 0) {
    uniforms.uStreet.value = base;
    camera.position.set(0, base, 10);
    sun.position.set(side === 0 ? 0.6 : 0, 0.8, 0.6 * side);
    land.update(0, { day: 1, sunDir: sun.position, groundLoss: loss });
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, x, y, 1, 1, pixel);
    if (!pixel[0]) throw new Error(`missed wall at ${x},${y}`);
    return [...pixel];
  }
  function fall(x, y, side, base) {
    const a = read(x, y, dark, side, base),
      b = read(x, y, clear, side, base);
    return a.slice(0, 3).map((v, i) => v - b[i]);
  }
  // One metre up, even the coolest channel loses more than the open ground's
  // share: the wall hides part of the sky from the ground just beside it.
  const foot = fall(100, 20),
    unshaded = read(100, 20, dark),
    low = fall(100, 30),
    high = fall(100, 100),
    downhill = fall(25, 30),
    moved = fall(100, 30, -1, 80),
    controls = [high, fall(10, 30), fall(100, 30, 0), fall(100, 30, 1)];
  uniforms.uIndoors.value = 1;
  controls.push(fall(100, 30));
  renderer.setRenderTarget(null);
  target.dispose();
  wall.geometry.dispose();
  material.dispose();
  land.dispose();
  if (
    foot[2] <= unshaded[2] * (clear.b + 0.04) ||
    low[0] < 20 ||
    low[0] <= low[2] ||
    downhill[0] < 5 ||
    low[0] <= downhill[0] + 4 ||
    Math.abs(moved[0] - low[0]) > 1 ||
    controls.flat().some(v => Math.abs(v) > 1)
  )
    throw new Error(
      `wall loss (linear bytes) foot ${foot} of ${unshaded}, low ${low}, across slope ${downhill}, moved ${moved}, controls ${controls}`,
    );
  return `foot ${foot}, low ${low}`;
}

if (typeof document !== 'undefined') {
  const form = FORMS[new URLSearchParams(location.search).get('form') ?? 'square'](),
    canvas = document.querySelector('#view'),
    result = document.querySelector('#result'),
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }),
    scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 500),
    sun = new THREE.DirectionalLight(0xfff0d8, 3.4),
    sky = new THREE.Color(0x9fc1e6);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene.background = sky;
  scene.add(new THREE.HemisphereLight(0xbcd4f0, 0x6a5c48, 1.6), sun, sun.target);
  sun.position.set(-40, 38, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 160 });
  sun.shadow.normalBias = 0.04;
  // a sky to be mirrored
  const dome = new THREE.Scene();
  dome.background = sky;
  dome.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(50, 16, 8, 0, Math.PI * 2, 0, 1),
      new THREE.MeshBasicMaterial({ color: 0x4d86cf, side: THREE.BackSide }),
    ),
  );
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(dome).texture;
  scene.environmentIntensity = 0.5;
  const ground = layGround(form),
    material = createCityMaterial(cityUniforms({ fans: form.fans }));
  for (const { faces } of ground.tiles()) scene.add(cityMesh(faces, material));
  const water = createBasinWater({ parent: scene, basins: form.basins });
  water.update(3);
  camera.position.set(...form.eye);
  camera.lookAt(...form.aim);
  const loss = await checkWall(renderer).catch(error => {
    result.textContent = `FAIL: ${error.message}`;
  });
  renderer.setAnimationLoop(() => {
    water.update(1 / 60);
    renderer.render(scene, camera);
    canvas.dataset.drawn = '';
    if (result.textContent) return;
    const { triangles } = renderer.info.render,
      isDrawn = triangles > 1000 && renderer.getContext().getError() === 0;
    result.textContent = `${isDrawn ? 'PASS' : 'FAIL'}: ${triangles} triangles of ground and water drawn, wall loss ${loss}`;
  });
}
