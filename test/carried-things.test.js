// What people hold, give and take in a film: each kind of `carried-kinds.js` is made the same each time, is as large as it is told and has the place it is held
// by at its joint; a head that blinks, a prop that sways, glass that is seen through.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, MeshBasicMaterial, Vector3 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { severHead } from '../geometry/people/severed-head.js';
import { CARRIED } from '../geometry/props/carried-kinds.js';
import { createStageProps } from '../geometry/props/stage-props.js';
import { buildGroup } from '../geometry/props/thing-group.js';
import { createShinyMaterial } from '../rendering/materials/bright-materials.js';
import { createBlinkingHead } from '../rendering/people/blinking-head.js';
import { createMovingProp } from '../rendering/props/moving-prop.js';

/** What some rows make: the box round it, its size, how many triangles, and whether every corner faces somewhere. */
function rows(...list) {
  const builder = new GeometryBuilder();
  buildGroup(builder, list);
  const geometry = builder.build(),
    { position, normal } = geometry.attributes,
    box = new Box3().setFromBufferAttribute(position);
  for (let i = 0; i < normal.count; i++) {
    const long = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
    assert.ok(Math.abs(long - 1) < 0.03, `${JSON.stringify(list[0])}: corner ${i} faces nowhere: ${long}`);
  }
  return { box, size: box.getSize(new Vector3()), triangles: (geometry.index?.count ?? position.count) / 3, position };
}
const near = (value, wanted, by, what) => assert.ok(Math.abs(value - wanted) <= by, `${what}: ${value}, not ${wanted}`);

test('each kind is made of whole faces, the same each time, and of fewer farther off', () => {
  for (const thing of Object.keys(CARRIED)) {
    const row = thing === 'rope' ? { thing, through: [[0, 0, 0], [0.4, -0.1, 0], [1, 0, 0.2]] } : { thing }, // prettier-ignore
      one = rows(row);
    assert.ok(one.triangles > 11, `${thing} is there`);
    assert.deepEqual(rows(row).position.array, one.position.array, `${thing}, made again`);
    assert.ok(rows({ ...row, detail: 2 }).triangles <= one.triangles, `${thing} from afar`);
  }
});

test('what a hand closes on has its middle or its grip at its joint, and is as large as it is told', () => {
  const bomb = rows({ thing: 'clayBomb', wide: 0.12 }),
    whistle = rows({ thing: 'boneWhistle', long: 0.2 }),
    eel = rows({ thing: 'eel', long: 0.6 }),
    leg = rows({ thing: 'legOfMeat', long: 0.4, bare: 0.1, wide: 0.16 }),
    pack = rows({ thing: 'slungPack', pack: { high: 0.3 } });
  near(bomb.size.x, 0.125, 0.008, 'a pot and its straps');
  near(bomb.box.max.x + bomb.box.min.x, 0, 0.004, 'its middle');
  near(whistle.size.y, 0.2, 0.002, 'a whistle');
  near(eel.box.min.z, -0.21, 0.02, 'its head, a third of it before the fist');
  near(leg.box.max.z, 0.5, 0.01, 'the bone and the meat on it');
  near(leg.size.x, 0.16, 0.02, 'as broad as it is told');
  assert.ok(pack.box.max.y > 0.5, 'its strap stands over it as it hangs');
});

test('a shell winds, a bomb plugged, a card painted with the sign it is told and none other', () => {
  const small = rows({ thing: 'conch', long: 0.1, wide: 0.05 });
  near(small.size.z, 0.1, 0.02, 'as long as it is told');
  const face = sign => {
    const builder = new GeometryBuilder();
    buildGroup(builder, [{ thing: 'paintedCard', sign }]);
    return builder.parts();
  };
  assert.notDeepEqual(face('tower').position, face('crown').position);
  assert.throws(() => face('teapot'), /No sign is called "teapot".*dagger/);
  let asked = 0;
  face(({ disc }) => {
    asked++;
    disc(0, 0, 0.2, 0.2, 8, 0.001, [1, 1, 1], 1);
  });
  assert.equal(asked, 1, 'a drawer of my own');
});

test('a strap and a rod go where they are laid; a door leaf opens from its hinge and can be broken', () => {
  const through = [[0, 0, 0], [0.2, 0.5, 0], [0.5, 0.6, 0.1]], // prettier-ignore
    strap = rows({ thing: 'leatherStrap', through, broad: 0.02 }),
    rod = rows({ thing: 'bentRod', through, thick: 0.02 });
  for (const { box } of [strap, rod]) {
    near(box.min.x, 0, 0.015, 'from its first place');
    near(box.max.x, 0.5, 0.015, 'to its last');
  }
  assert.throws(() => rows({ thing: 'leatherStrap', through: [[0, 0, 0]] }), /two places/);
  // over a shoulder: with the chest's middle told, it lies on top of it and does not stand on its edge there
  const over = { thing: 'leatherStrap', through: [[0.1, 0.3, 0.1], [0.1, 0.4, 0], [0.1, 0.3, -0.1]], broad: 0.03, thick: 0.02 }, // prettier-ignore
    stands = rows(over).box,
    lies = rows({
      ...over,
      about: [
        [-0.1, 0.2, 0],
        [0.1, 0.2, 0],
      ],
    }).box;
  near(lies.max.y, 0.42, 0.002, 'its thickness over the shoulder');
  assert.ok(lies.max.y > stands.max.y + 0.004, `${stands.max.y}`);
  const whole = rows({ thing: 'doorLeaf', wide: 0.9, high: 2 }),
    broken = rows({ thing: 'doorLeaf', wide: 0.9, high: 2, split: 0.6 });
  near(whole.box.min.x, 0, 0.04, 'its hinge at its joint');
  near(whole.box.max.x, 0.9, 0.01, 'its breadth');
  assert.notDeepEqual(whole.position.array, broken.position.array);
});

test('a blanket stands where somebody lies under it and comes down to the ground at its edges', () => {
  const { box, position } = rows({ thing: 'blanketOver', wide: 1.2, long: 1.4, over: [[0, 0, 0.5, 0.8, 0.3]] });
  assert.ok(box.max.y > 0.27 && box.max.y < 0.36, `${box.max.y}`);
  for (let i = 0; i < position.count; i++) if (Math.abs(position.getX(i)) > 0.5) assert.ok(position.getY(i) < 0.12, 'its edge lies low');
});

test('chain lies in a heap as broad as it is told, over the ground, highest in the middle', () => {
  const { box, position } = rows({ thing: 'chainHeap', wide: 1.2, deep: 0.8, high: 0.3, strands: 14 });
  assert.ok(box.min.y > -0.005 && box.max.y < 0.33 && box.max.y > 0.18, `${box.min.y} to ${box.max.y}`);
  assert.ok(box.min.x > -0.62 && box.max.x < 0.62 && box.max.z < 0.42);
  let outer = 0;
  for (let i = 0; i < position.count; i++) if (Math.abs(position.getX(i)) > 0.5) outer = Math.max(outer, position.getY(i));
  assert.ok(outer < box.max.y * 0.7);
});

test('a cut-off head has eyes where it is told of them, and one that lives blinks by itself', () => {
  const look = { skin: 0x8a7a70, hair: 0x2a2220 },
    made = options => {
      const builder = new GeometryBuilder();
      severHead(builder, look, { name: 'test head', preset: 'man', fine: 8, ...options });
      return builder.parts().position.length;
    };
  assert.ok(made({ eyes: 0x9a9a92 }) > made({}), 'balls and lids, not sockets');
  assert.ok(made({ eyes: 0x9a9a92, smile: 0xffffff }) > made({ eyes: 0x9a9a92 }), 'and teeth');
  const { group, update } = createBlinkingHead(look, {
      name: 'test head',
      fine: 8,
      eyes: 0xc9c3ae,
      material: new MeshBasicMaterial(),
      nth: 2,
    }),
    lids = group.children[1],
    shut = Array.from({ length: 200 }, (_, i) => {
      update(i * 0.05);
      return lids.visible;
    }).filter(Boolean).length;
  assert.ok(shut > 4 && shut < 30, `${shut} of 200 looks found it with its eyes shut`);
});

test('a part of a prop sways without end round where its track puts it', () => {
  const { parts, update } = createMovingProp([{ build: [{ thing: 'eel' }], sways: { tip: [0.2, 2], x: [0.1, 1, Math.PI / 2] } }], {
    material: new MeshBasicMaterial(),
  });
  near(parts[0].position.x, 0.1, 1e-6, 'it begins where it is told to');
  update(Math.PI / 4);
  near(parts[0].rotation.x, 0.2, 1e-6, 'as far as it swings');
  assert.throws(() => createMovingProp([{ build: [], sways: { up: [1, 1] } }], { material: null }), /not "up"/);
});

test('glass in a prop is drawn with the material it is given', () => {
  const glass = createShinyMaterial('glass', { opacity: 0.8 }),
    { solid } = createStageProps({ material: () => new MeshBasicMaterial(), clear: () => glass }),
    phial = solid('A phial', [{ thing: 'phial' }])();
  assert.ok(glass.transparent && glass.opacity === 0.8);
  assert.equal(phial.children.filter(mesh => mesh.material === glass).length, 1);
  assert.equal(phial.children.length, 2, 'its collar and its cork apart');
});
