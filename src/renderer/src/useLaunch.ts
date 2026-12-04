import { useCallback, useEffect, useReducer } from "react";
import type { LaunchStep, PlayOptions, ProgressEvent } from "../../shared/ipc.js";
import { toFriendlyError, type FriendlyError } from "./errors.js";

/** idle -> preparing -> running -> closed, or error at any point (a failed prepare or a crash) */
export type RunPhase = "idle" | "preparing" | "running" | "closed" | "error";

export interface Progress {
  done: number;
  total: number;
}

export interface LaunchState {
  phase: RunPhase;
  step: LaunchStep;
  /** file counts for the two long steps */
  progress: { game?: Progress; java?: Progress };
  logs: string[];
  error: FriendlyError | null;
  /** what the current or last run was started with */
  run: PlayOptions | null;
}

type Action =
  | { type: "start"; run: PlayOptions }
  | { type: "event"; event: ProgressEvent }
  | { type: "failed"; error: FriendlyError }
  | { type: "reset" }
  | { type: "seed"; patch: Partial<LaunchState> };

const MAX_LOG_LINES = 1000;

const initialState: LaunchState = {
  phase: "idle",
  step: "checks",
  progress: {},
  logs: [],
  error: null,
  run: null,
};

function onEvent(state: LaunchState, event: ProgressEvent): LaunchState {
  switch (event.kind) {
    case "step":
      return { ...state, step: event.step };
    case "assets":
      return { ...state, progress: { ...state.progress, game: { done: event.done, total: event.total } } };
    case "java":
      return { ...state, progress: { ...state.progress, java: { done: event.done, total: event.total } } };
    case "launched":
      return { ...state, phase: "running", step: "launch" };
    case "log":
      return { ...state, logs: [...state.logs.slice(-(MAX_LOG_LINES - 1)), event.line] };
    case "exit":
      return event.code === 0
        ? { ...state, phase: "closed" }
        : {
            ...state,
            phase: "error",
            error: {
              title: "Minecraft closed unexpectedly.",
              hint: `It stopped with code ${event.code}. The game log may say why.`,
            },
          };
  }
}

function reducer(state: LaunchState, action: Action): LaunchState {
  switch (action.type) {
    case "start":
      return { ...initialState, phase: "preparing", run: action.run };
    case "event":
      return onEvent(state, action.event);
    case "failed":
      return { ...state, phase: "error", error: action.error };
    case "reset":
      return { ...initialState };
    case "seed":
      return { ...state, ...action.patch };
  }
}

/** The Play flow: starts a launch over IPC and folds its progress events into one state. */
export function useLaunch(): {
  launch: LaunchState;
  play: (opts: PlayOptions) => Promise<void>;
  reset: () => void;
  seed: (patch: Partial<LaunchState>) => void;
} {
  const [launch, dispatch] = useReducer(reducer, initialState);

  useEffect(() => window.mcl.onProgress((event) => dispatch({ type: "event", event })), []);

  const play = useCallback(async (opts: PlayOptions) => {
    dispatch({ type: "start", run: opts });
    try {
      await window.mcl.play(opts);
    } catch (err: unknown) {
      dispatch({ type: "failed", error: toFriendlyError(err) });
    }
  }, []);

  const reset = useCallback(() => dispatch({ type: "reset" }), []);
  const seed = useCallback((patch: Partial<LaunchState>) => dispatch({ type: "seed", patch }), []);

  return { launch, play, reset, seed };
}
