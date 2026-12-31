import type { Goals, Video, VideoKind } from '../types';
export const VIDEO_KIND: Record<VideoKind, string> = { hips: 'Hips', front: 'Front splits', side: 'Side splits', body: 'Whole body', pilates: 'Pilates', core: 'Core' };
/* Titles and channels were checked with YouTube on 31 December 2026. Lengths come from the title, thumbnail or description, and are left out where neither gives one. */
export const VIDEOS: Video[] = [
  { id: 'FIXJZhQz4V8', title: 'Lower Body Flexibility Follow Along', channel: 'Lattice Training', kind: 'hips', minutes: 6, climbers: true, note: 'Short hip and leg routine for busy days.' },
  { id: 'mKUle2yBYq0', title: 'The Bare Minimum Flexibility Routine for Climbers', channel: 'Lattice Training', kind: 'hips', climbers: true },
  { id: '2MZ-FiEJCdE', title: 'Flexibility Follow Along for Lower Body, Level 1', channel: 'Lattice Training', kind: 'hips', minutes: 10, climbers: true, note: 'Little equipment. Start here before level 3.' },
  { id: '1jS8VxASYyI', title: 'Flexibility Follow Along for Lower Body, Level 3', channel: 'Lattice Training', kind: 'hips', minutes: 10, climbers: true, hard: true },
  { id: 'SI3EFOTDeAc', title: '15 Min Mobility Routine for Climbers', channel: 'Tom Peto Training', kind: 'hips', minutes: 15, climbers: true },
  { id: 'BaC_qthApZc', title: 'Strong and Flexible Hips: Frogging and High Stepping', channel: 'Yoga with Ieva Luna', kind: 'hips', minutes: 27, climbers: true, note: 'Hip strength and range for high feet.' },
  { id: '8tIwzXzee-U', title: '30 Min Hip Mobility for Climbers: High Stepping and Frogging', channel: 'Yoga with Ieva Luna', kind: 'hips', minutes: 30, climbers: true },
  { id: 'm_XEo-iecCs', title: '20 Minute Front Splits Routine', channel: 'Tom Merrick', kind: 'front', minutes: 20 },
  { id: 'cjgZ2inHtRI', title: 'How I Get My Front Splits in 20 Minutes (as a Stiff Guy)', channel: 'Strength Side Follow Alongs', kind: 'front', minutes: 20 },
  { id: 'jv7ZEfmcFQU', title: '20 Min Daily Splits Stretch for Front Splits', channel: 'Sophie Lavers Yoga', kind: 'front', minutes: 20 },
  { id: 'pq3X3Gl4nzE', title: '20 Minute Middle Split Flexibility Routine', channel: 'Tom Merrick', kind: 'side', minutes: 20, note: 'Includes contract–relax work in the split.' },
  { id: 'KAHvl6xNMSU', title: '20 Minute Middle Splits Follow Along', channel: 'Tom Morrison', kind: 'side', minutes: 20, note: 'Suitable for all levels.' },
  { id: 'HtAZy0nqaZw', title: '20 Minute Stretch Routine for Middle Splits', channel: 'Chanon Finley', kind: 'side', minutes: 20 },
  { id: 'OviXPGXJnwo', title: '15 Minute Pancake Flexibility Workout, No Talking', channel: 'Move With Mike', kind: 'side', minutes: 15 },
  { id: 'L_xrDAtykMI', title: '15 Minute Beginner Stretch Flexibility Routine', channel: 'Tom Merrick', kind: 'body', minutes: 15 },
  { id: '7yOtsZNU4Us', title: 'Yoga For Climbers: Flexibility and Balance', channel: 'Yoga With Adriene', kind: 'body', minutes: 30, climbers: true },
  { id: 'jWX6m6SMQYE', title: '30 Min Yoga for Rock Climbers: Shoulders, Hips and Core', channel: 'Yoga with Kassandra', kind: 'body', minutes: 30, climbers: true },
  { id: '5c0zHGF9f04', title: '30 Min Deep Stretch Yin Yoga: Hips and Shoulders', channel: 'Yin Yoga with Katie', kind: 'body', minutes: 30, note: 'Slow, long holds. Good for a rest day.' },
  { id: 'C3LB3Qszx2I', title: '30 Min Morning Pilates, Full Body (Moderate)', channel: 'Move With Nicole', kind: 'pilates', minutes: 30 },
  { id: 'hgPPy_zNtlU', title: '30 Min Pilates Workout, Classical Mat Inspired', channel: 'Move With Nicole', kind: 'pilates', minutes: 30 },
  { id: 'wixVPIv2xcg', title: '40 Min Yoga Pilates Workout, Full Body Flow', channel: 'Move With Nicole', kind: 'pilates', minutes: 40 },
  { id: 'NXtxjMjMs0Y', title: '45 Min Full Body Workout, Intermediate Pilates', channel: 'Move With Nicole', kind: 'pilates', minutes: 45 },
  { id: 'GTZioQTSy8o', title: '40 Min Full Body Workout, Intermediate/Advanced Pilates', channel: 'Move With Nicole', kind: 'pilates', minutes: 40, hard: true },
  { id: 'w7Q8CSLXM3M', title: 'Challenging Pilates Mat Class, Total Body', channel: 'Nicole Pearce Movement', kind: 'pilates', minutes: 45, hard: true },
  { id: 'yc-rdX3pYak', title: '6 Minute Calisthenics Core Workout', channel: 'Summerfunfitness', kind: 'core', minutes: 6, note: 'No talking. Easier and harder versions are shown.' },
  { id: 'KV7Kp8P1twg', title: 'Can You Last 10 Minutes? Hollow Body Abs', channel: 'Chala Moves', kind: 'core', minutes: 10, hard: true, note: '40 seconds on, 20 off.' },
  { id: 'gTOqv-wDg_w', title: '10-Minute Calisthenics Routine for Climbers', channel: 'Lattice Training', kind: 'core', minutes: 10, climbers: true },
  { id: 'vWuGrSz6kFs', title: '30 Minute Mobility and Core Workout', channel: 'School of Calisthenics', kind: 'core', minutes: 30 },
];
export const ARTICLES: { title: string; by: string; url: string }[] = [
  { title: 'Improve your pancake', by: 'Lattice Training', url: 'https://latticetraining.com/blog/flexibility-for-climbers-improve-your-pancake' },
  { title: 'Improve your side split', by: 'Lattice Training', url: 'https://latticetraining.com/blog/flexibility-for-climbers-how-to-improve-your-side-split' },
  { title: 'Improve your front split', by: 'Lattice Training', url: 'https://latticetraining.com/blog/flexibility-for-climbers-improve-your-front-split' },
  { title: 'Improve your pike', by: 'Lattice Training', url: 'https://latticetraining.com/blog/flexibility-for-climbing-improve-your-pike' },
  { title: '20-minute front split routine, written out', by: 'Bodyweight Warrior', url: 'https://www.bodyweightwarrior.co.uk/blog/20-min-front-split-flexibility-routine/' },
  { title: '15-minute pancake routine, written out', by: 'Bodyweight Warrior', url: 'https://www.bodyweightwarrior.co.uk/blog/15-min-pancake-flexibility-routine' },
  { title: 'Hip mobility for climbers', by: 'The Climbing Doctor', url: 'https://theclimbingdoctor.com/hip-mobility-a-climbers-secret-weapon-2/' },
];
export const GOAL_NAME: Record<Goals['id'], string> = { casual: 'Casual weeks', flex: 'Flexibility first', free: 'No plan' };
export const GOAL_PRESET: Record<Goals['id'], Goals> = { casual: { id: 'casual', climb: 2, strength: 1, stretch: 2 }, flex: { id: 'flex', climb: 1, strength: 1, stretch: 4 }, free: { id: 'free', climb: 0, strength: 0, stretch: 0 } };
/** Finds the video id in any common YouTube link. */
export const youtubeId = (s: string): string | undefined => /(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live)\/)([\w-]{11})(?![\w-])/.exec(s)?.[1];
