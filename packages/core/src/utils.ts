import type { Color, Tube } from './types.js';

export function canonicalKey(tubes: readonly Tube[]): string {
  return tubes.map((tube) => tube.join(',')).sort().join('|');
}

export function cloneTubes(tubes: readonly Tube[]): Tube[] {
  return tubes.map((tube) => [...tube]);
}

export function topColor(tube: Tube): Color | null {
  return tube.length === 0 ? null : tube[tube.length - 1] ?? null;
}

/** How many blocks of the same color lie on top: they are always poured together. */
export function topBlockSize(tube: Tube): number {
  const color = topColor(tube);
  if (color === null) return 0;

  let count = 0;
  for (let index = tube.length - 1; index >= 0; index -= 1) {
    if (tube[index] !== color) break;
    count += 1;
  }
  return count;
}
