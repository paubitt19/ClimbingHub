export type Cat = 'warmup' | 'fingers' | 'pull' | 'push' | 'shoulders' | 'core' | 'legs' | 'climb' | 'drill' | 'stretch';
export type Tape = 'fingers' | 'power' | 'endurance' | 'body' | 'flex' | 'easy';
export type Equip = 'hangboard' | 'bar' | 'rings' | 'belt' | 'weights' | 'bench' | 'kettlebell' | 'ball' | 'bands' | 'kilter' | 'wall' | 'rope';
export type Evidence = 'strong' | 'moderate' | 'limited' | 'coaching';
export type MaxKey = 'hang' | 'pullup' | 'pinch' | 'bench';
export type StretchArea = 'hips' | 'hamstrings' | 'hipflexors' | 'adductors' | 'upper';
/** How the logged weight is read: added to body weight, or an external weight, or none. */
export type LoadKind = 'added' | 'external' | 'none';

export interface Exercise {
  id: string;
  name: string;
  cat: Cat;
  equip: Equip[];
  /** Muscles counted as one hard set each for weekly volume. */
  muscles: string[];
  steps: string[];
  mistakes: string[];
  easier?: string;
  harder?: string;
  evidence: Evidence;
  refs: string[];
  why?: string;
  load: LoadKind;
  max?: MaxKey;
  mode: 'reps' | 'time' | 'climb';
  sides?: boolean;
  /** Counts as hard finger loading for recovery spacing. */
  hardFingers?: boolean;
  stretch?: StretchArea[];
  alts?: string[];
  custom?: boolean;
  /** Starting values when it is added to a workout. */
  item?: Partial<Item>;
  /** Where in a session it fits best. */
  when?: string;
  /** Coaching pages that describe the method. */
  links?: { by: string; url: string }[];
  /** YouTube id from the video list. */
  video?: string;
}

export interface Item {
  ex: string;
  mode: 'reps' | 'time' | 'repeater' | 'climb' | 'grippy';
  sets: number;
  /** Rep range for `reps`; hangs per set for `repeater`. */
  reps?: [number, number];
  /** Seconds of work per hold or hang. */
  work?: number;
  /** Seconds between hangs inside a repeater set. */
  off?: number;
  /** Rest after each set in seconds. */
  rest: number;
  /** Climbing time. With several sets, the time of one round. */
  minutes?: number;
  /** Climbing against the clock: a new problem every so many seconds, `reps` problems per round. */
  every?: number;
  sides?: boolean;
  pct?: number;
  /** Target reps in reserve (0 = nothing left). */
  rir?: number;
  note?: string;
  test?: MaxKey | 'endurance';
}

export interface Block { title: string; items: Item[] }

export interface Workout {
  id: string;
  name: string;
  tape: Tape;
  place: 'gym' | 'home' | 'any';
  summary: string;
  blocks: Block[];
  refs?: string[];
  evidence?: Evidence;
  custom?: boolean;
}

export interface SetLog { w?: number; reps?: number; sec?: number; rir?: number; skipped?: boolean; bw?: number }
export interface Entry { ex: string; mode: Item['mode']; target?: string; pct?: number; rir?: number; off?: number; test?: Item['test']; sets: SetLog[]; minutes?: number; note?: string }
export interface SessionLog {
  id: string;
  date: string;
  start: number;
  minutes: number;
  title: string;
  tape: Tape;
  workoutId?: string;
  slot?: string;
  week?: number;
  cycle?: number;
  entries: Entry[];
  effort?: number;
  pain?: number;
  notes?: string;
  /** A climbing session logged as a whole, without single climbs. */
  climbing?: ClimbingLog;
  grippy?: GrippyResult;
  /** YouTube id when the session followed a video. */
  video?: string;
}
export type Limiter = 'fingers' | 'pull' | 'pump' | 'technique' | 'head' | 'skin' | 'tired';
export interface ClimbingLog { kinds: ClimbKind[]; climbs?: number; metres?: number; boulder?: string; rope?: string; energy?: 1 | 2 | 3; limits?: Limiter[]; /** Exercise ids of drills and training methods used. */ methods?: string[] }
export interface GrippyResult { sets?: number; hangs?: number; hangSec?: number; kg?: number; done?: number }

export type ClimbKind = 'boulder' | 'kilter' | 'lead' | 'toprope';
export interface Climb {
  id: string; date: string; t: number; kind: ClimbKind; grade: string;
  result: 'flash' | 'send' | 'attempt'; tries: number; angle?: number; name?: string; note?: string;
}

export type TestKey = MaxKey | 'endurance' | 'pancake' | 'frontL' | 'frontR' | 'side' | 'stepL' | 'stepR';
export interface TestLog { id: string; date: string; t: number; key: TestKey; value: number; detail?: string }

export interface BodyLog { id: string; date: string; kg: number }
export interface Planned { id: string; date: string; workoutId: string }

/** Weekly targets for people who do not want a fixed plan. */
export interface Goals { id: 'casual' | 'flex' | 'free'; climb: number; strength: number; stretch: number }
export type VideoKind = 'hips' | 'front' | 'side' | 'body' | 'pilates' | 'core' | 'technique' | 'power';
export interface Video { id: string; title: string; channel: string; kind: VideoKind; minutes?: number; hard?: boolean; climbers?: boolean; note?: string; custom?: boolean }

export interface PlanState {
  /** Missing means the 12-week plan. */
  kind?: 'full' | 'six';
  start: string; cycle: number; week: number; weekStart: string;
  done: Record<string, string>; skipped: Record<string, true>;
  /** Multiplier applied after a training break. */
  ease: number; finished?: boolean;
}

export interface Settings {
  bodyweight: number | null;
  home: Equip[]; gym: Equip[];
  sound: 'mix' | 'loud' | 'off'; voice: boolean; prep: number; step: number;
  edge: number; rpeHints: boolean;
  painToday?: { date: string; level: number };
  /** Set when weekly goals replace the plan. */
  goals?: Goals | null;
  /** Play timer sounds as one audio track, so they can go on with the phone locked. */
  lock?: boolean;
  onboarded: boolean; lastBackup?: number; grippyName?: string;
}
