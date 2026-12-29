/**
 * How high the streets among the staff's houses lie: the second street, which falls twenty metres from the south to the north, the lanes off it, the car parks and the western boulevard under
 * its bank. The height file sees the crowns of the wood there and stands up to six metres too high. Read from photographs, good to about a metre.
 * @module
 */
/** Rows for `holdHeights`, as those of the slope. */
export const STREET_LEVELS = [
  { line: '1,-623 31,-665 58,-679', y: [-37.9, -39.8] }, // the second street
  { line: '60,-681 76,-702 90,-716', y: [-39.9, -41.3] },
  { line: '90,-716 109,-735 116,-746', y: [-41.3, -43.9] },
  { line: '116,-746 125,-769 118,-802 120,-819', y: [-43.9, -49.4] },
  { line: '120,-819 133,-833', y: [-49.4, -51] },
  { line: '133,-833 183,-859 204,-877', y: [-51, -57.2] },
  { line: '204,-877 246,-924', y: [-57.2, -57.9] },
  { line: '60,-679 107,-660 119,-640', y: [-39.9, -38.6] }, // the lane to the courts
  { line: '119,-640 120,-590', y: [-38.6, -36.6] },
  { line: '134,-619 165,-618 188,-616', y: [-38.6, -41.6] },
  { line: '76,-702 122,-697 161,-693', y: [-41, -41.2] }, // the street behind the school
  { line: '142,-660 142,-630', y: [-38.7, -38.6] }, // the courts
  { line: '172,-672 172,-632', y: [-41.3, -40.9] }, // between the lane and the loop
  { line: '202,-690 204,-620', y: [-44, -44.4] },
  { line: '193,-746 194,-716', y: [-46, -45] }, // the school
  { line: '150,-748 152,-722', y: [-45.4, -43.6] },
  { line: '178,-794 142,-793 128,-774', y: [-45.9, -46.8] }, // the car park at the north, the upper one behind it
  { line: '221,-833 172,-831 146,-829', y: [-51.6, -51.2] },
  { line: '36,-644 100,-626', y: [-38.4, -38.4] }, // the long block on the corner
  { line: '-38,-600 -52,-690', y: [-38.2, -43] }, // the boulevard
  { line: '-48,-703 -23,-754', y: [-44.2, -50.5] },
  { line: '-20,-757 4,-778 31,-812 60,-848', y: [-51.2, -63.4] },
];
