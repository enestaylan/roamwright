/**
 * Draws the traffic of `planFarTraffic`: by day small bodies that drive along the far roads, at night their lamps, white coming and red going. Two draws and no script a frame but the clock.
 *
 * ```js
 * const plan = planFarTraffic({ roads: [{ width: 11, cars: 20, lines: [[[700, 0], [3000, 200]]] }], heightAt: () => 0 }),
 *   traffic = createFarTraffic({ parent: worldGroup, ...plan, uniforms: { uNight: { value: 0 } }, pointScale: { value: 900 } });
 * traffic.update(1 / 60); // every frame
 * ```
 *
 * @level place
 * @need traffic on roads far off
 * @module
 */
import * as THREE from 'three';
import { WAY_POINTS } from '../../geometry/towns/far-traffic.js';

const driving = /* glsl */ `
uniform sampler2D uWays; uniform float uTime;
attribute vec4 iCar, iPaint;
// where it is, and which way it goes
vec3 driven(out vec3 ahead, out float shown) {
  int row = int(iCar.x + 0.5);
  float long_ = texelFetch(uWays, ivec2(0, row), 0).w;
  float way = fract(iCar.y + iCar.z * uTime / long_), at = way * ${(WAY_POINTS - 1).toFixed(1)};
  int i = int(min(floor(at), ${(WAY_POINTS - 2).toFixed(1)}));
  vec3 a = texelFetch(uWays, ivec2(i, row), 0).xyz, b = texelFetch(uWays, ivec2(i + 1, row), 0).xyz;
  ahead = normalize(b - a + vec3(1e-4, 0.0, 0.0)) * sign(iCar.z);
  // it comes out of nothing at one end of its way and goes into nothing at the other
  shown = smoothstep(0.0, 25.0, min(way, 1.0 - way) * long_);
  return mix(a, b, at - float(i)) + vec3(-ahead.z, 0.0, ahead.x) * iCar.w;
}
`,
  // its sides look where it drives, or the sun would light the wrong ones
  facing = /* glsl */ `
  vec3 ahead; float shown;
  vec3 place = driven(ahead, shown), aside = normalize(vec3(-ahead.z, 0.0, ahead.x));
  vec3 objectNormal = normalize(ahead * position.x + vec3(0.0, 0.3 + 0.6 * step(0.9, position.y), 0.0) + aside * position.z);
`,
  body = /* glsl */ `
  vec3 size = mix(vec3(4.4, 1.5, 1.8), vec3(10.5, 3.1, 2.5), iPaint.w) * shown;
  // the cabin is shorter than what it stands on
  vec3 own = position * size;
  if (position.y > 0.75) own.x *= mix(0.55, 0.98, iPaint.w);
  vec3 transformed = place + ahead * own.x + vec3(0.0, own.y + 0.5, 0.0) + aside * own.z;
  // even black paint and dark glass give back some of the sky
  vPaint = 0.03 + iPaint.rgb * iPaint.rgb * mix(1.0, 0.3, step(0.45, position.y) * step(position.y, 0.9) * (1.0 - iPaint.w * 0.5));
`,
  lampVertex = /* glsl */ `
${driving}
uniform float uScale, uLit;
varying vec3 vLamp;
void main() {
  vec3 ahead; float shown;
  vec3 place = driven(ahead, shown) + vec3(0.0, 1.4, 0.0);
  vec4 seen = viewMatrix * vec4(place, 1.0);
  gl_Position = projectionMatrix * seen;
  float far = length(seen.xyz), coming = dot(ahead, normalize(cameraPosition - place));
  gl_PointSize = clamp(uScale * mix(3.0, 5.0, step(0.0, coming)) / far, 1.7, 40.0);
  vec3 lamp = coming > 0.0 ? vec3(1.0, 0.93, 0.8) * (0.35 + 2.6 * pow(coming, 6.0)) : vec3(1.0, 0.07, 0.03) * (0.3 + 0.5 * -coming);
  vLamp = lamp * uLit * shown * exp(-far * far / 2.6e7) * smoothstep(120.0, 400.0, far);
}
`,
  lampFragment = /* glsl */ `
varying vec3 vLamp;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vLamp * (exp(-r * r * 9.0) + 0.2 * exp(-r * r * 3.0)) * (1.0 - smoothstep(0.85, 1.0, r)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// A body a metre long, high and broad on the road, with a belt at the windows' foot and another at the roof.
function carBody() {
  const levels = [
      [0, 1],
      [0.5, 1],
      [0.52, 0.96],
      [1, 0.86],
    ],
    positions = [],
    index = [];
  for (const [y, broad] of levels)
    for (const [x, z] of [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ])
      positions.push(x, y, z * broad);
  for (let j = 0; j + 1 < levels.length; j++)
    for (let k = 0; k < 4; k++) {
      const [a, b] = [j * 4 + k, j * 4 + ((k + 1) % 4)];
      index.push(a, a + 4, b, b, a + 4, b + 4);
    }
  index.push(12, 15, 14, 12, 14, 13);
  return { positions, index };
}

/**
 * @param {object} o
 * @param {THREE.Object3D} o.parent
 * @param {Float32Array} o.ways @param {number} o.count @param {Float32Array} o.cars @param {Uint8Array} o.looks As `planFarTraffic` gives them.
 * @param {{ uNight: { value: number }, uShown?: { value: number } }} o.uniforms 0 by day to 1 at night, and how far it has come out of the haze, 0 to 1.
 * @param {{ value: number }} o.pointScale Pixels one metre covers one metre from the eye (`perspectivePointScale`).
 * @returns {{ group: THREE.Group, update: (seconds: number) => void, dispose: () => void }}
 */
export function createFarTraffic({ parent, ways, count, cars, looks, uniforms: { uNight, uShown = { value: 1 } }, pointScale }) {
  const group = new THREE.Group(),
    picture = new THREE.DataTexture(ways, WAY_POINTS, Math.max(1, count), THREE.RGBAFormat, THREE.FloatType),
    shared = { uWays: { value: picture }, uTime: { value: 0 } },
    uLit = { value: 0 },
    { positions, index } = carBody(),
    places = new THREE.InstancedBufferAttribute(cars, 4),
    paints = new THREE.InstancedBufferAttribute(looks, 4, true),
    bodies = new THREE.InstancedBufferGeometry(),
    points = new THREE.BufferGeometry(),
    paint = new THREE.MeshLambertMaterial(),
    lamps = new THREE.ShaderMaterial({
      ...{ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
      uniforms: { ...shared, uScale: pointScale, uLit },
      vertexShader: lampVertex,
      fragmentShader: lampFragment,
    });
  picture.needsUpdate = true;
  bodies.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  bodies.setIndex(index);
  bodies.setAttribute('iCar', places);
  bodies.setAttribute('iPaint', paints);
  bodies.instanceCount = cars.length / 4;
  points.setAttribute('position', new THREE.BufferAttribute(new Float32Array((cars.length / 4) * 3), 3));
  points.setAttribute('iCar', new THREE.BufferAttribute(cars, 4));
  points.setAttribute('iPaint', new THREE.BufferAttribute(looks, 4, true));
  paint.customProgramCacheKey = () => 'far-traffic';
  paint.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared, { uShown });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPaint;${driving}`)
      .replace('#include <beginnormal_vertex>', facing)
      .replace('#include <begin_vertex>', body);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPaint; uniform float uShown;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = vPaint;')
      .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb = mix(fogColor, gl_FragColor.rgb, uShown);');
  };
  const day = new THREE.Mesh(bodies, paint),
    night = new THREE.Points(points, lamps);
  for (const drawn of [day, night]) {
    drawn.frustumCulled = false; // they are all round
    drawn.matrixAutoUpdate = false;
    group.add(drawn);
  }
  day.renderOrder = 2;
  day.userData.eyeOnly = true; // far beyond any water, and no larger there than a dot: a mirror shows their lamps alone
  parent.add(group);
  return {
    group,
    update(seconds) {
      shared.uTime.value = (shared.uTime.value + seconds) % 36000;
      uLit.value = uNight.value * uShown.value;
      night.visible = uLit.value > 0.01;
    },
    dispose() {
      for (const part of [bodies, points, paint, lamps, picture]) part.dispose();
      group.removeFromParent();
    },
  };
}
