import { CityFaces, SURFACE, SIDE } from 'roamwright/geometry/builder/city-surface.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { CART_FORMS } from 'roamwright/geometry/towns/cart-forms.js';
import { buildStreetCart } from 'roamwright/geometry/towns/street-cart.js';
import { defineCityVehicles, vehicleKind } from 'roamwright/geometry/vehicles/vehicle-kinds.js';
import { cityGlassUniforms } from 'roamwright/rendering/towns/city-glass.js';
import { createCityLight } from 'roamwright/rendering/towns/city-light.js';
import { cityUniforms, createCityMaterial } from 'roamwright/rendering/towns/city-material.js';
import { createCityPicture } from 'roamwright/rendering/towns/city-picture.js';
import { cityMesh } from 'roamwright/rendering/towns/city-mesh.js';
import { createVehicleFleet } from 'roamwright/rendering/vehicles/vehicle-fleet.js';
import { initExample } from './stage.js';
const { canvas, renderer, camera, scene, worldGroup, noise } = initExample({ seed: 7, fov: 40, antialias: false });
const night = location.search.includes('night');
const uniforms = cityUniforms(),
  glassUniforms = cityGlassUniforms(uniforms, null);
const light = createCityLight({ scene, renderer, noise, uniforms, glassUniforms });
const picture = createCityPicture({ renderer, scene, camera });
light.set({ rain: false, night });
light.tell(night ? 21 : 13);
const faces = new CityFaces();
faces.use(SURFACE.asphalt, C(0x55565a), 0.4);
faces.slab([-60, 60], [-0.3, 0], [-60, 1.99], SIDE.top);
faces.use(SURFACE.flags, C(0x9a978f), 0.3);
faces.slab([-60, 60], [-0.3, 0.0], [2, 40], SIDE.top);
const forms = Object.keys(CART_FORMS);
const at = {};
forms.forEach((f, i) => {
  at[f] = [-10 + i * 4, 5];
  buildStreetCart(faces, f, { x: -10 + i * 4, z: 5, seed: i + 1 });
});
buildStreetCart(faces, { base: 'grill', name: 'HOT PRETZELS' }, { x: -14, z: 5, seed: 9 });
at.named = [-14, 5];
worldGroup.add(cityMesh(faces, createCityMaterial(uniforms)));
defineCityVehicles({ taxi: {}, tallTaxi: {}, tourBus: {}, doubleDecker: {}, pedalCab: {} });
const names = ['taxi', 'tallTaxi', 'pedalCab', 'saloon', 'tourBus', 'doubleDecker', 'bus'];
const kinds = Object.fromEntries(names.map(n => [n, vehicleKind(n)]));
const fleet = createVehicleFleet({ group: worldGroup, uniforms: glassUniforms, kinds });
const xs = { taxi: -9, tallTaxi: -3, pedalCab: 3, saloon: 7, tourBus: -12, doubleDecker: 2, bus: 16 };
const paints = { taxi: 0xf2a900, tallTaxi: 0xf2a900 };
import * as THREE from 'three';
const col = new THREE.Color();
const lookOf = n => {
  const p = kinds[n].paint;
  col.set(paints[n] ?? (Array.isArray(p) ? p[0][0] : 0x8a2020));
  return {
    r: col.r,
    g: col.g,
    b: col.b,
    metal: 0.1,
    roll: 0,
    steer: 0.2,
    lights: night ? 1 : 0,
    signals: 0,
    seed: (n.length * 0.37) % 1,
    crew: n.includes('Bus') || n.includes('Deck') || n === 'bus' ? 12 : 2,
    dive: 0,
    lean: 0,
    led: true,
  };
};
const looks = Object.fromEntries(names.map(n => [n, lookOf(n)]));
Object.assign(window, {
  cam(eye, to) {
    camera.position.set(...eye);
    camera.lookAt(...to);
    camera.updateMatrixWorld();
  },
  at,
  xs,
});
window.cam([0, 6, 18], [0, 1, 0]);
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight, false);
camera.aspect = innerWidth / innerHeight;
camera.updateProjectionMatrix();
for (const el of document.body.querySelectorAll('*')) if (!el.contains(canvas) && el !== canvas) el.style.display = 'none';
let last = 0,
  w = 0,
  frames = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (canvas.width !== w) {
    w = canvas.width;
    picture.size();
  }
  light.follow(camera);
  renderer.shadowMap.needsUpdate = true;
  fleet.begin(camera);
  for (const n of names)
    fleet.put(
      n,
      xs[n],
      0,
      n === 'tourBus' || n === 'doubleDecker' || n === 'bus' ? -9 : -2,
      (Math.PI / 2) * (window.yaw ?? 1),
      0,
      looks[n],
    );
  fleet.end();
  picture.draw(dt);
  canvas.dataset.frames = String(++frames);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
