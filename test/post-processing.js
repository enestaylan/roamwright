import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { createPostProcessing } from 'roamwright/rendering/picture/post.js';
import { coversBed } from 'roamwright/rendering/picture/water-cover.js';
import { LOW_LIGHT_REFLECTANCE } from 'roamwright/rendering/materials/low-light.js';

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function pixel(gl, x, y) {
  const rgba = new Uint8Array(4);
  gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
  return rgba;
}

function checkMaterialResponse(renderer, camera) {
  const scene = new THREE.Scene();
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader:
      LOW_LIGHT_REFLECTANCE +
      `
      void main() {
        vec3 dye = vec3(0.8, 0.04, 0.015);
        if (gl_FragCoord.x < 40.0) gl_FragColor = vec4(lowLightReflectance(dye, 0.0), 1.0);
        else if (gl_FragCoord.x < 80.0) gl_FragColor = vec4(lowLightReflectance(dye, 1.0), 1.0);
        else if (gl_FragCoord.x < 120.0) gl_FragColor = vec4(diffuseTextileBounce(dye, vec3(0.0), 0.6), 1.0);
        else gl_FragColor = vec4(diffuseTextileBounce(dye, vec3(0.2, 0.6, 0.7), 0.6), 1.0);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);
  renderer.render(scene, camera);
  const gl = renderer.getContext();
  const day = pixel(gl, 20, 24),
    night = pixel(gl, 60, 24),
    unlit = pixel(gl, 100, 24),
    bounced = pixel(gl, 140, 24);
  check(day[0] > 190 && day[1] < 20, 'Zero adaptation changed the albedo');
  check(night[0] === night[1] && night[1] === night[2] && night[1] > 45 && night[1] < 57, 'Adapted color lost its luminance');
  check(unlit[0] === 0 && unlit[1] === 0 && unlit[2] === 0, 'Fabric glowed without light');
  check(bounced[1] > 35 && bounced[2] > 40, 'Fabric did not scatter the local light');
  quad.geometry.dispose();
  material.dispose();
}

function checkContactResponse(renderer, camera, scene, pipeline, render, setStrength) {
  const { post } = pipeline;
  const material = new THREE.MeshBasicMaterial({ color: 0x777777 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), material);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1;
  scene.add(floor);
  camera.position.set(2.9, 1.7, 5);
  camera.lookAt(0, -0.5, 0);
  pipeline.setPost(true, 0, false);
  post.scale = 1;
  pipeline.sizePost(160, 96);

  const copyScene = new THREE.Scene();
  const copyMaterial = new THREE.ShaderMaterial({
    uniforms: { map: { value: post.aoRT.texture } },
    vertexShader: 'varying vec2 uv0; void main() { uv0 = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D map; varying vec2 uv0; void main() { gl_FragColor = vec4(vec3(texture2D(map, uv0).r), 1.0); }',
    depthTest: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copyMaterial);
  quad.frustumCulled = false;
  copyScene.add(quad);
  const target = new THREE.WebGLRenderTarget(post.aoRT.width, post.aoRT.height);
  function sample(strength) {
    setStrength(strength);
    render();
    const draws = renderer.info.render.calls;
    renderer.setRenderTarget(target);
    renderer.render(copyScene, camera);
    const pixels = new Uint8Array(target.width * target.height * 4);
    renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels);
    renderer.setRenderTarget(null);
    return { draws, pixels };
  }
  const baseline = sample(0);
  const contact = sample(1.5);
  check(baseline.draws === contact.draws, 'Close ambient occlusion added a draw');
  let darkened = 0;
  for (let i = 0; i < baseline.pixels.length; i += 4) {
    const delta = baseline.pixels[i] - contact.pixels[i];
    check(delta >= 0, 'Close ambient occlusion brightened the scene');
    if (delta > 2) darkened++;
  }
  check(darkened > 8 && darkened < target.width * target.height * 0.3, 'Contact did not stay local to corners');
  // Clear water a metre over the floor hides none of it, and none of the floor's dark corner may lie on the water's face.
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    coversBed(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.1, depthWrite: false })),
  );
  water.rotation.x = -Math.PI / 2;
  scene.add(water);
  const drowned = sample(1.5);
  let under = 0;
  for (let i = 0; i < Math.floor(target.height * 0.4) * target.width * 4; i += 4)
    if (baseline.pixels[i] - contact.pixels[i] > 8) under = Math.max(under, 255 - drowned.pixels[i]);
  check(under < 3, `The bed's contact lies on the water's face (${under} of 255)`);
  scene.remove(water);
  const dry = sample(1.5);
  check(
    dry.pixels.every((value, i) => value === contact.pixels[i]),
    'Water taken away still kept the contact off',
  );
  water.geometry.dispose();
  water.material.dispose();
  scene.remove(floor);
  floor.geometry.dispose();
  // Look squarely at a slab. Moving the same thin rails off it should remove the streaks between them.
  camera.position.set(10, 0, 5);
  camera.lookAt(10, 0, 0);
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), material),
    blade = new THREE.BoxGeometry(0.065, 5, 0.07),
    rails = new THREE.Group();
  slab.position.x = rails.position.x = 10;
  for (const x of [-0.9, 0, 0.9]) {
    const bar = new THREE.Mesh(blade, material);
    bar.position.x = x;
    rails.add(bar);
  }
  scene.add(slab);
  const bare = sample(1.5).pixels;
  scene.add(rails);
  function streak(height) {
    rails.position.z = height;
    const shaded = sample(1.5).pixels;
    let most = 0;
    for (let y = 8; y < target.height - 8; y++)
      for (const x of [3, 4, 5, 6, 7]) {
        const i = (y * target.width + target.width / 2 + x) * 4;
        most = Math.max(most, bare[i] - shaded[i]);
      }
    return most;
  }
  const joined = streak(0.035),
    suspended = streak(0.4);
  check(joined > 5 && suspended <= 2, `Shade beside rails out of 255, joined ${joined}, suspended ${suspended}`);
  scene.remove(rails, slab);
  slab.geometry.dispose();
  blade.dispose();
  material.dispose();
  quad.geometry.dispose();
  copyMaterial.dispose();
  target.dispose();
  return { darkened, joined, suspended };
}

// How far a patch's pixels stray from their neighbours along the way in which its shade should not change ([1, 0] along a row,
// [0, 1] up a column), 0 to 255, and the patch's mean: a net strays, a soft gradient across that way does not.
function patchSpread(rgba, width, height, [cx, cy], [rw, rh], [dx, dy]) {
  const x0 = Math.floor((cx - rw / 2) * width),
    x1 = Math.ceil((cx + rw / 2) * width),
    y0 = Math.floor((cy - rh / 2) * height),
    y1 = Math.ceil((cy + rh / 2) * height);
  const at = (x, y) => {
    const i = ((height - 1 - y) * width + x) * 4;
    return 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
  };
  let strays = 0,
    total = 0,
    n = 0;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const near = (at(x - 2 * dx, y - 2 * dy) + at(x - dx, y - dy) + at(x + dx, y + dy) + at(x + 2 * dx, y + 2 * dy)) / 4;
      strays += (at(x, y) - near) ** 2;
      total += at(x, y);
      n++;
    }
  return { spread: Math.sqrt(strays / n), mean: total / n };
}

function checkSmoothShadedSurfaces(renderer) {
  const width = 320,
    height = 192;
  renderer.setSize(width, height, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.08, 0.09, 0.11);
  // Directional light behind the shapes so their front surfaces stand in shade, lit only by hemisphere fill.
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(0.3, 1.8, -3.0);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xaab8cc, 0x484038, 1.1));
  const matte = new THREE.MeshStandardMaterial({ color: 0xc8a488, roughness: 0.85, metalness: 0 });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.36, 48, 32), matte);
  sphere.position.set(-0.46, 0.36, 0);
  const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.44, 6, 10), matte);
  capsule.position.set(0.4, 0.5, 0);
  // The sphere rests on the floor, and a pillar stands beside the capsule as a body does beside its arm: both are half in shade,
  // where taps that nothing smooths paint a net.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), matte);
  floor.rotation.x = -Math.PI / 2;
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.5), matte);
  backdrop.position.set(0, 1.25, -0.6);
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.4, 0.3), matte);
  pillar.position.set(0.76, 0.7, 0.1);
  scene.add(sphere, capsule, floor, backdrop, pillar);

  const camera = new THREE.PerspectiveCamera(38, width / height, 0.2, 100);
  camera.position.set(0, 0.62, 2.8);
  camera.lookAt(0, 0.5, 0);
  camera.updateMatrixWorld();

  const fxScene = new THREE.Scene();
  const skyMask = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { tDepth: { value: null }, uPx: { value: new THREE.Vector2() } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
    }),
  );
  let frame = 0;
  const pipeline = createPostProcessing({
    renderer,
    scene,
    camera,
    fxScene,
    skyMask,
    getFrame: () => ++frame,
    contactRadius: 0.32,
    contactStrength: () => 1.4,
    createComposer: target => new EffectComposer(renderer, target),
  });
  const { post } = pipeline;
  pipeline.setPost(true, 0, false);
  post.scale = 1;
  pipeline.sizePost(width, height);
  post.final.uniforms.uAO.value = 1;
  post.final.uniforms.uAspect.value = camera.aspect;
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  post.final.uniforms.uTan.value.set(tan * camera.aspect, tan);
  post.composer.render(1 / 60);

  const copyScene = new THREE.Scene();
  const copyMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: post.aoRT.texture } },
    vertexShader: 'varying vec2 uv0; void main() { uv0 = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D map; varying vec2 uv0; void main() { gl_FragColor = vec4(vec3(texture2D(map, uv0).r), 1.0); }',
    depthTest: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copyMat);
  quad.frustumCulled = false;
  copyScene.add(quad);
  const aoReadRT = new THREE.WebGLRenderTarget(post.aoRT.width, post.aoRT.height);
  renderer.setRenderTarget(aoReadRT);
  renderer.render(copyScene, post.aoCam);
  const aoPixels = new Uint8Array(aoReadRT.width * aoReadRT.height * 4);
  renderer.readRenderTargetPixels(aoReadRT, 0, 0, aoReadRT.width, aoReadRT.height, aoPixels);
  renderer.setRenderTarget(null);

  const gl = renderer.getContext();
  const screenPixels = new Uint8Array(width * height * 4);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, screenPixels);

  const proj = pos => {
    const p = pos.clone().project(camera);
    return [p.x * 0.5 + 0.5, 0.5 - p.y * 0.5];
  };
  // the sphere's under side along its rows, and the side of the capsule that faces the pillar up its columns
  const sphereAt = [proj(new THREE.Vector3(-0.46, 0.14, 0.28)), [0.06, 0.03], [1, 0]],
    capsuleAt = [proj(new THREE.Vector3(0.49, 0.5, 0.13)), [0.006, 0.12], [0, 1]];
  const sphereAO = patchSpread(aoPixels, aoReadRT.width, aoReadRT.height, ...sphereAt),
    capsuleAO = patchSpread(aoPixels, aoReadRT.width, aoReadRT.height, ...capsuleAt),
    sphereLum = patchSpread(screenPixels, width, height, ...sphereAt),
    capsuleLum = patchSpread(screenPixels, width, height, ...capsuleAt);
  for (const [name, ao, lum] of [
    ['sphere', sphereAO, sphereLum],
    ['capsule', capsuleAO, capsuleLum],
  ]) {
    check(ao.mean > 40 && ao.mean < 225, `The ${name} is not in half shade, so no net could show (${ao.mean.toFixed(0)}/255)`);
    check(ao.spread < 6, `The ${name} carries a pattern in its shade (${ao.spread.toFixed(2)} of 255)`);
    check(lum.spread < 1, `The ${name} carries a pattern in the picture (${lum.spread.toFixed(2)} of 255)`);
  }

  // Verify the floor-wall crease right behind the shapes still darkens substantially.
  const pCrease = proj(new THREE.Vector3(0, 0.03, -0.58));
  const cx = Math.round(pCrease[0] * aoReadRT.width),
    cy = aoReadRT.height - 1 - Math.round(pCrease[1] * aoReadRT.height);
  const creaseAO = aoPixels[(cy * aoReadRT.width + cx) * 4];
  check(creaseAO < 175, `Floor-wall corner lost contact darkening (ao=${creaseAO}/255)`);

  pipeline.setPost(false, 0, false);
  for (const pass of post.composer.passes) pass.dispose();
  post.composer.dispose();
  post.sceneRT.dispose();
  post.aoRT.dispose();
  post.aoBlurRT.dispose();
  post.rayRT.dispose();
  post.maskRT.dispose();
  pipeline.depthOfField.dof.target.dispose();
  sphere.geometry.dispose();
  capsule.geometry.dispose();
  floor.geometry.dispose();
  backdrop.geometry.dispose();
  pillar.geometry.dispose();
  matte.dispose();
  skyMask.geometry.dispose();
  skyMask.material.dispose();
  quad.geometry.dispose();
  copyMat.dispose();
  aoReadRT.dispose();
  const told = ({ mean, spread }, lum) => `shade ${mean.toFixed(0)} spread ${spread.toFixed(2)}, in the picture ${lum.spread.toFixed(2)}`;
  return `sphere ${told(sphereAO, sphereLum)}; capsule ${told(capsuleAO, capsuleLum)}; corner ${creaseAO}`;
}

// Wires thinner than a pixel before a still lens: some of the lens's steps miss them. How many
// dots of sixteen frames jump by twelve steps of 255 or more, which the eye sees as flicker; a soft change of a few steps it does not.
function restlessness(renderer, taa) {
  const width = 160,
    height = 96,
    camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100),
    scene = new THREE.Scene(),
    wire = new THREE.BoxGeometry(0.004, 6, 0.004),
    dark = new THREE.MeshBasicMaterial({ color: 0x050505 });
  scene.background = new THREE.Color(0.5, 0.5, 0.5);
  for (let i = 0; i < 12; i++) {
    const mesh = new THREE.Mesh(wire, dark);
    mesh.position.set(i * 0.4 - 2.2, 0, -4);
    mesh.rotation.z = 0.04 + i * 0.09;
    scene.add(mesh);
  }
  const skyMask = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial());
  skyMask.material.uniforms = { tDepth: { value: null }, uPx: { value: new THREE.Vector2() } };
  let clock = 0;
  const pipeline = createPostProcessing({
    renderer,
    scene,
    camera,
    fxScene: new THREE.Scene(),
    skyMask,
    getFrame: () => clock,
    taa: { now: () => (clock += 16), ...taa },
    createComposer: target => new EffectComposer(renderer, target),
  });
  pipeline.setPost(true, 0, true);
  pipeline.post.scale = 1;
  pipeline.sizePost(width, height);
  pipeline.post.final.uniforms.uAO.value = 0;
  const gl = renderer.getContext(),
    shot = () => {
      const rgba = new Uint8Array(width * height * 4);
      pipeline.post.composer.render(1 / 60);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
      return rgba;
    };
  for (let i = 0; i < 40; i++) shot();
  let last = shot(),
    jumps = 0;
  for (let i = 0; i < 16; i++) {
    const next = shot();
    for (let k = 1; k < next.length; k += 4) if (Math.abs(next[k] - last[k]) >= 12) jumps++;
    last = next;
  }
  pipeline.setPost(false);
  wire.dispose();
  dark.dispose();
  return jumps;
}

function checkThinLines(renderer) {
  const kept = restlessness(renderer, {}),
    clipped = restlessness(renderer, { thinFrames: 0 });
  check(clipped > 100, `The wires do not tell the two apart (${clipped})`);
  check(kept < clipped * 0.4, `Wires thinner than a pixel flicker: ${kept} jumps, ${clipped} where nothing keeps them`);
  return `${kept} jumps, ${clipped} where nothing keeps them`;
}

export function run(canvas) {
  const width = 160,
    height = 96;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
  renderer.setSize(width, height, false);
  renderer.info.autoReset = false;
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    throw new Error([gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)].join('\n'));
  };
  const gl = renderer.getContext();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.006, 0.012, 0.02);
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
  camera.position.z = 5;
  camera.updateMatrixWorld();
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 0.03, 0.015) })));
  const fxScene = new THREE.Scene();
  const particle = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x207fff, transparent: true }));
  particle.position.set(-2.5, 0, 0);
  fxScene.add(particle);

  const skyMask = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { tDepth: { value: null }, uPx: { value: new THREE.Vector2() } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader:
        'uniform sampler2D tDepth; uniform vec2 uPx; void main() { float d = texture2D(tDepth, gl_FragCoord.xy * uPx).r; gl_FragColor = vec4(vec3(1. - step(.9999, d)), 1.); }',
    }),
  );
  let frame = 0,
    contactStrength = 0,
    clock = 0; // milliseconds: a busy computer's pause between two frames would start the running picture afresh
  const pipeline = createPostProcessing({
    renderer,
    scene,
    camera,
    fxScene,
    skyMask,
    getFrame: () => frame,
    contactRadius: 0.3,
    contactStrength: () => contactStrength,
    taa: { now: () => (clock += 16) },
    createComposer: target => new EffectComposer(renderer, target),
  });
  const marker = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x00ff00, depthWrite: false }));
  marker.scale.setScalar(0.35);
  marker.position.z = 1.2;
  pipeline.drawnAtFullSize(marker);
  const { post, temporalAA, depthOfField, eyeAdaptation } = pipeline;
  const results = ['Three.js r' + THREE.REVISION];
  function render() {
    frame++;
    depthOfField.focusOn(4, frame);
    const previousEye = eyeAdaptation.eye.level;
    renderer.info.reset();
    post.composer.render(1 / 60);
    pipeline.drawOverlay();
    check(
      eyeAdaptation.eye.level !== previousEye && eyeAdaptation.eye.level === post.final.uniforms.tEye.value,
      'Exposure did not advance',
    );
    check(pipeline.sceneDepth.uSoft.value === (post.samples ? 0 : 1), 'Particle depth mode');
    check(depthOfField.dof.weight > 0, 'Depth of field did not engage');
    check(!gl.isContextLost() && gl.getError() === gl.NO_ERROR, 'WebGL error');
  }

  try {
    for (const [name, taa, scale, samples] of [
      ['native', false, 1, 0],
      ['TAA', true, 1, 0],
      ['TAA + upscale', true, 0.625, 0],
      ['upscale', false, 0.625, 0],
      ['restored native MSAA', false, 1, 4],
    ]) {
      pipeline.setPost(true, samples, taa);
      post.scale = scale;
      pipeline.sizePost(width, height);
      post.final.uniforms.uRay.value = 0.1;
      post.final.uniforms.uAspect.value = camera.aspect;
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      post.final.uniforms.uTan.value.set(tan * camera.aspect, tan);
      const [low, full] = pipeline.upscaleTargets();
      check(scale < 1 ? low.width === width * scale && full.width === width : !low && !full, 'Upscale target sizes');
      check(temporalAA.taaTargets().length === (taa ? 2 : 0), 'Temporal target count');
      const projection = camera.projectionMatrix.clone();
      render();
      if (taa) {
        check(temporalAA.taaUniforms.uFresh.value === 1, 'New history did not start fresh');
        const first = temporalAA.historyNow();
        render();
        check(temporalAA.historyNow() !== first && temporalAA.taaUniforms.uFresh.value === 0, 'History did not accumulate');
        check(camera.projectionMatrix.equals(projection), 'Jitter remained on the camera');
        temporalAA.dropHistory();
        render();
        check(temporalAA.taaUniforms.uFresh.value === 1, 'History survived a cut');
      }
      const center = pixel(gl, width / 2, height / 2);
      const box = pixel(gl, width / 2 + 12, height / 2);
      const background = pixel(gl, 6, 6);
      check(center[1] > center[0] + 50, name + ': overlay missing');
      check(box[0] > box[1] + 50 && box[0] > background[0] + 75, name + ': scene missing');
      results.push(name + ' passed (' + renderer.info.render.calls + ' draws, ' + renderer.info.render.triangles + ' triangles)');
      marker.position.z = -1;
      render();
      const hidden = pixel(gl, width / 2, height / 2);
      check(hidden[0] > hidden[1] + 50, name + ': overlay drew through scene depth');
      marker.position.z = 1.2;
    }
    const { darkened, joined, suspended } = checkContactResponse(renderer, camera, scene, pipeline, render, value => {
      contactStrength = value;
    });
    results.push(`Local ambient occlusion changed ${darkened} depth samples without adding a draw`);
    results.push(`Shade beside rails out of 255, joined ${joined}, suspended ${suspended}`);
    checkMaterialResponse(renderer, camera);
    results.push('Dim light and reflected textile light passed');
    results.push('Thin wires stay in a still picture (' + checkThinLines(renderer) + ')');
    results.push('Shaded sphere and capsule stayed smooth (' + checkSmoothShadedSurfaces(renderer) + ')');
    return results.join('\n');
  } finally {
    renderer.dispose();
  }
}
