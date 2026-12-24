import {
  applyMove,
  applyQuickFinish,
  canMove,
  continueSolution,
  createInitialState,
  generateSolvableLevel,
  MVP_LEVEL_DEFAULTS,
  solveDFS,
  undoMove,
  type GameState,
  type Hint,
  type Move,
} from '@liquify/core';
import { create } from 'zustand';
import { repository } from './repository';

interface LastMove {
  from: number;
  to: number;
}

interface GameStore {
  state: GameState | null;
  /** Moves that lead from the current position to a win; null when it cannot be won. */
  solution: Move[] | null;
  selectedTubeIndex: number | null;
  hintHighlight: Hint | null;
  lastMove: LastMove | null;
  isAnimating: boolean;
  noMovesDialogOpen: boolean;
  recordSaved: boolean;
  actions: {
    init(): void;
    selectTube(index: number): void;
    move(from: number, to: number): void;
    undo(): void;
    hint(): void;
    quickFinish(): void;
    shuffle(): void;
    newGame(): void;
    clearHintHighlight(): void;
    dismissNoMovesDialog(): void;
  };
}

let hintTimer: ReturnType<typeof setTimeout> | null = null;
let animationTimer: ReturnType<typeof setTimeout> | null = null;

function createFreshGame(): Pick<GameStore, 'state' | 'solution'> {
  const state = createInitialState(generateSolvableLevel());
  return { state, solution: solveDFS(state) };
}

function isCurrentLevelConfig(state: GameState): boolean {
  return state.tubes.length === MVP_LEVEL_DEFAULTS.TUBES_TOTAL;
}

function clearHintTimer(): void {
  if (hintTimer !== null) {
    clearTimeout(hintTimer);
    hintTimer = null;
  }
}

function clearAnimationTimer(): void {
  if (animationTimer !== null) {
    clearTimeout(animationTimer);
    animationTimer = null;
  }
}

/** Only a clean win goes to the leaderboard: without undo and hints, once per round. */
function isNewRecord(state: GameState, recordSaved: boolean): boolean {
  return state.status === 'won' && !state.usedAids && !recordSaved;
}

function saveRecord(state: GameState): void {
  const completedAt = Date.now();
  void repository.save({
    moves: state.movesCount,
    completedAt,
    durationMs: Math.max(0, completedAt - state.startedAt),
  }).catch((error: unknown) => {
    console.error('Failed to save Liquify record', error);
  });
}

export const useGameStore = create<GameStore>((set, get) => ({
  state: null,
  solution: null,
  selectedTubeIndex: null,
  hintHighlight: null,
  lastMove: null,
  isAnimating: false,
  noMovesDialogOpen: false,
  recordSaved: false,
  actions: {
    init() {
      const current = get().state;
      if (current !== null && isCurrentLevelConfig(current)) return;
      set({ ...createFreshGame(), recordSaved: false });
    },

    selectTube(index) {
      const current = get().state;
      if (current === null || current.status === 'won' || get().isAnimating) return;

      const selected = get().selectedTubeIndex;
      if (selected === index) {
        set({ selectedTubeIndex: null });
        return;
      }

      if (selected !== null && canMove(current, selected, index)) {
        get().actions.move(selected, index);
        return;
      }

      // First tap, or a tube that cannot be the target: it becomes the new source.
      const tube = current.tubes[index];
      set({ selectedTubeIndex: tube !== undefined && tube.length > 0 ? index : null });
    },

    move(from, to) {
      const current = get().state;
      if (current === null || current.status === 'won' || get().isAnimating) return;
      if (!canMove(current, from, to)) {
        set({ selectedTubeIndex: null });
        return;
      }

      const next = applyMove(current, from, to);
      const solution = continueSolution(get().solution, { from, to }, next);
      const shouldSaveRecord = isNewRecord(next, get().recordSaved);
      const noMovesDialogOpen = solution === null;

      clearHintTimer();
      clearAnimationTimer();
      set({
        state: next,
        solution,
        selectedTubeIndex: null,
        hintHighlight: null,
        lastMove: { from, to },
        isAnimating: true,
        noMovesDialogOpen,
        recordSaved: shouldSaveRecord ? true : get().recordSaved,
      });

      if (shouldSaveRecord) saveRecord(next);

      animationTimer = setTimeout(() => {
        set({ isAnimating: false, lastMove: null });
        animationTimer = null;
      }, 340);
    },

    undo() {
      const current = get().state;
      if (current === null || current.history.length === 0 || get().isAnimating) return;

      clearHintTimer();
      const next = undoMove(current);
      const solution = solveDFS(next);
      set({
        state: next,
        solution,
        selectedTubeIndex: null,
        hintHighlight: null,
        noMovesDialogOpen: solution === null,
      });
    },

    hint() {
      const current = get().state;
      if (current === null || current.status === 'won' || get().isAnimating) return;

      clearHintTimer();
      const [step] = get().solution ?? [];
      const hintHighlight = step === undefined ? null : { from: step.from, to: step.to };
      const next: GameState = { ...current, usedAids: true };
      set({
        state: next,
        selectedTubeIndex: null,
        hintHighlight,
        noMovesDialogOpen: hintHighlight === null,
      });

      if (hintHighlight !== null) {
        hintTimer = setTimeout(() => {
          get().actions.clearHintHighlight();
        }, 2000);
      }
    },

    quickFinish() {
      const current = get().state;
      if (current === null || current.status === 'won' || get().isAnimating) return;

      const next = applyQuickFinish(current);
      if (next === null) return;

      const lastMove = next.history[next.history.length - 1];
      const shouldSaveRecord = isNewRecord(next, get().recordSaved);

      clearHintTimer();
      clearAnimationTimer();
      set({
        state: next,
        solution: [],
        selectedTubeIndex: null,
        hintHighlight: null,
        lastMove: lastMove === undefined ? null : { from: lastMove.from, to: lastMove.to },
        isAnimating: true,
        noMovesDialogOpen: false,
        recordSaved: shouldSaveRecord ? true : get().recordSaved,
      });

      if (shouldSaveRecord) saveRecord(next);

      animationTimer = setTimeout(() => {
        set({ isAnimating: false, lastMove: null });
        animationTimer = null;
      }, 340);
    },

    shuffle() {
      clearHintTimer();
      clearAnimationTimer();
      set({
        ...createFreshGame(),
        selectedTubeIndex: null,
        hintHighlight: null,
        lastMove: null,
        isAnimating: false,
        noMovesDialogOpen: false,
        recordSaved: false,
      });
    },

    newGame() {
      get().actions.shuffle();
    },

    clearHintHighlight() {
      clearHintTimer();
      set({ hintHighlight: null });
    },

    dismissNoMovesDialog() {
      set({ noMovesDialogOpen: false });
    },
  },
}));
