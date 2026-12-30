import type { ClimbKind } from '../types';
export const FONT = ['3', '4', '4+', '5', '5+', '6A', '6A+', '6B', '6B+', '6C', '6C+', '7A', '7A+', '7B', '7B+', '7C', '7C+', '8A', '8A+', '8B', '8B+', '8C'];
/** UIAA with an approximate French equivalent. Published tables differ by about one step. */
export const UIAA: [string, string][] = [
  ['3', '3'], ['4', '4'], ['5-', '4c'], ['5', '5a'], ['5+', '5b'], ['6-', '5c'], ['6', '6a'], ['6+', '6a+'], ['7-', '6b'], ['7', '6b+'], ['7+', '6c'],
  ['8-', '7a'], ['8', '7a+'], ['8+', '7b'], ['9-', '7b+'], ['9', '7c'], ['9+', '8a'], ['10-', '8a+'], ['10', '8b'], ['10+', '8b+'], ['11-', '8c+'], ['11', '9a'],
];
export const isRope = (k: ClimbKind) => k === 'lead' || k === 'toprope';
export const gradesFor = (k: ClimbKind) => (isRope(k) ? UIAA.map(g => g[0]) : FONT);
export const gradeIndex = (k: ClimbKind, g: string) => gradesFor(k).indexOf(g);
export const french = (g: string) => UIAA.find(u => u[0] === g)?.[1];
export const KIND_LABEL: Record<ClimbKind, string> = { boulder: 'Boulder', kilter: 'Kilter Board', lead: 'Lead', toprope: 'Top rope' };
