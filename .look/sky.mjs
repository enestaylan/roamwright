import * as THREE from 'three';
import { createDayCycle } from '../rendering/sky/day-cycle.js';
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera();
scene.fog = new THREE.FogExp2(0xffffff, 0);
const c = createDayCycle({
  scene,
  camera,
  renderer: null,
  skyMaterial: null,
  clock: { start: 0.5, dayLength: 2000 },
  getState: () => ({ mode: 'play', elapsed: 0, frame: 0 }),
});
for (const h of [16.5, 17, 17.3, 17.6, 17.8, 18, 18.2, 18.4, 18.7, 19, 19.5, 20, 21]) {
  c.env.flow = false;
  c.env.time = h / 24;
  c.update(0);
  const e = c.env,
    l = k => 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b;
  console.log(
    h,
    'sy',
    e.sunDir.y.toFixed(3),
    'day',
    e.day.toFixed(2),
    'sunI',
    c.sun.intensity.toFixed(2),
    'hemi',
    c.hemi.intensity.toFixed(2),
    'envI',
    scene.environmentIntensity.toFixed(2),
    'zen',
    e.zenith
      .toArray()
      .map(v => v.toFixed(2))
      .join(' '),
    l(e.zenith).toFixed(3),
    'hor',
    e.horizon
      .toArray()
      .map(v => v.toFixed(2))
      .join(' '),
    'amb*',
    ((scene.environmentIntensity * (l(e.zenith) + l(e.horizon))) / 2).toFixed(3),
  );
}
