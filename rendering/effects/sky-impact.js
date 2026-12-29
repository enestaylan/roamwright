/**
 * An absolute-time falling light, spray and breaking wave. The camera never
 * owns the effect. Its only job is projecting the world positions.
 *
 * ```js
 * const impact = createSkyImpact({ path: createImpactPath(), parent: scene });
 * impact.update(7); // seconds on the film's clock, forwards or backwards
 * ```
 *
 * @level part
 * @need something that falls from the sky into the sea and sends out a wave
 * @module
 */
import * as THREE from 'three';
import { releaseArray } from '../../geometry/meshes/geometry-view.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';
import { createImpactPath, crestProfile } from '../../motion/physics/sky-impact.js';
import { FOAM_GLSL } from '../water/sea-shaders.js';
import { createWaterBursts } from './particle-water-bursts.js';

const FLASH_SECONDS = 0.65;
const TRAIL_STEPS = 32;

function surface(geometry, uniforms, vertexShader, fragmentShader, additive = false) {
  for (const attr of Object.values(geometry.attributes)) if (attr.usage === THREE.StaticDrawUsage) attr.onUpload(releaseArray);
  // Transparent sorting asks for bounds even when frustum culling is off.
  geometry.computeBoundingSphere();
  geometry.index.onUpload(releaseArray);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    }),
  );
  // The vertices travel in the shader, including beyond the far plane.
  mesh.frustumCulled = false;
  mesh.renderOrder = additive ? 3 : 2;
  return mesh;
}

// A continuous ribbon of dated positions and a quad for the hot core. Project
// the tangent too, so an end-on view foreshortens the trail to a point.
function light(path, color, radius, trail, angularRadius) {
  const count = 4 + 2 * (TRAIL_STEPS + 1);
  const geometry = new THREE.BufferGeometry();
  const centres = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const tangent = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const uv = new THREE.BufferAttribute(new Float32Array(count * 2), 2);
  const indices = [0, 1, 2, 2, 1, 3];
  for (let i = 0; i < count; i += 2) {
    const v = i < 4 ? i - 1 : 2 + (i - 4) / (2 * TRAIL_STEPS);
    uv.setXY(i, -1, v);
    uv.setXY(i + 1, 1, v);
    if (i >= 6) indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position', centres);
  geometry.setAttribute('tangentPath', tangent);
  geometry.setAttribute('uv', uv);
  const uniforms = {
    uTint: { value: new THREE.Color(color) },
    uRadius: { value: radius },
    uAngular: { value: angularRadius },
    uCore: { value: 1 },
    uFlash: { value: 0 },
    uTail: { value: 0 },
    uVeil: { value: 1 },
  };
  const mesh = surface(
    geometry,
    uniforms,
    /* glsl */ `
    attribute vec3 tangentPath;
    uniform float uRadius, uAngular, uFlash;
    varying vec2 vUv;
    varying float vAir;
    void main(){
      vec3 eye = (modelViewMatrix * vec4(position,1.)).xyz;
      float distanceToEye = length(eye);
      float size = uRadius + uAngular * distanceToEye;
      // A grazing ray passes through more haze. Keep the source visible at range.
      vAir = mix(.42, 1., smoothstep(-.04,.3,(position.y-cameraPosition.y) / max(distanceToEye,.001)));
      vUv = uv;
      if (uv.y < 1.5) {
        eye.xy += uv * size * (6. + 11. * uFlash);
      } else {
        vec3 along = mat3(modelViewMatrix) * tangentPath;
        vec2 across = vec2(-along.y, along.x) * eye.z - vec2(-eye.y,eye.x) * along.z;
        eye.xy += across / max(length(across), .0001) * uv.x * size * (1.8 + uv.y-2.);
      }
      gl_Position = projectionMatrix * vec4(eye, 1.);
      gl_Position.z = min(gl_Position.z, gl_Position.w);
    }`,
    /* glsl */ `
    uniform vec3 uTint;
    uniform float uCore, uTail, uVeil;
    varying vec2 vUv;
    varying float vAir;
    void main(){
      float r = length(vUv);
      float aa = min(.1, fwidth(r));
      float core = 1. - smoothstep(.11-aa,.16+aa,r);
      float halo = exp(-5.*r) * (1.-smoothstep(.7,1.,r));
      float tail = pow(1.-smoothstep(0.,1.,abs(vUv.x)),2.) * pow(max(0.,3.-vUv.y),2.) * uTail;
      vec3 light = vUv.y < 1.5 ? (vec3(core) + uTint * halo)*uCore : uTint * tail * .62;
      gl_FragColor = vec4(light, uVeil * vAir);
      #include <colorspace_fragment>
    }`,
    true,
  );
  const place = new THREE.Vector3(),
    previous = new THREE.Vector3();
  function update(time, veil) {
    const age = time - path.impact;
    mesh.visible = age < Math.max(FLASH_SECONDS, trail);
    if (!mesh.visible) return;
    const flash = sstep(FLASH_SECONDS, 0, age);
    uniforms.uCore.value = flash;
    uniforms.uFlash.value = age >= 0 ? flash : 0;
    uniforms.uVeil.value = veil;
    uniforms.uTail.value = trail > 0 ? sstep(trail, 0, age) : 0;
    const head = Math.min(path.impact, time);
    path.positionAt(head, place);
    for (let i = 0; i < 4; i++) centres.setXYZ(i, place.x, place.y, place.z);
    // Only the still luminous portion remains after contact.
    geometry.setDrawRange(flash ? 0 : 6, (flash ? 6 : 0) + (uniforms.uTail.value ? TRAIL_STEPS * 6 : 0));
    for (let i = 4; uniforms.uTail.value && i < count; i += 2) {
      previous.copy(place);
      path.positionAt(head - ((i - 4) / (2 * TRAIL_STEPS)) * Math.min(head - path.start, trail - Math.max(0, age)), place);
      centres.setXYZ(i, place.x, place.y, place.z);
      centres.setXYZ(i + 1, place.x, place.y, place.z);
      if (i === 4) continue;
      previous.sub(place);
      for (let j = i === 6 ? 4 : i; j <= i + 1; j++) tangent.setXYZ(j, previous.x, previous.y, previous.z);
    }
    centres.needsUpdate = tangent.needsUpdate = true;
  }
  return { mesh, update };
}

// Bake the burst once. GPU instances evaluate their own flight at the requested
// age, without writing into the world's live, forward-only particle pools.
function spray(path, seed, size, speed) {
  const drops = 288,
    count = drops + drops / 3;
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  const initial = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const velocity = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const spawn = {};
  let i = 0,
    lifetime = 0;
  function put() {
    // The shared writer reuses its spawn record. Reset the drop flag after
    // each emission, as the live pool does, so mist cannot inherit it.
    const drop = spawn.e2 < 0;
    spawn.e2 = 0;
    initial.setXYZW(i, spawn.x, spawn.y, spawn.z, drop ? spawn.size : -spawn.size);
    velocity.setXYZW(i, spawn.vx, spawn.vy, spawn.vz, spawn.grav);
    lifetime = Math.max(lifetime, drop ? (2 * spawn.vy) / -spawn.grav : 2.5);
    i++;
  }
  createWaterBursts({ spawn, put, pools: { alpha: {} }, random: mulberry32(seed) }).spraySplash(0, 0, 0, drops, size, speed);
  geometry.setAttribute('initial', initial);
  geometry.setAttribute('velocity', velocity);
  geometry.instanceCount = count;
  const age = { value: 0 };
  const mesh = surface(
    geometry,
    { uAge: age },
    /* glsl */ `
    attribute vec4 initial, velocity;
    uniform float uAge;
    varying vec2 vUv;
    varying float vAlpha;
    void main(){
      bool mist = initial.w < 0.;
      float t = uAge;
      vec3 centre = initial.xyz + velocity.xyz*t;
      centre.y += .5 * velocity.w*t*t;
      vec4 eye = modelViewMatrix * vec4(centre,1.);
      vec3 movement = mat3(modelViewMatrix) * (velocity.xyz + vec3(0.,velocity.w*t,0.));
      vec2 along = normalize(movement.xy + vec2(.0001));
      float width = abs(initial.w) * (mist ? .65+t*.29 : .36);
      float lengthwise = mist ? width : width + length(movement.xy)*.025;
      eye.xy += vec2(-along.y,along.x)*width*position.x + along*lengthwise*position.y;
      gl_Position = projectionMatrix * eye;
      vUv = position.xy;
      vAlpha = mist ? .11*(1.-smoothstep(.4,2.5,t)) : .94*smoothstep(0.,.5,centre.y);
    }`,
    /* glsl */ `
    varying vec2 vUv;
    varying float vAlpha;
    void main(){
      gl_FragColor=vec4(.8,.93,1., vAlpha*(1.-smoothstep(.05,1.,dot(vUv,vUv))));
      #include <colorspace_fragment>
    }`,
  );
  mesh.position.set(path.x, path.level, path.z);
  return { mesh, age, lifetime };
}

function wave(path) {
  // A narrow strip follows the front instead of shading the entire sea.
  const geometry = new THREE.PlaneGeometry(2, 2, 192, 24);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const offset = pos.getY(i);
    pos.setZ(i, crestProfile(offset));
  }
  geometry.deleteAttribute('normal');
  geometry.deleteAttribute('uv');
  const radius = { value: 0 },
    height = { value: 0 };
  const mesh = surface(
    geometry,
    { uRadius: radius, uHeight: height, uWidth: { value: path.width } },
    /* glsl */ `
    uniform float uRadius,uHeight,uWidth;
    varying vec2 vSurface;
    varying float vPeak, vFade;
    void main(){
      float a = position.x * 3.14159265;
      vec2 radial = vec2(cos(a),sin(a));
      vSurface = radial * max(0.,uRadius+position.y*uWidth);
      vPeak = position.z;
      vFade = smoothstep(0.,.22,uHeight);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(vSurface.x,uHeight*vPeak,vSurface.y,1.);
    }`,
    /* glsl */ `
    varying vec2 vSurface;
    varying float vPeak, vFade;
    ${FOAM_GLSL}
    void main(){
      vec2 p = vSurface;
      float pixel = length(fwidth(p));
      // Water already rough at the passing crest breaks first. Fade each
      // scale towards its mean before its holes are smaller than a pixel.
      float swell = (seaNoise(p*.13)-.5) * (1.-smoothstep(1.,3.,pixel));
      float churn = (seaNoise(p*.51+2.7*swell)-.5) * (1.-smoothstep(.25,.95,pixel));
      float lace = (seaNoise(p*2.4+3.*churn)-.5) * (1.-smoothstep(.06,.2,pixel));
      float breaking = vPeak + .52*swell + .44*churn + .28*lace;
      float foam = smoothstep(.67,1.09,breaking) * (.84 + .3*churn);
      vec3 water = mix(vec3(.018,.12,.16),vec3(.09,.28,.31),vPeak);
      gl_FragColor = vec4(mix(water,vec3(.76,.89,.94),foam),vFade*smoothstep(0.,.7,vPeak)*.94);
      #include <colorspace_fragment>
    }`,
  );
  mesh.position.set(path.x, path.level, path.z);
  mesh.renderOrder = 1;
  return { mesh, radius, height };
}

/**
 * Add one seekable strike under an untransformed parent. Call update with
 * absolute seconds, optionally passing cloud transmission (0–1). Depth-writing
 * terrain, roofs and water mask the light. Use path.liftAt for nearby vessels.
 * The return value of update is a relative light intensity for an existing
 * scene light. It is zero when inactive. Dispose on exit to release the meshes.
 *
 * @example
 * const path = createImpactPath({impact: 8, speed: 20});
 * const strike = createSkyImpact({path, parent: scene});
 * strike.update(path.impact); // seek straight to contact
 * strike.update(path.arrivalAt(path.x + 40, path.z)); // crest 40 metres out
 * strike.dispose();
 *
 * @param {object} [options]
 * @param {ReturnType<typeof createImpactPath>} [options.path] World flight and wave timing.
 * @param {THREE.Object3D} [options.parent] Scene or world group.
 * @param {THREE.ColorRepresentation} [options.color] Halo and trail tint.
 * @param {number} [options.radius=2] Core radius in metres.
 * @param {number} [options.angularRadius=0.003] Additional angular radius in radians.
 * @param {number} [options.trail=0.65] Seconds of luminous wake, or zero for none.
 * @param {number} [options.seed=1] Spray seed.
 * @param {number} [options.size=9] Width of the splash in metres.
 * @param {number} [options.speed=19] Spray launch speed in metres per second.
 */
export function createSkyImpact({
  path = createImpactPath(),
  parent,
  color = 0xff9342,
  radius = 2,
  angularRadius = 0.003,
  trail = 0.65,
  seed = 1,
  size = 9,
  speed = 19,
} = {}) {
  if (
    ![radius, angularRadius, trail, size, speed].every(Number.isFinite) ||
    radius <= 0 ||
    angularRadius < 0 ||
    trail < 0 ||
    size <= 0 ||
    speed <= 0
  )
    throw new RangeError('Invalid strike dimensions');
  const source = light(path, color, radius, trail, angularRadius);
  const plume = spray(path, seed, size, speed);
  const front = wave(path);
  const group = new THREE.Group();
  group.add(source.mesh, plume.mesh, front.mesh);
  group.visible = false;
  parent?.add(group);
  const end = Math.max(path.end, path.launch + plume.lifetime, path.impact + Math.max(FLASH_SECONDS, trail));
  let disposed = false;

  function update(time, veil = 1) {
    if (disposed) return 0;
    group.visible = time >= path.start && time < end;
    if (!group.visible) return 0;
    source.update(time, veil);
    const age = time - path.launch;
    plume.mesh.visible = age >= 0 && age < plume.lifetime;
    plume.age.value = age;
    front.height.value = path.heightAt(time);
    front.radius.value = path.radiusAt(time);
    front.mesh.visible = front.height.value > 0;
    const since = time - path.impact;
    return veil * (since < 0 ? 0.28 * sstep(path.start, path.impact, time) : sstep(FLASH_SECONDS, 0, since));
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    group.visible = false;
    group.removeFromParent();
    for (const mesh of group.children) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    group.clear();
  }
  return { group, path, end, update, dispose };
}
