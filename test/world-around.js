/** What a world made in a test has round it: a graphics card that keeps nothing, and people without bodies. */
import * as THREE from 'three';
import { WORLD_PARTS } from '../rendering/world/world-parts.js';
import { checkOptions } from '../runtime/kinds/check-options.js';

/** A graphics card that answers every call and keeps nothing. */
export const card = () => new Proxy({}, { get: (_card, name) => (/^[A-Z]/.test(name) ? name.length : () => ({})) });

/** A renderer on that card: it knows its size and tells `onDraw` of each picture; whatever else is asked of it, it does nothing. */
export const rendererOf = (onDraw = () => {}) => {
  const sized = to => to.set(1280, 800),
    own = {
      getContext: card,
      getSize: sized,
      getDrawingBufferSize: sized,
      getPixelRatio: () => 1,
      getClearAlpha: () => 1,
      getClearColor: to => to,
      compile: scene => (scene.traverse(() => {}), new Set()), // it goes through what it is given, as three's does
      compileAsync: async scene => scene,
      render: onDraw,
      coordinateSystem: THREE.WebGLCoordinateSystem,
      capabilities: { maxTextureSize: 4096, maxTextures: 16, getMaxAnisotropy: () => 1 },
      extensions: { has: () => true, get: () => ({}) },
      properties: { get: () => ({}) },
      info: { programs: [], memory: {}, render: {}, reset() {} },
      shadowMap: {},
      xr: { enabled: false },
      domElement: { width: 1280, height: 800 },
    };
  return new Proxy(own, {
    get: (_own, name) => own[name] ?? (/^(?:get|set|reset|clear|dispose|init|copy|read)/.test(name) ? () => null : undefined),
  });
};

/** For `createWorld`'s `context`: a scene and a renderer that tells `onDraw` of each picture. */
export const contextOf = (onDraw = () => {}) => {
  const scene = new THREE.Scene(),
    worldGroup = new THREE.Group();
  scene.add(worldGroup);
  return { renderer: rendererOf(onDraw), scene, worldGroup, camera: new THREE.PerspectiveCamera(), fxScene: new THREE.Scene() };
};

/** For `createCrowds` of a world's people: tells `onCrowd` of each crowd, and makes no bodies, which take seconds. */
export const crowdsOf =
  (onCrowd = () => {}) =>
  () => ({
    addCrowd(people) {
      onCrowd(people);
      return { list: people };
    },
    batches: {
      orderWalker() {},
      walkerOrdered: () => null,
      wantLook() {},
      raiseWantedLooks() {},
      raiseWantedLook() {},
      batches: { variants: [] },
    },
    beastsAtRest() {},
    build() {},
    createUpdater: () => ({ updateCrowds() {} }),
    dispose() {},
  });

/** For `createWorld`'s `sky`: the hour and the light, without a sky to draw. */
export const skyOf = ({ hour = 9.5, dayMinutes = 33 } = {}) => {
  let passes = dayMinutes > 0;
  return {
    env: {
      ...{ day: 1, rain: 0, wet: 0, damp: 0, fill: 1, lightDir: new THREE.Vector3(0.3, 0.9, 0.3).normalize() },
      ...{ horizon: new THREE.Color(0.56, 0.71, 0.9), zenith: new THREE.Color(0.1, 0.27, 0.68) },
    },
    sun: new THREE.DirectionalLight(0xfff2dc, 3),
    skyPicture: () => new THREE.Texture(),
    lightOfSky: () => 0.42,
    ready: Promise.resolve(),
    getHour: () => hour,
    setHour: to => (hour = to),
    turnTo: to => (hour = to),
    isPassing: () => passes,
    letPass: to => (passes = to),
    update() {},
    dispose() {},
  };
};

/** What a world's options become where there is no card to draw on: checked as ever, and quick to make. */
export const withoutCard = (options, { onDraw, onCrowd } = {}) => {
  const { sky, people } = options;
  for (const part of ['sky', 'picture', 'warm', 'workers', 'context'])
    if (options[part] && typeof options[part] === 'object') checkOptions(`createWorld, ${part}`, options[part], WORLD_PARTS[part].options);
  return {
    ...options,
    context: () => contextOf(onDraw),
    sky: sky === false || typeof sky === 'function' ? sky : () => skyOf(sky),
    ...{ picture: false, warm: false, workers: false },
    ...((people ?? options.roads?.length) && {
      people: {
        ...(isRows(people) ? { [rowsAs(people)]: people } : people),
        createCrowds: Object.assign(crowdsOf(onCrowd), { looks: people?.createCrowds?.looks }),
      },
    }),
  };
};
const isRows = people => typeof people === 'number' || Array.isArray(people),
  rowsAs = people => (Array.isArray(people) ? 'list' : 'count');
