// Exposes the shared demo scenarios and initial room state.
import demo from "../../../shared/mock.js";

export const {
  CYCLES, SIMULATED_LOAD_GRAMS, SINGLE_ITEM_GRAMS, DEFAULT_GRACE_SEC, DEMO_GRACE_SEC,
  formatClockHHmm, formatCountdownMMSS, createInitialState,
} = demo;
