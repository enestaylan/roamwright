/** What Times Square is called, where one looks at it from, and what is told of its places. @module */

const RADIANS = Math.PI / 180;

// A view as a map gives it: where one stands, the bearing one looks along, how far off and how high the middle of the picture lies.
const from = (name, [x, z], up, bearing, [away, high], more) => ({
  name,
  eye: [x, up, z],
  look: [x + Math.sin(bearing * RADIANS) * away, high, z - Math.cos(bearing * RADIANS) * away],
  ...more,
});

/** The best views: the first is where the world opens. */
export const views = [
  from('steps', [52.2, -135.4], 1.6, 207, [190, 34], { hour: 17.75, fov: 56 }),
  from('traffic', [35.4, -96.2], 1.7, 209, [120, 24], { hour: 20.4, rain: 0.35, fov: 58 }),
  from('north', [29, -80], 1.7, 27, [120, 26], { hour: 12.4, fov: 60 }),
  from('clock', [-9, 40], 1.7, 233, [96, 44], { hour: 10.2, fov: 64 }),
  from('wedge', [-56, 112], 1.7, 203, [90, 44], { hour: 21.2, fov: 62 }),
  from('crossing', [1, -9], 1.7, 238, [70, 20], { hour: 14.2, fov: 62 }),
  from('wing', [100, -318], 205, 205, [330, 0], { hour: 18, fov: 50, fly: true }),
];

/** What has a name here, for the map and for whoever looks at it. */
export const places = [
  { name: 'The red steps', kind: 'landmark', x: 48.7, z: -128.6, reach: 14, desc: 'Twenty-seven steps of red glass over the ticket booth. From the top one looks down the whole square.' },
  { name: 'Duffy Square', kind: 'landmark', x: 30, z: -92, reach: 16, desc: 'The northern triangle, between Broadway and Seventh Avenue from 45th to 47th Street.' },
  { name: 'The crossing', kind: 'landmark', x: -3, z: 4, reach: 14, desc: 'Here Broadway cuts Seventh Avenue at seven degrees, and makes the long bow tie of the square.' },
  { name: 'The narrow tower', kind: 'landmark', x: -86, z: 200, reach: 26, desc: 'Built for a newspaper in 1904, six metres wide at its northern end. A ball comes down its pole at every new year.' },
  { name: 'The clock tower', kind: 'landmark', x: -85, z: 96, reach: 30, desc: 'Finished in 1927. It steps back eight times on its way up to four clocks and a globe of glass.' },
  { name: 'The hotel', kind: 'landmark', x: -40, z: -60, reach: 40, desc: 'Two dark slabs with a hall as high as the house between them, over a foot that bows out to the street.' },
  { name: 'The recruiting booth', kind: 'landmark', x: -59, z: 127, reach: 8, desc: 'Soldiers have been signed on at this spot since 1946.' },
]; // prettier-ignore
