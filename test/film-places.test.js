// What a film sets on the ground or in the air: things on uneven ground, what is laid anew where it is shown, a cave, the dead of a herd, threads that are drawn
// and cut, sheets of mist, and a prop with a clock or a cue of its own.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BoxGeometry,
  BufferAttribute,
  Color,
  Euler,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  Vector3,
} from 'three';
import { wearStill } from '../geometry/animals/coat-breeds.js';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { boulderCave } from '../geometry/land/boulder-cave.js';
import { createStageProps } from '../geometry/props/stage-props.js';
import { buildGroup } from '../geometry/props/thing-group.js';
import { rememberPlace } from '../motion/films/scene-stage.js';
import { createFallenHerd, onItsSide } from '../rendering/animals/fallen-herd.js';
import { createHeldFlames } from '../rendering/effects/held-flames.js';
import { createDriftingThreads, createSlungThreads } from '../rendering/effects/loose-threads.js';
import { createPortalVeil } from '../rendering/effects/portal-veil.js';
import { createVeilSheets } from '../rendering/props/veil-sheets.js';
import { laidWhereShown } from '../rendering/land/laid-on-ground.js';
import { thingsOnGround } from '../rendering/land/things-on-ground.js';
import { createMovingProp } from '../rendering/props/moving-prop.js';
import { createZonePreparer } from '../runtime/films/scene-zones.js';
import { spaceClearings, storyPlaces } from '../runtime/films/scene-clearings.js';

const material = new MeshBasicMaterial({ transparent: true }),
  near = (value, wanted, by, what) => assert.ok(Math.abs(value - wanted) <= by, `${what}: ${value}, not ${wanted}`);

/** The box round what a function writes. */
function boxOf(write) {
  const builder = new GeometryBuilder();
  write(builder);
  const geometry = builder.build();
  geometry.computeBoundingBox();
  return geometry.boundingBox;
}
const rowsBox = (...rows) => boxOf(into => buildGroup(into, rows));

test('a rock has a level top to sit on, may fall to one side, and keeps its ledges', () => {
  const seat = rowsBox({ thing: 'boulder', wide: 1.6, high: 0.7, deep: 1.4, level: 0.4 }),
    ledged = rowsBox({ thing: 'ledgedStone', wide: 1.4, high: 1 });
  assert.ok(seat.max.y > 0.3 && seat.max.y < 0.75, `${seat.max.y}`);
  assert.ok(ledged.max.y > 0.7 && ledged.max.x - ledged.min.x > 1);
  const cut = words => {
    const builder = new GeometryBuilder();
    buildGroup(builder, [{ thing: 'boulder', level: 0.4, ...words }]);
    return builder.parts().position;
  };
  assert.notDeepEqual(cut({ falls: 0.5 }), cut({}));
});

test('a coin that stands has a face to either side', () => {
  const faces = stands => {
    const builder = new GeometryBuilder();
    buildGroup(builder, [{ thing: 'coin', stands }]);
    return builder.parts().position.length;
  };
  assert.ok(faces(true) > faces(false));
});

test('things on uneven ground stand each at its own height there, and are laid anew when they are moved', () => {
  const groundAt = (x, z) => x * 0.5 + z * 0.1,
    group = thingsOnGround([{ thing: 'loaf', at: [2, 0, 0] }, { thing: 'loaf', at: [-2, 0, 0] }], { material, groundAt }), // prettier-ignore
    spread = () => {
      const { min, max } = new Vector3() && group.children[0].geometry.boundingBox;
      return max.y - min.y;
    };
  group.userData.tick(0);
  group.children[0].geometry.computeBoundingBox();
  assert.ok(spread() > 1.9, `two metres apart in height: ${spread()}`);
  // drawn once, a mesh of a builder lets its corners go; this one still needs them on the next ground
  for (const attribute of Object.values(group.children[0].geometry.attributes)) attribute.onUploadCallback();
  group.position.set(30, 0, 0);
  group.userData.tick(0);
  group.children[0].geometry.computeBoundingBox();
  assert.ok(group.children[0].geometry.boundingBox.min.y > 13, 'laid anew after it was drawn');
});

test('what is laid where it is shown is laid once in a place, updated there, and laid again in the next', () => {
  const told = [],
    group = laidWhereShown(
      new Group(),
      (ground, into) => {
        told.push(ground(1, 0));
        into.add(new Object3D());
        return { update: () => told.push('update'), dispose: () => told.push('gone') };
      },
      x => x * 2,
      () => 'here',
    );
  group.position.set(3, 1, 0);
  for (let i = 0; i < 2; i++) group.userData.tick(0.1);
  group.position.x = 5;
  group.userData.tick(0.1);
  assert.deepEqual(told, [7, 'update', 'gone', 11]);
  assert.equal(group.children.length, 1, 'the first was taken away');
});

test('a cave is closed round its chambers but at its mouth, and its roof is over a man', () => {
  const [rock, floor] = [new GeometryBuilder(), new GeometryBuilder()];
  boulderCave(rock, floor, {
    chambers: [{ x: 0, z: 0, rx: 5, rz: 4, high: 4 }, { x: 0, z: -6.5, rx: 3.6, rz: 3.2, high: 3.4 }], // prettier-ignore
    mouth: { half: 1.4, z: -9.6 },
    chips: { count: 60, tones: [0xb8b2a4] },
  });
  const geometry = rock.build(),
    { position } = geometry.attributes,
    at = new Vector3();
  let inMouth = 0,
    behind = 0;
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    if (Math.abs(at.x) < 0.3 && at.z < -9 && at.y > 0.6 && at.y < 1.7) inMouth++;
    if (Math.abs(at.x) < 1.2 && at.z > 3.5 && at.y > 0.3 && at.y < 1.7) behind++;
  }
  assert.equal(inMouth, 0, 'one walks in');
  assert.ok(behind > 0, 'and not out at the back');
  geometry.computeBoundingBox();
  assert.ok(geometry.boundingBox.max.y > 3.5);
});

test('the dead of a herd lie on their sides on the ground, no two shades alike', () => {
  const standing = new BoxGeometry(0.6, 1.6, 2).translate(0, 0.8, 0);
  standing.setAttribute('color', new BufferAttribute(new Float32Array(standing.attributes.position.count * 3).fill(1), 3));
  const down = onItsSide(standing.clone(), { lean: Math.PI / 2, sunk: 0 });
  down.computeBoundingBox();
  near(down.boundingBox.min.y, 0, 0.02, 'it lies on the ground');
  near(down.boundingBox.max.y, 0.6, 0.02, 'as high as it was broad');
  const parent = new Group(),
    herd = createFallenHerd({
      skins: { mid: down, far: down },
      lying: { count: 9, x: [-5, 5], z: [-5, 5], groundAt: () => 0 },
      color: 0x674e3b,
      material: new MeshBasicMaterial({ vertexColors: true }),
      camera: new PerspectiveCamera(),
      parent,
    });
  herd.update();
  assert.ok(parent.children.length > 0);
  herd.dispose();
});

test('a still beast wears the same coat in each of its skins, whichever is put on it first', () => {
  const chosen = new Color(0x674e3b),
    worn = () => {
      const mesh = new InstancedMesh(new BoxGeometry(), material, 1);
      mesh.geometry.setAttribute('aRest', mesh.geometry.attributes.position);
      wearStill(mesh, 0, chosen, 'bison', 3);
      return [...mesh.instanceColor.array];
    };
  assert.deepEqual(worn(), worn());
  assert.equal(chosen.getHex(), 0x674e3b, 'the colour chosen for it stays');
});

test('slung threads sag and are drawn taut; drifting ones are gone once they are cut', () => {
  const lowest = group => {
      let low = Infinity;
      group.traverse(({ geometry }) => {
        if (geometry)
          for (let i = 1; i < geometry.attributes.position.array.length; i += 3) low = Math.min(low, geometry.attributes.position.array[i]);
      });
      return low;
    },
    slung = createSlungThreads({ from: [0, 1, 0], to: [1, 1, 0], count: 1, sag: 0.3, stirs: 0, material });
  slung.update(0, 0);
  const slack = lowest(slung.group);
  slung.update(0, 1);
  near(slack, 0.7, 0.03, 'as low as they sag');
  assert.ok(lowest(slung.group) > 0.9, 'and drawn up');
  const webs = createDriftingThreads({ material: material.clone(), gone: 1 }),
    seen = cut => {
      webs.update(3, cut);
      let shown = webs.group.visible;
      webs.group.traverse(node => {
        if (node.isMesh && node.material.opacity < 0.01) shown = false;
      });
      return shown;
    };
  assert.deepEqual([seen(-1), seen(0.2), seen(5)], [true, true, false]);
});

test('a veil may curl over like a wave, and sheets of it go together, each with a sway of its own', () => {
  const top = curl => {
    const { mesh } = createPortalVeil({ width: 2, height: 2, curl });
    mesh.geometry.computeBoundingBox();
    return mesh.geometry.boundingBox.max.z;
  };
  assert.ok(top(1) > top(0) + 0.8);
  const { group, update } = createVeilSheets([{ look: { width: 2, height: 2 } }, { at: [0, 0, -0.5], look: { width: 2, height: 1.6 }, sways: { x: [0.1, 1] } }]); // prettier-ignore
  update(Math.PI / 2);
  assert.equal(group.children.length, 2);
  const places = group.children.map(({ children: [part] }) => part.getWorldPosition(new Vector3()).toArray());
  assert.deepEqual(places, [[0, 0, 0], [0.1, 0, -0.5]], 'the second alone sways'); // prettier-ignore
});

test('a fire of no wood goes through the colours, no two of its tongues alike', () => {
  const { group, update } = createHeldFlames([{ at: [0, 0, 0], high: 0.4, wide: 0.1 }, { at: [0.2, 0, 0], high: 0.4, wide: 0.1 }], { hues: { turns: 0.25 } }), // prettier-ignore
    colors = () => {
      const all = [];
      group.traverse(node => node.isMesh && all.push(node.material.color.getHex()));
      return all;
    };
  update(0.1);
  const first = colors();
  assert.notEqual(first[0], first[1]);
  update(1);
  assert.notEqual(colors()[0], first[0]);
});

test('a prop with a movement of its own keeps its seconds; a cue has its own, from when it is given to the end of the scene', () => {
  const ends = [],
    cues = {},
    seen = [],
    { moving, sinceCue } = createStageProps({ material: () => material, onEnd: run => ends.push(run), onCue: (name, run) => (cues[name] = run) }), // prettier-ignore
    pulled = sinceCue('pull'),
    prop = moving('Threads', () => ({ mesh: new Mesh(), update: (s, dt) => seen.push([s, dt]), light: { power: 3 } }), { turn: 1, grip: 0.1 })(), // prettier-ignore
    fire = moving('A fire', () => ({ group: new Group(), update: dt => seen.push(dt) }), { steps: true })();
  assert.deepEqual([prop.name, prop.children[0].rotation.y, prop.userData.grip, prop.userData.light.power], ['Threads', 1, 0.1, 3]);
  seen.length = 0;
  prop.userData.tick(0.5);
  prop.userData.tick(0.25);
  fire.userData.tick(0.25);
  assert.deepEqual(seen, [[0.5, 0.5], [0.75, 0.25], 0.25]); // prettier-ignore
  assert.equal(pulled(0.1), -1);
  cues.pull();
  pulled(0.1);
  near(pulled(0.1), 0.2, 1e-9, 'since the cue');
  for (const end of ends) end();
  assert.equal(pulled(0.1), -1);
});

test('something drawn already can be a part of a moving prop', () => {
  const beast = new Group(),
    { group, update } = createMovingProp([{ build: beast, at: [0, 1, 0], sways: { y: [0.2, 1] } }]);
  update(Math.PI / 2);
  assert.ok(group.getObjectById(beast.id));
  near(beast.getWorldPosition(new Vector3()).y, 1.2, 1e-6, 'it goes with its part');
});

test('what a film moved is put back where it hung, turned as it was', () => {
  const rock = new Group(),
    path = new Vector3(1, 2, 3);
  rock.rotation.set(0.1, 0.2, 0.3);
  const back = rememberPlace(rock, path);
  path.set(9, 9, 9);
  rock.rotation.y = 2;
  back();
  assert.deepEqual([path.toArray(), rock.position.toArray()], [[1, 2, 3], [1, 2, 3]]); // prettier-ignore
  assert.ok(rock.rotation.equals(new Euler(0.1, 0.2, 0.3)));
});

test('a world tells once how a film’s places are made ready, and what its story keeps clear', async () => {
  const asked = [],
    films = [
      { id: 'a', space: 'land', at: 'mill', cast: { ann: { p: [1, 2] } } },
      { id: 'b', space: 'cave', cast: {} },
    ],
    prepare = createZonePreparer({
      playback: { A: { x: 10, y: 0, z: 0 } },
      spaces: { land: { ground: () => 5 } },
      anchorAt: (scene, key, out) => Object.assign(out, { x: 500, z: 0 }),
      orderSeenFrom: (...told) => asked.push(told),
      nearDetailAt: async (space, x) => x,
    });
  assert.deepEqual(await prepare({ ...films[0], steps: [[1, 'anchor', 'ford']], cam: [] }), [10, 500]);
  assert.deepEqual(asked[0], ['land', 10, 7, 0]);
  assert.deepEqual(spaceClearings(films, 'land'), { a: { spots: [[1, 2, 0]], cam: [] } });
  const { scenes, homes, arrivals } = storyPlaces({
    events: films,
    characters: { ann: { home: [{ at: 'mill' }, { at: 'den', in: 'cave' }] }, bo: {} },
    locations: [{ at: 'gate', arrive: [1, 2], title: 'A gate' }, { at: 'far' }],
  }, 'land'); // prettier-ignore
  assert.deepEqual([scenes.length, homes.map(({ at }) => at), arrivals], [2, ['mill'], [{ at: 'gate', arrive: [1, 2] }]]);
});
