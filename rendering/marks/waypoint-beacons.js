/**
 * Waypoint beacons: pillars of coloured light standing on the places a visitor may go to, seen from afar over roofs and
 * trees. Each finds its own height: in the open it rises over what stands about it (read back by `heightProbe`) and over the
 * rim of a basin it stands in, so that it shows from outside; under a roof it is as tall as it is given. Near the eye they
 * give the place room: a beacon close by stands short, rising to its height with distance, and of those in the open near
 * the eye only a few, apart from one another on the screen, are drawn at once, the rest narrowing away until the view
 * moves (beacons far off, as from the air, are all drawn). A beacon may be given a look of its own, one that goes out
 * altogether with distance and as the eye rises over its foot, so that from the air a skyline of them reads as the town.
 *
 * ```js
 * const beacons = createWaypointBeacons({ camera, ground: () => 0, heightProbe: async () => 6, time: () => 0, night: () => 0 });
 * ```
 *
 * @level part
 * @need a pillar of light over a place the visitor may go to
 * @module
 */

import * as THREE from 'three';
import { glslFloat } from '../gpu/glsl-literal.js';

/**
 * How a beacon fades. Metres, but for the shares.
 * @typedef {object} BeaconFades
 * @property {[number, number]} near - From the eye: nothing nearer than the first, full beyond the second (from inside,
 *   looking up, a beacon would be a white wedge across the picture).
 * @property {[number, number]} foot - From its foot across the ground: nothing nearer than the first, full beyond the second.
 * @property {[number, number]} far - From the eye: over this span it thins to `farLeft`, so it never owns the skyline.
 * @property {number} farLeft - The share left beyond `far`.
 * @property {number} strength - Its brightness at full.
 * @property {number} night - The share it loses at night.
 * @property {number} [edge] - How soft its sides are: 0 is a tube with an outline, 1 a shaft of light that is brightest in its middle and has none (0 by default).
 * @property {[number, number]} [gone] - From the eye: over this span it goes out altogether (none by default).
 * @property {[number, number]} [aloft] - The eye's height over its foot: over this span it goes out altogether (none by
 *   default), so it is found on foot and not seen from the air.
 */
/** The default {@link BeaconFades}. */
export const BEACON_FADES = Object.freeze({ near: [5, 20], foot: [3, 14], far: [60, 420], farLeft: 0.85, strength: 0.7, night: 0.45 });

/**
 * How beacons near the eye make room for the place. Metres, but for the shares.
 * @typedef {object} BeaconCrowding
 * @property {number} shortHeight - How tall a beacon stands close to the eye (never taller than its own height).
 * @property {[number, number]} shortReach - From the eye to its foot: `shortHeight` tall nearer than the first, its own
 *   height beyond the second.
 * @property {number} reach - From the eye: the beacons in the open nearer than this are thinned.
 * @property {number} most - The most of those drawn at once.
 * @property {number} apart - The least distance on the screen, as a share of its height, between the feet of two drawn.
 * @property {number} fadeSeconds - How long one takes to narrow away or widen back.
 */
/** The default {@link BeaconCrowding}: tall and all drawn, as before there was any. */
export const BEACON_CROWDING = Object.freeze({
  shortHeight: Infinity,
  shortReach: [0, 1],
  reach: 0,
  most: Infinity,
  apart: 0,
  fadeSeconds: 0.6,
});

/**
 * Make waypoint beacons that share their geometry and, by colour, their materials.
 * @param {object} options
 * @param {THREE.Camera} options.camera - Whose distance chooses the next beacon to measure.
 * @param {(x: number, z: number) => number} options.ground - The ground's height, for the rim of a basin.
 * @param {(x: number, y: number, z: number, radius: number) => Promise<number>} options.heightProbe - The height of the
 *   highest thing within `radius` metres of a point.
 * @param {{ value: number }} options.time - A uniform of seconds, for the light's slow ripple.
 * @param {{ value: number }} options.night - A uniform of how dark it is (0 to 1).
 * @param {number} [options.defaultHeight] - Metres a beacon in the open stands until it is measured, and at least after.
 * @param {number} [options.upperClearance] - Metres it rises over the highest thing round it.
 * @param {number} [options.probeRadius] - Metres round its foot that are measured.
 * @param {number} [options.maxHeight] - Metres it never rises over.
 * @param {number} [options.probeDistance] - Metres from the eye within which it is measured.
 * @param {number} [options.growthRate] - How fast it eases to its height (a share a second).
 * @param {number[]} [options.rimDistances] - Metres out from its foot at which the ground is read for a basin's rim.
 * @param {number} [options.rimClearance] - Metres it rises over a basin's rim.
 * @param {number} [options.bearings] - Bearings round its foot read for the rim.
 * @param {number} [options.rimQuantile] - The share of bearings that may be lower than the rim taken.
 * @param {number} [options.widenAt] - Metres from the eye past which it widens to keep at least its width on screen.
 * @param {number} [options.footRadius] - Metres across half its foot.
 * @param {number} [options.topRadius] - Metres across half its top.
 * @param {Partial<BeaconFades>} [options.fades] - How it fades ({@link BEACON_FADES}).
 * @param {Partial<BeaconCrowding>} [options.crowding] - How beacons near the eye make room ({@link BEACON_CROWDING}).
 * @param {() => { width: number, height: number }} [options.viewport] - The picture's size, for `crowding.apart` (the
 *   camera's aspect is used where it is not given).
 * @returns {{ beacon: Function, beaconMaterial: Function, updateBeacons: (deltaSeconds: number) => void,
 *   release: (mesh: THREE.Mesh) => boolean, favour: (mesh: THREE.Mesh | null) => void }} `favour` names the beacon drawn
 *   first however crowded (the one the visitor is led to), or none.
 */
export function createWaypointBeacons({
  camera,
  ground,
  heightProbe,
  time,
  night,
  defaultHeight: HEIGHT = 22,
  upperClearance: OVER = 7,
  probeRadius: REACH = 11,
  maxHeight: TALLEST = 95,
  probeDistance: MEASURE_NEAR = 450,
  growthRate: GROW = 1.6,
  rimDistances: RIM_REACH = [90, 160, 240, 320],
  rimClearance: RIM_OVER = 18,
  bearings: AROUND = 16,
  rimQuantile: ENCLOSED = 0.25,
  widenAt: WIDEN_FROM = 70,
  footRadius: FOOT = 0.8,
  topRadius: TOP = 0.35, // metres: a foot narrower than the top reads as light falling on a spot
  fades = {},
  crowding = {},
  viewport = null,
}) {
  const fade = { ...BEACON_FADES, ...fades },
    crowd = { ...BEACON_CROWDING, ...crowding };
  const geometry = new THREE.CylinderGeometry(TOP, FOOT, 1, 14, 1, true).translate(0, 0.5, 0),
    materials = new Map(); // one material for each colour, which every beacon of that colour shares
  const beacons = [], // every beacon whose height is still to be found or reached
    standing = [], // every beacon in the open, with how far it is drawn (`shown`, 0 to 1) and where on the screen
    _from = new THREE.Vector3();
  let measuring = false,
    favoured = null;
  const short = Number.isFinite(crowd.shortHeight);

  // The shared look: bright at the foot, fading up the pillar with a slow ripple; it fades as it is walked up to (from inside,
  // looking up, it was a white wedge across the picture), thins with distance and dims at night, so it never owns the skyline.
  // `own` is a look of its own (a part of {@link BeaconFades} over the shared one), shared by every beacon given the same.
  const span = (name, value) => `(1.0 - smoothstep(${glslFloat(value[0])}, ${glslFloat(value[1])}, ${name}))`;
  function beaconMaterial(color, own = null) {
    const key = color.getHexString() + (own ? JSON.stringify(own) : '');
    if (!materials.has(key)) {
      const look = own ? { ...fade, ...own } : fade,
        out = [look.gone && span('vD', look.gone), look.aloft && span('vAloft', look.aloft)].filter(Boolean);
      materials.set(
        key,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          fog: false,
          uniforms: { uCol: { value: color.clone() }, uTime: time, uNight: night },
          // vAxis: how far the viewer stands from the pillar's foot, on the ground; vAloft: how high over it
          // near the eye it stands only so tall (its own height is its y scale), rising to that height with distance
          vertexShader: /* glsl */ `varying vec2 vUv; varying float vD, vAxis, vAloft; varying vec3 vOut, vEye;
        void main(){ vUv = uv; vOut = normalMatrix * normal; float y = position.y;${
          short
            ? `
          float tall = max(length(modelMatrix[1].xyz), 1e-3), eye = distance(cameraPosition, modelMatrix[3].xyz);
          y *= min(tall, mix(${glslFloat(crowd.shortHeight)}, tall, smoothstep(${glslFloat(crowd.shortReach[0])}, ${glslFloat(crowd.shortReach[1])}, eye))) / tall;`
            : ''
        }
          float wide = max(1.0, length((modelViewMatrix * vec4(0.0, y, 0.0, 1.0)).xyz) / ${WIDEN_FROM.toFixed(1)});
          vec4 mv = modelViewMatrix * vec4(position.x * wide, y, position.z * wide, 1.0); vD = length(mv.xyz); vEye = -mv.xyz;
          vAxis = distance(cameraPosition.xz, modelMatrix[3].xz); vAloft = cameraPosition.y - modelMatrix[3].y;
          gl_Position = projectionMatrix * mv; }`,
          fragmentShader: /* glsl */ `uniform vec3 uCol; uniform float uTime, uNight; varying vec2 vUv; varying float vD, vAxis, vAloft; varying vec3 vOut, vEye;
        void main(){ float a = pow(1.0 - vUv.y, 1.25) * (0.55 + 0.45 * sin(vUv.y * 16.0 - uTime * 2.6 + vUv.x * 6.283));
          a *= smoothstep(${glslFloat(look.near[0])}, ${glslFloat(look.near[1])}, vD) * smoothstep(${glslFloat(look.foot[0])}, ${glslFloat(look.foot[1])}, vAxis) * mix(1.0, ${glslFloat(look.farLeft)}, smoothstep(${glslFloat(look.far[0])}, ${glslFloat(look.far[1])}, vD)) * ${glslFloat(look.strength)} * (1.0 - ${glslFloat(look.night)} * uNight)${out.map(o => ` * ${o}`).join('')};
${look.edge ? `          a *= mix(1.0, pow(abs(dot(normalize(vOut), normalize(vEye))), 1.6), ${glslFloat(look.edge)});\n` : ''}          gl_FragColor = vec4(uCol * a, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
        }),
      );
    }
    return materials.get(key);
  }

  // A beacon of `color` (a THREE.Color, its parts may pass 1) with its foot at the origin of its parent. Under a roof it is
  // `under` metres tall and stays so; under the open sky, where its foot stands at (x, y, z) in the world, it finds its height.
  // `own` is a look of its own, as for `beaconMaterial`.
  function beacon(color, under = null, own = null) {
    const mesh = new THREE.Mesh(geometry, beaconMaterial(color, own));
    mesh.scale.y = under ?? HEIGHT;
    if (under === null) {
      const goneMax = (own?.gone ?? fade.gone)?.[1] ?? Infinity,
        aloftMax = (own?.aloft ?? fade.aloft)?.[1] ?? Infinity;
      beacons.push({ mesh, want: HEIGHT, found: false, rim: -1 });
      standing.push({
        mesh,
        shown: 1,
        distance: Infinity,
        x: 0,
        y: 0,
        onScreen: false,
        room: true,
        goneMax,
        aloftMax,
        farOut: false,
        hidden: false,
      });
    }
    return mesh;
  }

  // Each frame: finds the height of the nearest beacon not yet measured within reach, and eases every beacon to its height.
  const _rims = new Float32Array(AROUND);
  // How high the ground stands round (x, z) on nearly every side, in metres over y; 0 where it is open on a side or more.
  function enclosedRise(x, y, z) {
    for (let i = 0; i < AROUND; i++) {
      const sampleAngle = (i / AROUND) * Math.PI * 2;
      let top = -Infinity;
      for (let j = 0; j < RIM_REACH.length; j++)
        top = Math.max(top, ground(x + Math.cos(sampleAngle) * RIM_REACH[j], z + Math.sin(sampleAngle) * RIM_REACH[j]));
      _rims[i] = top - y;
    }
    _rims.sort();
    return Math.max(0, _rims[Math.floor(AROUND * ENCLOSED)]);
  }
  // The rise over a pit's rim needs only the ground, so it is found for every beacon however far, one a frame, before the
  // visitor is near enough for the rest of its height to be measured: a beacon in an enclosed basin stands over the rim from afar.
  function findRim() {
    for (let i = 0; i < beacons.length; i++) {
      const beacon = beacons[i];
      if (beacon.rim >= 0 || !beacon.mesh.parent || !isShown(beacon.mesh.parent)) continue;
      beacon.mesh.getWorldPosition(_from);
      const rim = enclosedRise(_from.x, _from.y, _from.z);
      beacon.rim = rim > 0 ? Math.min(TALLEST, rim + RIM_OVER) : 0;
      beacon.want = Math.max(beacon.want, beacon.rim);
      return;
    }
  }
  // Of the beacons in the open near the eye, only `crowd.most` are drawn, each `crowd.apart` from the others on the screen: the
  // favoured one first, then the nearest. The rest narrow away (their width scaled down) and widen back once there is room.
  // Beacons faded out to zero by crowding, `gone` or `aloft` are hidden from the renderer so they submit no draw call.
  const near = []; // the shown beacons within reach, in rank: a handful, put in order as they are found
  const _screen = new THREE.Vector3();
  function makeRoom(deltaSeconds) {
    near.length = 0;
    const crowding = crowd.reach > 0,
      size = crowding ? viewport?.() : null,
      aspect = size ? size.width / size.height : camera.aspect || 1;
    for (let i = 0; i < standing.length; i++) {
      const beacon = standing[i];
      beacon.distance = Infinity;
      beacon.farOut = false;
      if (!beacon.mesh.parent || (!beacon.hidden && !beacon.mesh.visible) || !isShown(beacon.mesh.parent)) continue;
      _from.setFromMatrixPosition(beacon.mesh.matrixWorld); // as last drawn: the renderer keeps it
      const distance = _from.distanceTo(camera.position);
      if (distance >= beacon.goneMax || camera.position.y - _from.y >= beacon.aloftMax) {
        beacon.farOut = true;
        if (!beacon.hidden) {
          beacon.mesh.visible = false;
          beacon.hidden = true;
        }
        continue;
      }
      if (!crowding) {
        if (beacon.hidden) {
          beacon.mesh.visible = true;
          beacon.hidden = false;
        }
        continue;
      }
      if (distance >= crowd.reach) continue;
      beacon.distance = distance;
      _screen.copy(_from).project(camera);
      beacon.onScreen = _screen.z < 1 && Math.abs(_screen.x) < 1.2 && Math.abs(_screen.y) < 1.2;
      beacon.x = _screen.x * aspect * 0.5; // in screen heights
      beacon.y = _screen.y * 0.5;
      let j = near.length;
      near.push(beacon);
      for (; j > 0 && rank(near[j - 1]) > rank(beacon); j--) near[j] = near[j - 1];
      near[j] = beacon;
    }
    if (!crowding) return;
    let drawn = 0;
    const apart = crowd.apart * crowd.apart;
    for (let i = 0; i < near.length; i++) {
      const beacon = near[i];
      let room = beacon.mesh === favoured || !beacon.onScreen || drawn < crowd.most;
      for (let j = 0; j < i && room && beacon.mesh !== favoured && beacon.onScreen; j++) {
        const o = near[j];
        // pillars rise up the screen, so two one over the other crowd each other more than two side by side
        if (o.onScreen && o.room && (o.x - beacon.x) ** 2 + ((o.y - beacon.y) * 0.5) ** 2 < apart) room = false;
      }
      beacon.room = room;
      if (room && beacon.onScreen) drawn++;
    }
    const step = deltaSeconds / Math.max(crowd.fadeSeconds, 1e-3);
    for (let i = 0; i < standing.length; i++) {
      const beacon = standing[i];
      if (beacon.farOut || !beacon.mesh.parent || (!beacon.hidden && !beacon.mesh.visible) || !isShown(beacon.mesh.parent)) continue;
      const target = beacon.distance === Infinity || beacon.room ? 1 : 0;
      if (beacon.shown !== target) {
        beacon.shown = target > beacon.shown ? Math.min(1, beacon.shown + step) : Math.max(0, beacon.shown - step);
        beacon.mesh.scale.x = beacon.mesh.scale.z = beacon.shown;
      }
      const draw = beacon.shown > 0;
      if (draw && beacon.hidden) {
        beacon.mesh.visible = true;
        beacon.hidden = false;
      } else if (!draw && !beacon.hidden) {
        beacon.mesh.visible = false;
        beacon.hidden = true;
      }
    }
  }
  // The favoured beacon before all, then by distance from the eye; one drawn keeps its place until one hidden is well nearer,
  // so two at much the same distance do not take turns as the eye moves.
  const rank = s => (s.mesh === favoured ? -1 : s.distance * (s.room ? 0.85 : 1));

  function updateBeacons(deltaSeconds) {
    makeRoom(deltaSeconds);
    findRim();
    let next = null,
      best = MEASURE_NEAR * MEASURE_NEAR;
    for (let i = beacons.length - 1; i >= 0; i--) {
      const beacon = beacons[i],
        mesh = beacon.mesh;
      if (beacon.found) {
        mesh.scale.y += (beacon.want - mesh.scale.y) * Math.min(1, GROW * deltaSeconds);
        if (Math.abs(beacon.want - mesh.scale.y) < 0.05) {
          mesh.scale.y = beacon.want;
          beacons[i] = beacons[beacons.length - 1];
          beacons.pop();
        }
        continue;
      }
      if (beacon.want > mesh.scale.y) mesh.scale.y += (beacon.want - mesh.scale.y) * Math.min(1, GROW * deltaSeconds); // up to its rim's height meanwhile
      if (measuring || !mesh.parent || !isShown(mesh)) continue;
      mesh.getWorldPosition(_from);
      const distanceSquared = _from.distanceToSquared(camera.position);
      if (distanceSquared < best) {
        best = distanceSquared;
        next = beacon;
      }
    }
    if (!next) return;
    measuring = true;
    next.mesh.getWorldPosition(_from);
    const { x, y, z } = _from;
    heightProbe(x, y, z, REACH)
      .then(top => {
        next.want = Math.min(TALLEST, Math.max(HEIGHT, top - y + OVER, next.rim));
        next.found = true;
      })
      .catch(() => (next.found = true)) // a page that cannot read the picture back keeps the beacons at their own height
      .finally(() => (measuring = false));
  }

  // Forgets a beacon in the open sky whose place is let go: it is measured no more, and nothing here holds its mesh. One
  // under a roof was never kept. Returns whether there was one.
  function release(mesh) {
    if (favoured === mesh) favoured = null;
    let held = false;
    for (const list of [standing, beacons])
      for (let i = list.length - 1; i >= 0; i--)
        if (list[i].mesh === mesh) {
          if (list[i].hidden) mesh.visible = true;
          list[i] = list[list.length - 1];
          list.pop();
          held = true;
        }
    return held;
  }

  // Names the beacon drawn first however crowded the view (the one the visitor is led to), or none.
  function favour(mesh) {
    favoured = mesh;
  }

  return { beacon, beaconMaterial, updateBeacons, release, favour };
}

// Whether a mesh and all that holds it are shown
function isShown(object) {
  for (; object; object = object.parent) if (!object.visible) return false;
  return true;
}
