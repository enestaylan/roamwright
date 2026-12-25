import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CLOTH_BAND, CLOTH_HOLD, sailTag } from '../geometry/cloth/cloth-tags.js';
import { SHIP_PRESETS, createShipKit } from '../index.js';
import { createFurledSails } from '../geometry/ships/ship-furled.js';
import { TimberBuilder } from '../geometry/ships/ship-timber.js';
import { braceFor, yardTrim } from '../geometry/ships/ship-trim.js';
import { brokenTimber } from '../geometry/ships/ship-wreckage.js';

const SAILS = CLOTH_HOLD.sail * CLOTH_BAND;
// What a sail's tag says: how far the point may fall back, and which way it bellies, radians from ahead toward starboard.
const read = tag => {
  const steps = Math.round((tag - SAILS) * 1600);
  return { give: (steps % 400) / 100, way: (Math.floor(steps / 400) / 128) * Math.PI * 2 };
};

test('yards are braced halfway between the way she goes and the way the wind blows, and no further than her shrouds allow', () => {
  const north = 0; // her bow to -z
  assert.equal(braceFor(north, { x: 0, z: -1 }), 0, 'a wind from dead aft squares them');
  assert.ok(Math.abs(braceFor(north, { x: 1, z: -1 }) - Math.PI / 8) < 1e-9, 'one over her port quarter hauls the starboard arms aft');
  assert.ok(Math.abs(braceFor(north, { x: -1, z: -1 }) + Math.PI / 8) < 1e-9);
  assert.ok(braceFor(north, { x: 1, z: 1 }) < 0.7);
  assert.ok(Math.abs(braceFor(0.6, { x: -Math.sin(0.6), z: -Math.cos(0.6) })) < 1e-9, 'whichever way she heads');
  const { place, way } = yardTrim({ brace: 0.4 }, { z: -3 });
  assert.equal(way, 0.4);
  const [, , starboard] = place(5, 10),
    [, , port] = place(-5, 10);
  assert.ok(starboard > port + 3, 'the starboard arm lies aft of the port one');
});

test('a set sail bellies to leeward of her yards, every point of it and its ropes tagged by the way it goes', () => {
  const kit = createShipKit();
  for (const brace of [0, 0.4]) {
    const { set } = kit.shipParts({ ...SHIP_PRESETS.cog, brace });
    let most = 0,
      sails = 0;
    for (const tag of set.aTag) {
      if (tag < SAILS) continue;
      const { give, way } = read(tag);
      sails++;
      most = Math.max(most, give);
      assert.ok(Math.abs(way - brace) < 0.03, `it bellies along ${way}, braced ${brace}`);
    }
    assert.ok(sails > set.aTag.length * 0.8, 'the cloth and what is sewn to it');
    assert.ok(most > 0.5 && most < 3, `its belly is ${most} m deep`);
  }
  assert.ok(Math.abs(read(sailTag(1.25, -0.2)).give - 1.25) < 1e-6);
});

test('a ship laid into a turned kit has her sails tagged by the ways of the mesh she joins', () => {
  const kit = createShipKit(),
    frame = new THREE.Matrix4().makeRotationY(0.9),
    tags = [];
  const quiet = { add() {}, box() {}, raw() {} },
    cloth = {
      ...quiet,
      tv: 0,
      raw() {
        tags.push(this.tv);
      },
    };
  kit.shipInBuilders({ timber: quiet, trim: quiet, cloth, glass: quiet }, frame, () => 0.5, { ...SHIP_PRESETS.cog, brace: 0 }, 10, {
    sails: 'set',
  });
  // a kit's boat is laid bow to +z, so turned by 0.9 she sails toward (sin 0.9, cos 0.9)
  const { way } = read(tags.find(tag => tag > SAILS));
  assert.ok(Math.hypot(Math.sin(way) - Math.sin(0.9), -Math.cos(way) - Math.cos(0.9)) < 0.05, `she bellies along ${way}`);
});

test('a ship in rags shows what is left of her sails near and far, at rest and under way', () => {
  const kit = createShipKit(),
    spec = { ...SHIP_PRESETS.threeMaster, rags: true };
  assert.ok(kit.shipParts(spec).furl && !kit.shipParts(spec).set);
  assert.ok(kit.shipParts(spec, { far: true }).furl);
  for (const underway of [false, true]) for (const far of [false, true]) assert.ok(kit.fleetShipParts({ ...spec, underway }, far).furl);
});

test('a ship seen from afar is drawn in 2,000 triangles or fewer', () => {
  const kit = createShipKit();
  for (const [name, spec] of Object.entries(SHIP_PRESETS)) {
    const parts = kit.shipParts(spec, { far: true }),
      count = ['wood', 'rope', 'set', 'furl', 'glass'].reduce((sum, key) => sum + (parts[key]?.position.length ?? 0) / 9, 0);
    assert.ok(count <= 2000, `${name}: ${count}`);
  }
});

test('a furled square sail lies down on its yard and hangs no deeper than its middle, where it would come out through the wood', () => {
  const furl = new TimberBuilder(),
    yard = { y: 10, ahead: 0.4, halfWidth: 5, tone: [0.5, 0.5, 0.4] },
    place = (across, y, ahead = 0) => [across, y, -ahead];
  createFurledSails().furledSquare({ furl, rig: new TimberBuilder() }, { ...yard, place });
  const { min, max } = new THREE.Box3().setFromBufferAttribute(furl.build().attributes.position);
  assert.ok(min.y > yard.y - 0.05, `it comes down to ${min.y}`);
  assert.ok(max.y > yard.y + 0.3, 'and lies in a roll on top');
});

test('a broken timber runs from where it lies to where it gave way, whole and with a normal to each corner', () => {
  const builder = new TimberBuilder(),
    colour = [0.3, 0.2, 0.1];
  brokenTimber(builder, [0, 0, 0], [3, 0.2, 1], { breadth: 0.2, depth: 0.12, colour, bend: 0.1, seed: 4 });
  const { position, normal } = builder.build().attributes,
    box = new THREE.Box3().setFromBufferAttribute(position);
  assert.ok(box.min.x > -0.15 && box.max.x > 2.6 && box.max.x < 3.2, 'it keeps its length');
  assert.ok(box.max.y > 0.3, 'and is sprung');
  const at = new THREE.Vector3();
  for (let i = 0; i < normal.count; i++) assert.ok(Math.abs(at.fromBufferAttribute(normal, i).length() - 1) < 0.03);
});
