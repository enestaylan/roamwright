const roll = {
  ground: 0xf3f2ee,
  bands: [
    { from: 0, to: 0.16, colour: 0xe5a722, slant: 0.05 },
    { from: 0.86, to: 1, colour: 0x24507a },
  ],
  shapes: [{ disc: [0.5, 0.56, 0.27], colour: 0xbcd6e4 }],
  words: [
    { text: 'IEEE BILKENT', at: 0.91, high: 0.07, colour: 0xffffff },
    { text: 'STUDENT BRANCH', at: 0.8, high: 0.05 },
  ],
  lines: [{ from: 0.2, to: 0.36, count: 6 }],
};
export const SCENES = {
  cycles: {
    eye: [1.2, 1.6, 6.2],
    to: [0, 0.6, 0],
    fov: 44,
    rows: [
      { kind: 'bicycles', x: -2.6, z: 0, parked: 0.75, count: 4, colour: 0x2f6a4a, pick: 0.31 },
      { kind: 'kickScooters', x: 2.6, z: 0, count: 3, paint: 0x6fae3a, pick: 0.2 },
      { kind: 'bicycle', x: 0.4, z: 1.7, form: 'town' },
      { kind: 'bicycle', x: -2, z: 2.2, form: 'stepThrough' },
    ],
  },
  bike: {
    eye: [0.9, 1.1, 2.6],
    to: [0, 0.5, 0],
    fov: 44,
    rows: [
      { kind: 'bicycle', x: -0.9, z: 0, form: 'trail', paint: 0xb03226 },
      { kind: 'bicycle', x: 1, z: 0, form: 'race' },
    ],
  },
  club: {
    eye: [1.6, 1.65, 6.4],
    to: [0, 1.15, -0.4],
    fov: 48,
    rows: [
      {
        kind: 'clubStand',
        x: 0,
        z: 0,
        stand: {
          name: 'IEEE BILKENT',
          says: 'STUDENT BRANCH',
          tent: {},
          tables: 2,
          rollUps: [{ print: roll }, { print: { ...roll, ground: 0x17406e } }],
          speaker: true,
        },
      },
    ],
  },
  banners: {
    eye: [0, 1.65, 9.5],
    to: [0, 1.7, 0],
    fov: 46,
    rows: [
      {
        kind: 'polesBanner',
        x: 0,
        z: -1,
        long: 5,
        print: {
          ground: 0xf2f1ec,
          bands: [{ from: 0, to: 0.12, colour: 0x24507a }],
          words: [
            { text: 'CLUB FAIR', at: 0.42, high: 0.36, colour: 0x24507a },
            { text: 'ALL WEEK ON THE PLAZA', at: 0.2, high: 0.12 },
          ],
        },
      },
      { kind: 'featherFlag', x: -4.2, z: 0, name: 'BILKENT' },
      { kind: 'featherFlag', x: 4, z: 0, name: 'MUSIC', colour: 0x24507a, pick: 0.8 },
      {
        kind: 'postNotice',
        x: -1.4,
        z: 2.4,
        print: {
          ground: 0xf0c22a,
          words: [
            { text: 'PLEASE', at: 0.7, high: 0.05 },
            { text: 'KEEP CLEAR', at: 0.52, high: 0.05 },
          ],
          lines: [{ from: 0.15, to: 0.42, count: 4 }],
        },
      },
      { kind: 'postNotice', x: 1.2, z: 2.4, round: true, size: [0.4, 0.4] },
    ],
  },
  serve: {
    eye: [0.5, 1.65, 7.5],
    to: [0, 0.8, 0],
    fov: 50,
    rows: [
      { kind: 'hydrant', x: -4, z: 1.4 },
      { kind: 'hydrant', form: 'pair', x: -3, z: 1.4 },
      { kind: 'cabinet', x: -1.4, z: 0, danger: true },
      { kind: 'cabinet', x: 0.3, z: 0, size: [0.8, 0.35, 1.5], doors: 1, colour: 0xb9bab4, label: 'K 12' },
      { kind: 'transformer', x: 4, z: -2, label: 'TRANSFORMER 4' },
      { kind: 'binCage', x: -4.6, z: -2 },
      { kind: 'ashPost', x: 1.6, z: 2 },
    ],
  },
  machines: {
    eye: [0.6, 1.65, 5.6],
    to: [0, 1.05, 0],
    fov: 50,
    rows: [
      { kind: 'cashMachine', x: -3, z: 0, letIn: 0.72, colour: 0x27307c },
      { kind: 'vendingMachine', x: -1.5, z: 0 },
      { kind: 'vendingMachine', x: -0.4, z: 0, sells: 'cans', name: 'DRINKS', colour: 0x8f1f1f },
      { kind: 'parcelLockers', x: 1.8, z: 0 },
      { kind: 'chargingPost', x: 3.9, z: 0.5 },
      { kind: 'returnBox', x: -4.3, z: 0 },
    ],
  },
  carts: {
    eye: [0.8, 1.65, 4.6],
    to: [0, 1.05, 0],
    fov: 46,
    rows: [
      { kind: 'cart', form: 'popcorn', x: -1.1, z: 0 },
      { kind: 'cart', form: 'rings', x: 1.4, z: 0 },
      { kind: 'skip', x: 0, z: -4 },
    ],
  },
};
