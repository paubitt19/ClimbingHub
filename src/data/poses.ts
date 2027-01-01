/** Stick-figure poses. Canvas 200×200, floor at y=176. Limbs are solved with two-bone IK,
 *  so each frame only names the pelvis, torso angle and where hands and feet are. */
export type P = [number, number];
/** Target x, y and bend side (1 or -1). */
export type T = [number, number, (1 | -1)?];
export interface Frame { p: P; t: number; hd?: number; aL: T; aR: T; lL: T; lR: T; fL?: number; fR?: number }
export type Joint = 'handL' | 'handR' | 'pelvis' | 'footL' | 'footR' | 'chest' | 'kneeL' | 'kneeR' | 'elbowL' | 'elbowR';
export type Prop =
  | { k: 'bar'; y: number; x?: number; side?: boolean } | { k: 'edge'; x: number; y: number; w?: number }
  | { k: 'wall'; x: number; top?: number } | { k: 'box'; x: number; y: number; w: number; h: number }
  | { k: 'plate'; at: Joint } | { k: 'db'; at: Joint } | { k: 'kb'; at: Joint } | { k: 'ball'; at: Joint }
  | { k: 'band'; from: Joint | P; to: Joint | P } | { k: 'ring'; at: Joint } | { k: 'barbell'; at: Joint } | { k: 'block'; at: Joint }
  | { k: 'holds'; pts: P[] } | { k: 'lean'; x1: number; x2: number } | { k: 'mat' } | { k: 'nofloor' } | { k: 'rope'; from: P; to: Joint } | { k: 'towel'; at: Joint } | { k: 'arrow'; d: string };
export interface Pose { v?: 'f' | 's'; f: Frame[]; hi?: string[]; props?: Prop[]; ms?: number }
export type Grip = 'half' | 'open' | 'pinch' | 'glide' | 'ext';

const stand = (x = 100): Pick<Frame, 'p' | 't' | 'lL' | 'lR'> => ({ p: [x, 105], t: 0, lL: [x - 10, 175, 1], lR: [x + 10, 175, -1] });
const hang = (y = 22, py = 112): Frame => ({ p: [100, py], t: 0, aL: [80, y, -1], aR: [120, y, 1], lL: [94, py + 69, 1], lR: [106, py + 69, -1], fL: 200, fR: 160 });
const climb: Pose = { v: 'f', props: [{ k: 'nofloor' }, { k: 'holds', pts: [[62, 48], [138, 28], [146, 74], [58, 96], [66, 150], [134, 128], [100, 14], [100, 184], [158, 170], [40, 20]] }],
  f: [{ p: [98, 104], t: 4, aL: [62, 50, -1], aR: [146, 76, 1], lL: [68, 150, 1], lR: [134, 128, -1], fL: 240, fR: 110 },
    { p: [106, 94], t: 6, aL: [62, 50, -1], aR: [138, 30, 1], lL: [68, 150, 1], lR: [134, 128, -1], fL: 240, fR: 110 }], hi: ['foreL', 'foreR', 'upperR'], ms: 1400 };
const board: Pose = { v: 's', props: [{ k: 'nofloor' }, { k: 'lean', x1: 152, x2: 57 }, { k: 'holds', pts: [[78, 44], [65, 20], [131, 144], [142, 165], [108, 100]] }],
  f: [{ p: [102, 130], t: -26, aL: [80, 46, 1], aR: [79, 45, 1], lL: [128, 145, 1], lR: [138, 163, 1], fL: 40, fR: 40 },
    { p: [94, 112], t: -28, aL: [80, 46, 1], aR: [65, 22, 1], lL: [128, 145, 1], lR: [138, 163, 1], fL: 40, fR: 40 }], hi: ['foreR', 'upperR', 'torso'], ms: 1100 };
const traverse: Pose = { v: 'f', props: [{ k: 'nofloor' }, { k: 'holds', pts: [[40, 60], [74, 54], [108, 60], [142, 54], [170, 62], [50, 146], [84, 150], [118, 146], [152, 150]] }],
  f: [{ p: [80, 106], t: 0, aL: [42, 60, -1], aR: [108, 60, 1], lL: [52, 146, 1], lR: [118, 146, -1], fL: 240, fR: 120 },
    { p: [106, 106], t: 0, aL: [74, 56, -1], aR: [142, 56, 1], lL: [84, 150, 1], lR: [152, 150, -1], fL: 240, fR: 120 }], hi: ['foreL', 'foreR'], ms: 1500 };
const rope: Pose = { ...climb, props: [...climb.props!, { k: 'rope', from: [100, 14], to: 'pelvis' }] };

/* Technique drills: the highlighted limb shows what to pay attention to. */
const up0 = climb.f[0], up1 = climb.f[1];
const DRILL_POSES: Record<string, Pose> = {
  quietfeet: { ...climb, props: [...climb.props!, { k: 'arrow', d: 'M146 96V116m-6-8 6 8 6-8' }], f: [{ ...up0, lR: [134, 112, -1] }, { ...up0, lR: [134, 124, -1] }], hi: ['thighR', 'shinR'], ms: 1500 },
  hoverhands: { ...climb, f: [{ ...up1, aR: [136, 42, 1] }, { ...up1, aR: [139, 38, 1] }], hi: ['upperR', 'foreR'], ms: 1500 },
  straightarms: { v: 'f', props: [{ k: 'nofloor' }, { k: 'holds', pts: [[64, 40], [136, 40], [66, 158], [136, 158], [100, 14], [34, 92], [168, 96], [100, 188]] }], f: [{ p: [100, 130], t: 0, aL: [64, 42, -1], aR: [136, 42, 1], lL: [66, 158, 1], lR: [136, 158, -1], fL: 240, fR: 120 }, { p: [92, 128], t: -4, aL: [64, 42, -1], aR: [136, 42, 1], lL: [66, 158, 1], lR: [136, 158, -1], fL: 240, fR: 120 }], hi: ['upperL', 'foreL', 'upperR', 'foreR'], ms: 1700 },
  slowclimb: { ...climb, f: [up0, { ...up0, p: [102, 99], aR: [144, 52, 1] }, up1, { ...up0, p: [102, 99], aR: [144, 52, 1] }], hi: ['torso'], ms: 2600 },
  rooting: { ...climb, props: [...climb.props!, { k: 'arrow', d: 'M84 156V180m-6-8 6 8 6-8' }], f: [{ ...up0, p: [100, 100] }, { ...up0, p: [82, 104], t: 2 }], hi: ['thighL', 'shinL'], ms: 1500 },
  downclimb: { ...climb, props: [...climb.props!, { k: 'arrow', d: 'M180 60V104m-8-10 8 10 8-10' }], f: [{ ...up1, lR: [134, 128, -1] }, { ...up0, p: [100, 114], lR: [150, 166, -1], fR: 110 }], hi: ['thighR', 'shinR'], ms: 1500 },
  flagging: { v: 'f', props: [{ k: 'nofloor' }, { k: 'holds', pts: [[60, 52], [126, 24], [84, 170], [30, 110], [100, 196], [170, 60]] }], f: [{ p: [90, 100], t: 10, aL: [60, 54, -1], aR: [126, 38, 1], lL: [84, 168, 1], lR: [158, 130, -1], fL: 240, fR: 100 }, { p: [92, 104], t: 4, aL: [60, 54, -1], aR: [122, 60, 1], lL: [84, 168, 1], lR: [104, 168, -1], fL: 240, fR: 140 }], hi: ['thighR', 'shinR'], ms: 1500 },
  deadpoint: { ...climb, props: [...climb.props!, { k: 'arrow', d: 'M176 104V58m-8 10 8-10 8 10' }], f: [{ ...up0, p: [104, 120], t: 0, aR: [146, 76, 1] }, { ...up0, p: [106, 88], t: 6, aR: [138, 30, 1] }], hi: ['thighL', 'thighR', 'torso'], ms: 750 },
  routeread: { v: 's', props: [{ k: 'wall', x: 176, top: 8 }, { k: 'holds', pts: [[168, 24], [168, 62], [168, 98], [168, 140]] }], f: [{ ...stand(74), hd: -12, aL: [110, 40, 1], aR: [112, 62, 1] }, { ...stand(74), hd: -18, aL: [112, 62, 1], aR: [106, 28, 1] }], hi: ['upperR', 'foreR', 'upperL', 'foreL'], ms: 1100 },
  threeways: { ...climb, f: [up1, { ...up1, p: [90, 96], t: 10, lR: [150, 166, -1], fR: 110 }, { ...up1, p: [112, 92], t: -4, aL: [62, 50, -1], lL: [60, 98, 1], fL: 250 }], hi: ['thighL', 'shinL', 'thighR', 'shinR'], ms: 1500 },
  filmself: { v: 's', props: [{ k: 'wall', x: 176, top: 8 }, { k: 'holds', pts: [[168, 24], [168, 62], [168, 98], [168, 140]] }, { k: 'block', at: 'handR' }], f: [{ ...stand(74), aL: [106, 62, 1], aR: [110, 60, 1] }], hi: ['foreR', 'foreL'] },
  updownup: { ...rope, props: [...rope.props!, { k: 'arrow', d: 'M180 150V52m-8 10 8-10 8 10' }] },
};

export const POSES: Record<string, Pose> = {
  ...DRILL_POSES, onminute: climb, pyramid: climb, shortlinks: board, ninety: traverse,
  pulse: { v: 'f', ms: 450, f: [{ p: [100, 105], t: 0, aL: [80, 104, 1], aR: [120, 104, -1], lL: [94, 175, 1], lR: [106, 175, -1] }, { p: [100, 98], t: 0, aL: [72, 14, -1], aR: [128, 14, 1], lL: [68, 164, 1], lR: [132, 164, -1] }], hi: ['shinL', 'shinR'] },
  pullapart: { v: 'f', f: [{ ...stand(), aL: [86, 68, -1], aR: [114, 68, 1] }, { ...stand(), aL: [40, 62, -1], aR: [160, 62, 1] }], props: [{ k: 'band', from: 'handL', to: 'handR' }], hi: ['upperL', 'upperR'] },
  armcircles: { v: 's', f: [{ ...stand(), aL: [100, 12, 1], aR: [104, 12, 1] }, { ...stand(), aL: [146, 60, 1], aR: [148, 62, 1] }, { ...stand(), aL: [100, 108, 1], aR: [96, 108, 1] }, { ...stand(), aL: [54, 62, -1], aR: [52, 60, -1] }], hi: ['upperR', 'foreR'], ms: 500 },
  scappull: { v: 'f', f: [hang(20, 116), hang(20, 106)], props: [{ k: 'bar', y: 20 }, { k: 'nofloor' }], hi: ['torso', 'upperL', 'upperR'], ms: 1200 },
  legswing: { v: 's', f: [{ p: [100, 105], t: 0, aL: [150, 74, 1], aR: [150, 78, 1], lL: [100, 175, -1], lR: [52, 154, -1], fR: 150 }, { p: [100, 105], t: 0, aL: [150, 74, 1], aR: [150, 78, 1], lL: [100, 175, -1], lR: [156, 142, -1], fR: 60 }], props: [{ k: 'wall', x: 154, top: 50 }], hi: ['thighR', 'shinR'], ms: 800 },
  squatopen: { v: 'f', f: [{ p: [100, 144], t: 0, aL: [88, 124, 1], aR: [112, 124, -1], lL: [66, 175, 1], lR: [134, 175, -1] }, { p: [100, 144], t: 4, aL: [84, 140, 1], aR: [128, 50, 1], lL: [66, 175, 1], lR: [134, 175, -1] }], hi: ['thighL', 'thighR'], ms: 1500 },
  fingerramp: { v: 's', f: [{ p: [84, 118], t: 10, aL: [106, 32, 1], aR: [107, 32, 1], lL: [92, 175, -1], lR: [80, 175, -1] }, { p: [90, 122], t: 6, aL: [106, 32, 1], aR: [107, 32, 1], lL: [92, 175, -1], lR: [82, 175, -1] }], props: [{ k: 'edge', x: 104, y: 20 }], hi: ['foreR', 'foreL'], ms: 1500 },
  easyclimb: climb, volume: climb, freeclimb: climb, limit: board, kilterlimit: board, intervals: climb, fourbyfour: climb,
  traverseint: traverse, easytraverse: traverse, routes: rope, project: rope,

  maxhang: { v: 'f', f: [hang(26, 118)], props: [{ k: 'edge', x: 60, y: 12, w: 80 }, { k: 'plate', at: 'pelvis' }, { k: 'nofloor' }], hi: ['foreL', 'foreR'] },
  openhang: { v: 'f', f: [hang(26, 118)], props: [{ k: 'edge', x: 60, y: 12, w: 80 }, { k: 'plate', at: 'pelvis' }, { k: 'nofloor' }], hi: ['foreL', 'foreR'] },
  repeater: { v: 'f', f: [hang(26, 118), { ...hang(26, 118), aL: [70, 110, 1], aR: [130, 110, -1], p: [100, 118] }], props: [{ k: 'edge', x: 60, y: 12, w: 80 }, { k: 'nofloor' }], hi: ['foreL', 'foreR'], ms: 1800 },
  grippy: { v: 'f', f: [hang(26, 118)], props: [{ k: 'edge', x: 60, y: 12, w: 80 }, { k: 'nofloor' }], hi: ['foreL', 'foreR'] },
  pinchhang: { v: 'f', f: [hang(26, 118)], props: [{ k: 'edge', x: 60, y: 12, w: 80 }, { k: 'nofloor' }], hi: ['foreL', 'foreR'] },
  lighthang: { v: 's', f: [{ p: [88, 116], t: 8, aL: [106, 34, 1], aR: [107, 34, 1], lL: [92, 175, -1], lR: [80, 175, -1] }], props: [{ k: 'edge', x: 104, y: 22 }], hi: ['foreR', 'foreL'] },
  edgelift: { v: 's', f: [{ p: [86, 128], t: 38, aL: [122, 142, 1], aR: [122, 144, 1], lL: [104, 175, -1], lR: [98, 175, -1] }, { p: [97, 106], t: 6, aL: [108, 112, 1], aR: [110, 112, 1], lL: [104, 175, -1], lR: [98, 175, -1] }], props: [{ k: 'kb', at: 'handR' }], hi: ['foreR'], ms: 1400 },
  pinchlift: { v: 's', f: [{ p: [86, 128], t: 38, aL: [92, 118, 1], aR: [122, 142, 1], lL: [104, 175, -1], lR: [98, 175, -1] }, { p: [97, 106], t: 6, aL: [92, 104, 1], aR: [112, 112, 1], lL: [104, 175, -1], lR: [98, 175, -1] }], props: [{ k: 'block', at: 'handR' }], hi: ['foreR'], ms: 1400 },
  platepinch: { v: 's', f: [{ p: [94, 106], t: 2, aL: [94, 110, 1], aR: [98, 111, 1], lL: [74, 172, -1], lR: [118, 174, -1], fL: 120 }, { p: [104, 106], t: 2, aL: [102, 110, 1], aR: [106, 111, 1], lL: [126, 174, -1], lR: [82, 172, -1], fR: 120 }], props: [{ k: 'block', at: 'handR' }], hi: ['foreR'], ms: 900 },

  wpullup: { v: 'f', f: [hang(20, 114), { p: [100, 74], t: 0, aL: [76, 20, -1], aR: [124, 20, 1], lL: [94, 142, 1], lR: [106, 142, -1], fL: 200, fR: 160 }], props: [{ k: 'bar', y: 20 }, { k: 'plate', at: 'pelvis' }, { k: 'nofloor' }], hi: ['upperL', 'upperR', 'torso'], ms: 1400 },
  pullup: { v: 'f', f: [hang(20, 114), { p: [100, 74], t: 0, aL: [76, 20, -1], aR: [124, 20, 1], lL: [94, 142, 1], lR: [106, 142, -1], fL: 200, fR: 160 }], props: [{ k: 'bar', y: 20 }, { k: 'nofloor' }], hi: ['upperL', 'upperR', 'torso'], ms: 1400 },
  powerpull: { v: 'f', f: [hang(20, 114), { p: [100, 60], t: 0, aL: [72, 22, -1], aR: [128, 22, 1], lL: [94, 128, 1], lR: [106, 128, -1], fL: 200, fR: 160 }], props: [{ k: 'bar', y: 22 }, { k: 'nofloor' }, { k: 'arrow', d: 'M168 110V60m-7 9 7-9 7 9' }], hi: ['upperL', 'upperR', 'torso'], ms: 550 },
  lockoff: { v: 'f', f: [{ p: [104, 86], t: -4, aL: [84, 34, -1], aR: [126, 34, 1], lL: [98, 154, 1], lR: [112, 154, -1], fL: 200, fR: 160 }], props: [{ k: 'bar', y: 34 }, { k: 'nofloor' }], hi: ['upperR', 'foreR'] },
  row: { v: 's', f: [{ p: [66, 112], t: 72, hd: 80, aL: [116, 144, 1], aR: [106, 146, 1], lL: [84, 146, -1], lR: [58, 175, -1], fL: 270 }, { p: [66, 112], t: 72, hd: 80, aL: [116, 144, 1], aR: [84, 116, -1], lL: [84, 146, -1], lR: [58, 175, -1], fL: 270 }], props: [{ k: 'box', x: 74, y: 148, w: 60, h: 28 }, { k: 'kb', at: 'handR' }], hi: ['upperR', 'torso'], ms: 1300 },
  ringrow: { v: 's', f: [{ p: [92, 136], t: 58, hd: 50, aL: [136, 64, 1], aR: [138, 64, 1], lL: [28, 172, 1], lR: [26, 172, 1], fL: 20, fR: 20 }, { p: [86, 118], t: 48, hd: 42, aL: [134, 74, 1], aR: [136, 74, 1], lL: [28, 172, 1], lR: [26, 172, 1], fL: 20, fR: 20 }], props: [{ k: 'ring', at: 'handR' }], hi: ['upperR', 'torso'], ms: 1300 },
  curl: { v: 's', f: [{ ...stand(), aL: [104, 109, 1], aR: [108, 109, 1] }, { ...stand(), aL: [120, 66, 1], aR: [122, 68, 1] }], props: [{ k: 'db', at: 'handR' }], hi: ['upperR'], ms: 1300 },

  bench: { v: 's', f: [{ p: [92, 134], t: -90, hd: -90, aL: [50, 86, 1], aR: [52, 86, 1], lL: [122, 175, -1], lR: [126, 175, -1] }, { p: [92, 134], t: -90, hd: -90, aL: [58, 122, 1], aR: [60, 122, 1], lL: [122, 175, -1], lR: [126, 175, -1] }], props: [{ k: 'box', x: 22, y: 141, w: 82, h: 8 }, { k: 'box', x: 34, y: 149, w: 6, h: 27 }, { k: 'box', x: 86, y: 149, w: 6, h: 27 }, { k: 'barbell', at: 'handR' }], hi: ['upperR', 'torso'], ms: 1400 },
  pushup: { v: 's', f: [{ p: [92, 140], t: 68, hd: 74, aL: [134, 174, 1], aR: [136, 174, 1], lL: [26, 170, 1], lR: [26, 170, 1], fL: 150, fR: 150 }, { p: [92, 160], t: 84, hd: 84, aL: [134, 174, -1], aR: [136, 174, -1], lL: [26, 170, 1], lR: [26, 170, 1], fL: 150, fR: 150 }], hi: ['upperR', 'torso'], ms: 1300 },
  dip: { v: 'f', f: [{ p: [100, 100], t: 0, aL: [76, 104, -1], aR: [124, 104, 1], lL: [94, 166, 1], lR: [106, 166, -1], fL: 200, fR: 160 }, { p: [100, 124], t: 0, aL: [74, 104, -1], aR: [126, 104, 1], lL: [92, 176, -1], lR: [108, 176, 1], fL: 200, fR: 160 }], props: [{ k: 'ring', at: 'handL' }, { k: 'ring', at: 'handR' }, { k: 'nofloor' }], hi: ['upperL', 'upperR'], ms: 1400 },
  press: { v: 'f', f: [{ ...stand(), aL: [72, 52, -1], aR: [128, 52, 1] }, { ...stand(), aL: [82, 13, -1], aR: [118, 13, 1] }], props: [{ k: 'db', at: 'handL' }, { k: 'db', at: 'handR' }], hi: ['upperL', 'upperR'], ms: 1400 },
  triceps: { v: 's', f: [{ ...stand(90), t: 6, aL: [118, 74, -1], aR: [120, 74, -1] }, { ...stand(90), t: 6, aL: [104, 108, -1], aR: [106, 108, -1] }], props: [{ k: 'band', from: [128, 14], to: 'handR' }], hi: ['upperR'], ms: 1200 },

  lateral: { v: 'f', f: [{ ...stand(), aL: [78, 108, -1], aR: [122, 108, 1] }, { ...stand(), aL: [40, 62, -1], aR: [160, 62, 1] }], props: [{ k: 'db', at: 'handL' }, { k: 'db', at: 'handR' }], hi: ['upperL', 'upperR'], ms: 1400 },
  facepull: { v: 's', f: [{ ...stand(80), aL: [128, 52, 1], aR: [130, 52, 1] }, { ...stand(80), aL: [96, 44, 1], aR: [98, 44, 1] }], props: [{ k: 'wall', x: 182, top: 20 }, { k: 'band', from: [182, 48], to: 'handR' }], hi: ['upperR'], ms: 1300 },
  extrot: { v: 'f', f: [{ ...stand(), aL: [80, 108, -1], aR: [106, 86, 1] }, { ...stand(), aL: [80, 108, -1], aR: [142, 82, 1] }], props: [{ k: 'band', from: [30, 86], to: 'handR' }, { k: 'wall', x: 30, top: 50 }], hi: ['foreR'], ms: 1200 },
  wristcurl: { v: 's', f: [{ p: [66, 136], t: 24, aL: [98, 132, 1], aR: [122, 128, 1], lL: [104, 175, -1], lR: [100, 175, -1] }, { p: [66, 136], t: 24, aL: [98, 132, 1], aR: [122, 120, 1], lL: [104, 175, -1], lR: [100, 175, -1] }], props: [{ k: 'box', x: 38, y: 144, w: 40, h: 32 }, { k: 'db', at: 'handR' }], hi: ['foreR'], ms: 1300 },

  hollow: { v: 's', f: [{ p: [98, 166], t: -76, hd: -62, aL: [14, 136, 1], aR: [12, 138, 1], lL: [166, 146, -1], lR: [166, 148, -1], fL: 75, fR: 75 }], hi: ['torso'], props: [{ k: 'mat' }] },
  legraise: { v: 's', f: [{ p: [100, 114], t: 0, aL: [102, 22, 1], aR: [102, 22, 1], lL: [102, 183, -1], lR: [102, 184, -1], fL: 150, fR: 150 }, { p: [94, 112], t: -14, aL: [102, 22, 1], aR: [102, 22, 1], lL: [158, 82, -1], lR: [158, 84, -1], fL: 50, fR: 50 }], props: [{ k: 'bar', y: 20, x: 102, side: true }, { k: 'nofloor' }], hi: ['torso', 'thighR'], ms: 1500 },
  lever: { v: 's', f: [{ p: [112, 108], t: -86, hd: -74, aL: [74, 56, 1], aR: [74, 56, 1], lL: [138, 80, -1], lR: [140, 82, -1], fL: 90, fR: 90 }], props: [{ k: 'bar', y: 53, x: 74, side: true }, { k: 'nofloor' }], hi: ['torso', 'upperR'] },
  sideplank: { v: 's', f: [{ p: [92, 148], t: 62, hd: 62, aL: [132, 175, -1], aR: [131, 78, 1], lL: [22, 173, 1], lR: [22, 169, 1] }], hi: ['torso'], props: [{ k: 'mat' }] },
  bodysaw: { v: 's', f: [{ p: [96, 148], t: 78, hd: 80, aL: [160, 174, -1], aR: [162, 174, -1], lL: [28, 170, 1], lR: [28, 170, 1], fL: 150, fR: 150 }, { p: [80, 150], t: 78, hd: 80, aL: [160, 174, -1], aR: [162, 174, -1], lL: [12, 170, 1], lR: [12, 170, 1], fL: 150, fR: 150 }], hi: ['torso'], ms: 1400 },
  ballslam: { v: 's', f: [{ ...stand(), aL: [106, 14, 1], aR: [108, 14, 1] }, { p: [80, 132], t: 44, aL: [128, 144, 1], aR: [130, 144, 1], lL: [92, 175, -1], lR: [102, 175, -1] }], props: [{ k: 'ball', at: 'handR' }], hi: ['torso'], ms: 800 },

  cossack: { v: 'f', f: [{ p: [100, 112], t: 0, aL: [92, 78, -1], aR: [108, 78, 1], lL: [58, 175, 1], lR: [142, 175, -1] }, { p: [70, 144], t: 8, aL: [72, 112, -1], aR: [92, 110, 1], lL: [56, 175, 1], lR: [146, 173, -1], fR: 30 }], hi: ['thighR', 'shinR'], ms: 1500 },
  rdl: { v: 's', f: [{ ...stand(98), aL: [106, 108, 1], aR: [108, 108, 1], lL: [98, 175, -1], lR: [102, 175, -1] }, { p: [76, 108], t: 66, hd: 66, aL: [112, 138, 1], aR: [114, 138, 1], lL: [96, 175, -1], lR: [100, 175, -1] }], props: [{ k: 'kb', at: 'handR' }], hi: ['thighR'], ms: 1500 },
  copenhagen: { v: 's', f: [{ p: [92, 142], t: -66, hd: -62, aL: [50, 175, 1], aR: [52, 76, 1], lL: [150, 172, -1], lR: [162, 146, -1] }], props: [{ k: 'box', x: 150, y: 150, w: 40, h: 26 }], hi: ['thighR', 'shinR'] },
  goodmorning: { v: 's', f: [{ p: [64, 166], t: 4, aL: [82, 124, 1], aR: [84, 124, 1], lL: [135, 168, -1], lR: [135, 172, -1], fL: 15, fR: 15 }, { p: [64, 166], t: 58, hd: 62, aL: [114, 140, 1], aR: [112, 142, 1], lL: [135, 168, -1], lR: [135, 172, -1], fL: 15, fR: 15 }], hi: ['thighR', 'shinR'], ms: 1600 },
  liftoff: { v: 'f', f: [{ ...stand(), aL: [66, 60, -1], aR: [134, 60, 1], lR: [112, 175, 1] }, { ...stand(), aL: [66, 60, -1], aR: [134, 60, 1], lR: [140, 124, -1], fR: 120 }], props: [{ k: 'arrow', d: 'M166 160v-36m-7 9 7-9 7 9' }], hi: ['thighR'], ms: 1500 },
  horse: { v: 'f', f: [{ p: [100, 136], t: 0, aL: [90, 100, -1], aR: [110, 100, 1], lL: [50, 175, 1], lR: [150, 175, -1] }], hi: ['thighL', 'thighR'] },

  frog: { v: 's', f: [{ p: [72, 140], t: 80, hd: 82, aL: [140, 173, -1], aR: [142, 174, -1], lL: [46, 171, -1], lR: [44, 172, -1], fL: 270, fR: 270 }, { p: [56, 147], t: 78, hd: 82, aL: [130, 173, -1], aR: [132, 174, -1], lL: [44, 171, -1], lR: [42, 172, -1], fL: 270, fR: 270 }], props: [{ k: 'mat' }], hi: ['thighR', 'thighL'], ms: 2200 },
  butterfly: { v: 'f', f: [{ p: [100, 160], t: 0, aL: [94, 168, -1], aR: [106, 168, 1], lL: [96, 172, 1], lR: [104, 172, -1] }], props: [{ k: 'mat' }], hi: ['thighL', 'thighR'] },
  pancake: { v: 'f', f: [{ p: [100, 164], t: 0, aL: [84, 160, -1], aR: [116, 160, 1], lL: [32, 172, 1], lR: [168, 172, -1], fL: 340, fR: 20 }], props: [{ k: 'mat' }], hi: ['thighL', 'thighR', 'shinL', 'shinR'] },
  sidesplit: { v: 'f', f: [{ p: [100, 146], t: 0, aL: [84, 146, -1], aR: [116, 146, 1], lL: [40, 175, 1], lR: [160, 175, -1] }, { p: [100, 154], t: 0, aL: [84, 146, -1], aR: [116, 146, 1], lL: [34, 175, 1], lR: [166, 175, -1] }], props: [{ k: 'box', x: 76, y: 148, w: 14, h: 28 }, { k: 'box', x: 110, y: 148, w: 14, h: 28 }], hi: ['thighL', 'thighR'], ms: 2200 },
  hipflexor: { v: 's', f: [{ p: [88, 138], t: 0, aL: [110, 134, 1], aR: [112, 134, 1], lL: [122, 175, -1], lR: [42, 172, -1], fR: 270 }, { p: [96, 140], t: -4, aL: [116, 136, 1], aR: [118, 136, 1], lL: [122, 175, -1], lR: [42, 172, -1], fR: 270 }], props: [{ k: 'mat' }], hi: ['thighR'], ms: 2200 },
  couch: { v: 's', f: [{ p: [72, 138], t: 4, aL: [98, 134, 1], aR: [100, 134, 1], lL: [112, 175, -1], lR: [38, 144, -1], fR: 330 }], props: [{ k: 'wall', x: 34, top: 60 }, { k: 'mat' }], hi: ['thighR'] },
  halfsplit: { v: 's', f: [{ p: [80, 138], t: 34, hd: 40, aL: [120, 150, 1], aR: [122, 152, 1], lR: [146, 172, -1], lL: [48, 172, -1], fR: 10, fL: 270 }, { p: [76, 138], t: 58, hd: 58, aL: [130, 158, 1], aR: [132, 160, 1], lR: [146, 172, -1], lL: [48, 172, -1], fR: 10, fL: 270 }], props: [{ k: 'mat' }], hi: ['thighR', 'shinR'], ms: 2200 },
  lyingham: { v: 's', f: [{ p: [104, 168], t: -88, hd: -86, aL: [96, 130, 1], aR: [98, 128, 1], lL: [174, 170, -1], lR: [130, 104, -1], fL: 10, fR: 330 }, { p: [104, 168], t: -88, hd: -86, aL: [92, 128, 1], aR: [94, 126, 1], lL: [174, 170, -1], lR: [114, 100, -1], fL: 10, fR: 320 }], props: [{ k: 'mat' }, { k: 'band', from: 'footR', to: 'handR' }], hi: ['thighR', 'shinR'], ms: 2200 },
  frontsplit: { v: 's', f: [{ p: [98, 152], t: 4, aL: [112, 146, 1], aR: [84, 146, -1], lR: [160, 172, -1], lL: [36, 172, -1], fR: 15, fL: 270 }, { p: [98, 160], t: 4, aL: [112, 146, 1], aR: [84, 146, -1], lR: [164, 172, -1], lL: [32, 172, -1], fR: 15, fL: 270 }], props: [{ k: 'box', x: 106, y: 148, w: 14, h: 28 }, { k: 'box', x: 76, y: 148, w: 14, h: 28 }], hi: ['thighR', 'thighL', 'shinR'], ms: 2200 },
  lizard: { v: 's', f: [{ p: [88, 144], t: 62, hd: 62, aL: [124, 174, 1], aR: [128, 174, 1], lR: [128, 175, -1], lL: [24, 172, 1], fL: 150 }, { p: [90, 152], t: 74, hd: 72, aL: [146, 174, -1], aR: [148, 174, -1], lR: [128, 175, -1], lL: [26, 172, 1], fL: 150 }], props: [{ k: 'mat' }], hi: ['thighR', 'thighL'], ms: 2200 },
  pigeon: { v: 's', f: [{ p: [92, 162], t: 12, aL: [118, 172, 1], aR: [120, 173, 1], lR: [102, 173, -1], lL: [24, 173, 1], fL: 270, fR: 90 }, { p: [92, 162], t: 62, hd: 66, aL: [150, 172, 1], aR: [152, 173, 1], lR: [102, 173, -1], lL: [24, 173, 1], fL: 270, fR: 90 }], props: [{ k: 'mat' }], hi: ['thighR', 'shinR'], ms: 2400 },
  highstep: { v: 's', f: [{ p: [92, 106], t: 6, aL: [142, 62, 1], aR: [144, 66, 1], lL: [88, 175, -1], lR: [126, 126, -1] }, { p: [108, 102], t: 4, aL: [142, 58, 1], aR: [144, 62, 1], lL: [92, 173, -1], lR: [126, 126, -1], fL: 110 }], props: [{ k: 'box', x: 118, y: 129, w: 30, h: 47 }, { k: 'wall', x: 150, top: 20 }], hi: ['thighR'], ms: 2200 },
  lat: { v: 's', f: [{ p: [62, 138], t: 76, hd: 88, aL: [146, 130, 1], aR: [148, 130, 1], lL: [40, 172, -1], lR: [38, 173, -1], fL: 270, fR: 270 }, { p: [60, 138], t: 90, hd: 98, aL: [146, 130, 1], aR: [148, 130, 1], lL: [40, 172, -1], lR: [38, 173, -1], fL: 270, fR: 270 }], props: [{ k: 'box', x: 136, y: 133, w: 40, h: 43 }, { k: 'mat' }], hi: ['upperR', 'torso'], ms: 2200 },
  chest: { v: 'f', f: [{ ...stand(94), aL: [76, 108, -1], aR: [130, 38, 1] }], props: [{ k: 'box', x: 133, y: 10, w: 8, h: 166 }], hi: ['upperR', 'torso'] },
  forearm: { v: 's', f: [{ ...stand(80), aL: [122, 72, 1], aR: [128, 62, 1] }], hi: ['foreR'] },
};

export const GRIPS: Record<string, Grip[]> = {
  maxhang: ['half'], openhang: ['open'], repeater: ['half', 'open'], grippy: ['half', 'open'], lighthang: ['half', 'open'], fingerramp: ['half', 'open'],
  pinchlift: ['pinch'], platepinch: ['pinch'], pinchhang: ['pinch'], edgelift: ['half'], fingerglide: ['glide'], fingerext: ['ext'],
};
