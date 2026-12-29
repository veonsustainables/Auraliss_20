/** Where the six sensors sit on the drawing of the machine, in the order of journey.sensors: the place, the line to the unit, and where the name stands. */
export const spots: { x: number; y: number; d: string; lx: number; ly: number; end?: boolean }[] = [
  { x: 464, y: 478, d: 'M464 478V249H417V190', lx: -15, ly: -3, end: true },
  { x: 600, y: 478, d: 'M600 478V215H465V190', lx: 15, ly: 4 },
  { x: 350, y: 380, d: 'M350 380V232H369V190', lx: -15, ly: 4, end: true },
  { x: 530, y: 450, d: 'M530 450V232H441V190', lx: 15, ly: -2 },
  { x: 400, y: 340, d: 'M400 340V266H393V190', lx: 13, ly: -17 },
  { x: 150, y: 440, d: 'M150 440V215H345V190', lx: 15, ly: 4 },
];
