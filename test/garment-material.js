import * as THREE from 'three';
import { garmentTag, KIND } from 'roamwright/geometry/bodies/garment-tags.js';
import { skinPatternTag } from 'roamwright/geometry/people/skin-pattern-tags.js';
import { HAIR_LIE, HAIR_PARS, HAIR_SHEEN, HAIR_STRANDS, smoothOf } from 'roamwright/rendering/materials/hair-strands.js';
import { garmentShader } from 'roamwright/rendering/materials/garment-material.js';
import { skinPatternShader } from 'roamwright/rendering/materials/skin-pattern.js';

export function run(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas });
  const size = 160;
  const target = new THREE.WebGLRenderTarget(size, size);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 10);
  camera.position.z = 0.25;
  const scene = new THREE.Scene();
  const tex = new THREE.DataTexture(new Uint8Array([128, 165, 200, 255]), 1, 1);
  tex.needsUpdate = true;
  const stages = garmentShader({ threads: 48, textureSize: 1, smoothness: smoothOf('vSk') });
  const skinPat = skinPatternShader({ spacing: 0.006 });
  const material = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const uniform = { value: garmentTag(0.8, KIND.linen) };
  material.onBeforeCompile = shader => {
    shader.uniforms.uTag = uniform;
    shader.uniforms.uFolds = shader.uniforms.uCrumple = { value: tex };
    shader.vertexShader =
      'uniform float uTag; varying vec3 vL; varying float vPat;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvL = position + vec3(0.34, 1.25, 0.12); vPat = step(4.5, uTag) * clamp(uTag - 5.0, 0.0, 1.0);',
      );
    shader.fragmentShader =
      'uniform float uTag; varying vec3 vL;\n' +
      stages.declarations +
      HAIR_PARS +
      skinPat.declarations +
      '\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\nfloat vSk = mix(uTag, 1.0, step(4.5, uTag)) + vL.x * 0.02, gH = 0.5; vec4 tx = vec4(0.5);\n' +
            stages.color +
            HAIR_STRANDS +
            skinPat.color,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n' + stages.roughness + HAIR_SHEEN + skinPat.roughness,
        )
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + stages.metalness)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + stages.normal + HAIR_LIE);
  };
  const geometry = new THREE.PlaneGeometry(0.18, 0.18);
  scene.add(new THREE.Mesh(geometry, material), new THREE.AmbientLight(0xffffff, 2));
  renderer.setRenderTarget(target);
  try {
    const draw = () => {
      renderer.render(scene, camera);
      if (renderer.info.render.calls !== 1 || renderer.info.render.triangles !== 2) throw Error('Unexpected garment draw counts');
    };
    const sample = () => {
      draw();
      const pixel = new Uint8Array(4);
      renderer.readRenderTargetPixels(target, size / 2, size / 2, 1, 1, pixel);
      return pixel[0];
    };
    const centerContrast = distance => {
      camera.position.z = distance;
      draw();
      const width = 24,
        pixels = new Uint8Array(width * width * 4);
      renderer.readRenderTargetPixels(target, (size - width) / 2, (size - width) / 2, width, width, pixels);
      let darkest = 255,
        brightest = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        darkest = Math.min(darkest, pixels[i]);
        brightest = Math.max(brightest, pixels[i]);
      }
      return brightest - darkest;
    };
    const linen = sample();
    uniform.value = garmentTag(0, KIND.plate);
    const plate = sample();
    if (!(linen > plate && plate > 0)) throw Error('Surface tags produced unexpected tones: ' + [linen, plate]);
    uniform.value = garmentTag(1, KIND.plate);
    const rim = sample();
    if (!(rim > plate)) throw Error('An exposed edge should be brighter than the plate face: ' + [rim, plate]);
    uniform.value = 3.2;
    if (sample() <= 0) throw Error('Strands did not render');
    uniform.value = garmentTag(0, KIND.mail);
    const near = centerContrast(0.16),
      far = centerContrast(0.95);
    if (!(near > 10 && far < 3)) throw Error('Mail links must resolve nearby and fade at a distance: ' + [near, far]);
    uniform.value = 1.0;
    const plainSkin = centerContrast(0.16);
    if (plainSkin > 2) throw Error('Plain skin must stay unpatterned: ' + plainSkin);
    uniform.value = skinPatternTag(1);
    const stripeNear = centerContrast(0.16),
      stripeFar = centerContrast(0.95);
    if (!(stripeNear > 12 && stripeFar < 3))
      throw Error('Skin stripes must resolve nearby and fade cleanly to mean tone at distance: ' + [stripeNear, stripeFar]);
    return 'Hair, skin, stripes, linen, worn plate and pixel-filtered mail render in one draw';
  } finally {
    geometry.dispose();
    material.dispose();
    tex.dispose();
    target.dispose();
    renderer.dispose();
  }
}
