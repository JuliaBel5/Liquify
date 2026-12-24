import { describe, expect, it } from 'vitest';
import {
  applyQuickFinish,
  canQuickFinish,
  createInitialState,
  getQuickFinishMoves,
} from '../src/game.js';
import type { Tube } from '../src/types.js';

function state(tubes: readonly Tube[]) {
  return createInitialState(tubes);
}

describe('quick finish', () => {
  const quickFinishTubes: readonly Tube[] = [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [2, 2, 2, 2],
    [3, 3, 3, 3],
    [4, 4, 4, 4],
    [5, 5, 5],
    [6, 6, 6],
    [7, 7, 7],
    [5, 6],
    [7],
  ];

  it('is available for five complete tubes and three one-block-short tubes', () => {
    const initial = state(quickFinishTubes);

    expect(canQuickFinish(initial)).toBe(true);
    expect(getQuickFinishMoves(initial)).toEqual([
      { from: 8, to: 6, count: 1, color: 6 },
      { from: 8, to: 5, count: 1, color: 5 },
      { from: 9, to: 7, count: 1, color: 7 },
    ]);
  });

  it('completes the board and keeps a clean run clean', () => {
    const initial = state(quickFinishTubes);
    const finished = applyQuickFinish(initial);

    expect(finished).not.toBeNull();
    expect(finished?.status).toBe('won');
    expect(finished?.usedAids).toBe(false);
    expect(finished?.movesCount).toBe(3);
    expect(finished?.history).toHaveLength(3);
    expect(finished?.tubes).toEqual([
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [2, 2, 2, 2],
      [3, 3, 3, 3],
      [4, 4, 4, 4],
      [5, 5, 5, 5],
      [6, 6, 6, 6],
      [7, 7, 7, 7],
      [],
      [],
    ]);
  });

  it('does not make a run clean again after an undo or a hint', () => {
    const finished = applyQuickFinish({ ...state(quickFinishTubes), usedAids: true });

    expect(finished?.status).toBe('won');
    expect(finished?.usedAids).toBe(true);
  });

  it('is available while at most six blocks are left to move', () => {
    const sorted: readonly Tube[] = [[0, 0, 0, 0], [1, 1, 1, 1], [2, 2, 2, 2], [3, 3, 3, 3], [5, 5, 5], [6, 6], [7, 7], [5, 7, 7]];

    expect(getQuickFinishMoves(state([...sorted, [4, 4, 4], [4, 6, 6]])).reduce((sum, { count }) => sum + count, 0)).toBe(6);
    expect(canQuickFinish(state([...sorted, [4, 4], [4, 4, 6, 6]]))).toBe(false);
  });

  it('moves the smaller part of a color onto the bigger one', () => {
    expect(getQuickFinishMoves(state([[0], [0, 0, 0], [1, 1, 1, 1]]))).toEqual([{ from: 0, to: 1, count: 1, color: 0 }]);
  });

  it('is available for any number of complete tubes once only merges are left', () => {
    const initial = state([
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [2, 2, 2, 2],
      [3, 3, 3, 3],
      [4, 4, 4],
      [5, 5, 5],
      [6, 6, 6],
      [7, 7, 7],
      [4, 5, 6],
      [7],
    ]);

    expect(canQuickFinish(initial)).toBe(true);
    expect(applyQuickFinish(initial)?.status).toBe('won');
  });

  it('is unavailable while colors still have to be sorted through an empty tube', () => {
    const initial = state([
      [0, 0, 1, 1],
      [1, 1, 0, 0],
      [2, 2, 2, 2],
      [],
    ]);

    expect(canQuickFinish(initial)).toBe(false);
    expect(applyQuickFinish(initial)).toBeNull();
  });

  it('is unavailable after the win', () => {
    const initial = state([[0, 0, 0, 0], [1, 1, 1, 1], []]);

    expect(getQuickFinishMoves(initial)).toEqual([]);
  });

  it('is unavailable when stray blocks are not exactly the missing colors', () => {
    const initial = state([
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [2, 2, 2, 2],
      [3, 3, 3, 3],
      [4, 4, 4, 4],
      [5, 5, 5],
      [6, 6, 6],
      [7, 7, 7],
      [5, 5],
      [7],
    ]);

    expect(canQuickFinish(initial)).toBe(false);
    expect(getQuickFinishMoves(initial)).toEqual([]);
  });
});
