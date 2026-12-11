// Build repeatable room and wash-history fixtures for classroom and offline demos.
const { pickupTiming, formatClockHHmm, formatCountdownMMSS } = require("./pickupTiming.js");
const roomConstants = require("./constants.js");
const { demoWashMs, demoPickupMs } = roomConstants;

const now = Date.now();
const pickupFinishedAt = now - 25_000;
const previousFinishedAt = now - 60 * 60_000;
const pickupSessionId = "mock-test1-01";

const available = {
  online: true,
  status: "Available",
  isMine: false,
  loadWeightGrams: 0,
  lastSeenAt: now - 1_000,
  checkInExpiresAt: null,
  cycleKey: null,
  startedAt: null,
  washEndsAt: null,
  finishedAt: null,
  deadlineAt: null,
  durationMinutes: null,
  sessionId: null,
};

const washers = [
  {
    ...available,
    washerId: "01",
    status: "Awaiting pickup",
    isMine: true,
    loadWeightGrams: 2400,
    cycleKey: "quick",
    startedAt: pickupFinishedAt - demoWashMs,
    washEndsAt: pickupFinishedAt,
    finishedAt: pickupFinishedAt,
    deadlineAt: pickupFinishedAt + demoPickupMs,
    durationMinutes: 1,
    sessionId: pickupSessionId,
  },
  {
    ...available,
    washerId: "02",
    status: "Washing",
    isMine: true,
    loadWeightGrams: 2400,
    cycleKey: "quick",
    startedAt: now - 15_000,
    washEndsAt: now + 45_000,
    durationMinutes: 1,
    sessionId: "mock-test1-02",
  },
  { ...available, washerId: "03" },
].map(washer => ({ ...washer, ...pickupTiming(washer.status, washer.deadlineAt, now) }));

const sessions = [
  {
    id: pickupSessionId,
    washerId: "01",
    cycleKey: "quick",
    durationMinutes: 1,
    startedAt: pickupFinishedAt - demoWashMs,
    finishedAt: pickupFinishedAt,
    deadline: pickupFinishedAt + demoPickupMs,
    confirmedAt: null,
  },
  {
    id: "mock-test1-03",
    washerId: "03",
    cycleKey: "quick",
    durationMinutes: 1,
    startedAt: previousFinishedAt - demoWashMs,
    finishedAt: previousFinishedAt,
    deadline: previousFinishedAt + demoPickupMs,
    confirmedAt: previousFinishedAt + 20_000,
  },
];

const mockState = {
  username: "test1",
  reservationBlockedUntil: null,
  gracePeriodSec: demoPickupMs / 1000,
  now,
  washers,
  sessions,
  roomName: "宿舍共享洗衣房 / Dorm laundry room",
};

const CYCLES = [
  { key: "standard", durationSec: 40 * 60, displayMinutes: 40 },
  { key: "quick", durationSec: 20 * 60, displayMinutes: 20 },
  { key: "demo10s", durationSec: roomConstants.demoWashMs / 1000, displayMinutes: 1 },
];

const SIMULATED_LOAD_GRAMS = 2400;
const SINGLE_ITEM_GRAMS = 120;

const DEFAULT_GRACE_SEC = roomConstants.standardPickupMs / 1000;
const DEMO_GRACE_SEC = 15;

function createInitialState(options = {}) {
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  const demoMode = options.demoMode || "ontime";
  const gracePeriodSec = Number.isFinite(options.gracePeriodSec)
    ? options.gracePeriodSec
    : demoMode === "overdue15s" || demoMode === "washing10s"
      ? DEMO_GRACE_SEC
      : DEFAULT_GRACE_SEC;

  if (demoMode === "washing10s") {
    return {
      updatedAt: now,
      gracePeriodSec,
      demoMode,
      activeWasherId: null,
      lastCompletedSessionId: null,
      washers: [
        {
          washerId: "01",
          status: "Available",
          loadWeightGrams: 0,
          sessionId: null,
          pickupDeadline: "",
          minutesLeft: 0,
          isMine: false,
          isOverdue: false,
          cycleKey: "standard",
          durationMinutes: 40,
          startedAt: null,
          washEndsAt: null,
          finishedAt: null,
          deadlineAt: null,
          secondsLeft: 0,
          ownerName: "",
        },
        {
          washerId: "02",
          status: "Available",
          loadWeightGrams: 0,
          sessionId: null,
          pickupDeadline: "",
          minutesLeft: 0,
          isMine: false,
          isOverdue: false,
          cycleKey: "standard",
          durationMinutes: 40,
          startedAt: null,
          washEndsAt: null,
          finishedAt: null,
          deadlineAt: null,
          secondsLeft: 0,
          ownerName: "",
        },
        {
          washerId: "03",
          status: "Washing",
          loadWeightGrams: SIMULATED_LOAD_GRAMS,
          sessionId: `session-03-${now - 22 * 60 * 1000}`,
          pickupDeadline: "",
          minutesLeft: 0,
          isMine: false,
          isOverdue: false,
          cycleKey: "standard",
          durationMinutes: 40,
          startedAt: now - 22 * 60 * 1000,
          washEndsAt: now + 18 * 60 * 1000,
          finishedAt: null,
          deadlineAt: null,
          secondsLeft: 0,
          ownerName: "Room 408",
        },
      ],
      sessions: [],
    };
  }

  const remainSec = demoMode === "overdue15s" ? 15 : 7 * 60;
  const finishedAt = now - (gracePeriodSec - remainSec) * 1000;
  const startedAt = finishedAt - 40 * 60 * 1000;
  const deadlineAt = now + remainSec * 1000;
  const sessionId = `session-01-${Math.floor(startedAt / 1000)}`;

  return {
    updatedAt: now,
    gracePeriodSec,
    demoMode,
    activeWasherId: "01",
    lastCompletedSessionId: null,
    washers: [
      {
        washerId: "01",
        status: "Awaiting pickup",
        loadWeightGrams: SIMULATED_LOAD_GRAMS,
        pickupDeadline: formatClockHHmm(deadlineAt),
        minutesLeft: Math.ceil(remainSec / 60),
        isMine: true,
        isOverdue: false,
        cycleKey: "standard",
        durationMinutes: 40,
        startedAt,
        washEndsAt: finishedAt,
        finishedAt,
        deadlineAt,
        secondsLeft: remainSec,
        ownerName: "Me",
        sessionId,
      },
      {
        washerId: "02",
        status: "Available",
        loadWeightGrams: 0,
        sessionId: null,
        pickupDeadline: "",
        minutesLeft: 0,
        isMine: false,
        isOverdue: false,
        cycleKey: "standard",
        durationMinutes: 40,
        startedAt: null,
        washEndsAt: null,
        finishedAt: null,
        deadlineAt: null,
        secondsLeft: 0,
        ownerName: "",
      },
      {
        washerId: "03",
        status: "Washing",
        loadWeightGrams: SIMULATED_LOAD_GRAMS,
        sessionId: `session-03-${now - 22 * 60 * 1000}`,
        pickupDeadline: "",
        minutesLeft: 0,
        isMine: false,
        isOverdue: false,
        cycleKey: "standard",
        durationMinutes: 40,
        startedAt: now - 22 * 60 * 1000,
        washEndsAt: now + 18 * 60 * 1000,
        finishedAt: null,
        deadlineAt: null,
        secondsLeft: 0,
        ownerName: "Room 408",
      },
    ],
    sessions: [
      {
        id: sessionId,
        washerId: "01",
        cycleKey: "standard",
        durationMinutes: 40,
        startedAt,
        finishedAt,
        deadline: deadlineAt,
        confirmedAt: null,
      },
    ],
  };
}

const laundry = {
  washerId: "01",
  status: "Awaiting pickup",
  pickupDeadline: "16:30",
  minutesLeft: 7,
};

module.exports = {
  washers, sessions, mockState,
  CYCLES, SIMULATED_LOAD_GRAMS, SINGLE_ITEM_GRAMS, DEFAULT_GRACE_SEC, DEMO_GRACE_SEC,
  formatClockHHmm, formatCountdownMMSS, createInitialState,
};
