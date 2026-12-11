// Simulate the laundry room and persist offline sessions through the iOS bridge.
(() => {
  "use strict";

  const app = window.LaundryLoop;
  const { washerIds, demoWashMs: washMs, demoPickupMs: pickupMs } = app.roomConstants;
  const storageKey = "laundry-loop-offline.v1";
  const nativeStorage = window.webkit?.messageHandlers?.offlineStorage;

  function emptyState(language = "zh", nextId = 1) {
    return { version: 1, language, nextId, clockOffsetMs: 0, sessions: [] };
  }

  async function load() {
    const json = nativeStorage
      ? await nativeStorage.postMessage({ action: "load" })
      : localStorage.getItem(storageKey);
    if (!json) return emptyState();

    try {
      const saved = JSON.parse(json);
      if (saved?.version === 1 && Array.isArray(saved.sessions) &&
          Number.isFinite(saved.clockOffsetMs) && Number.isSafeInteger(saved.nextId) &&
          Object.hasOwn(app.translations, saved.language)) return saved;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    return emptyState();
  }

  async function save(value) {
    const data = JSON.stringify(value);
    if (nativeStorage) {
      await nativeStorage.postMessage({ action: "save", data });
    } else {
      localStorage.setItem(storageKey, data);
    }
  }

  let current = load();

  function room(state) {
    const now = Date.now() + state.clockOffsetMs;
    const sessions = state.sessions.filter(session => session.finishedAt <= now);
    const active = new Map(
      state.sessions.filter(session => session.confirmedAt === null).map(session => [session.washerId, session])
    );
    const washers = washerIds.map(washerId => {
      const washer = active.get(washerId);
      const finished = washer !== undefined && now >= washer.finishedAt;
      return {
        washerId,
        online: true,
        isMine: washer !== undefined,
        status: washer === undefined ? "Available" : finished ? "Awaiting pickup" : "Washing",
        loadWeightGrams: washer === undefined ? 0 : 2400,
        lastSeenAt: now,
        checkInExpiresAt: null,
        cycleKey: washer?.cycleKey ?? null,
        startedAt: washer?.startedAt ?? null,
        washEndsAt: washer?.finishedAt ?? null,
        finishedAt: finished ? washer.finishedAt : null,
        deadlineAt: finished ? washer.deadline : null,
        durationMinutes: washer?.durationMinutes ?? null,
        sessionId: washer?.id ?? null,
      };
    });
    const { ledger } = app.pickupScore(sessions, now);
    return {
      username: "offline-demo",
      language: state.language,
      roomName: app.translations[state.language].locationRoom,
      now,
      washers,
      sessions,
      reservationBlockedUntil: app.reservationBlockedUntil(ledger, now),
    };
  }

  function update(transform) {
    const previous = current;
    const change = previous.then(async state => {
      const next = transform(state);
      await save(next);
      return next;
    });
    current = change.catch(() => previous);
    return change.then(room);
  }

  function startWash(state, washerId, cancel) {
    const snapshot = room(state);
    const washer = snapshot.washers.find(item => item.washerId === washerId);
    if (cancel || washer?.status !== "Available") throw new Error("washerUnavailable");
    if (snapshot.reservationBlockedUntil !== null) throw new Error("reservationBlocked");

    const startedAt = snapshot.now;
    const finishedAt = startedAt + washMs;
    const session = {
      id: "offline-" + state.nextId,
      washerId,
      cycleKey: "quick",
      durationMinutes: 1,
      startedAt,
      finishedAt,
      deadline: finishedAt + pickupMs,
      confirmedAt: null,
    };
    return { ...state, nextId: state.nextId + 1, sessions: [...state.sessions, session] };
  }

  function collectLaundry(state, sessionId) {
    const session = state.sessions.find(item => item.id === sessionId);
    const now = Date.now() + state.clockOffsetMs;
    if (!session || session.finishedAt > now) throw new Error("pickupUnavailable");
    if (session.confirmedAt !== null) return state;

    const sessions = state.sessions.map(item => item === session ? { ...item, confirmedAt: now } : item);
    return { ...state, sessions };
  }

  app.api = {
    state: () => current.then(room),
    setLanguage: language => update(state => ({ ...state, language })),
    checkIn: (washerId, cancel) => update(state => startWash(state, washerId, cancel)),
    pickup: sessionId => update(state => collectLaundry(state, sessionId)),
    advance: () => update(state => ({ ...state, clockOffsetMs: state.clockOffsetMs + 120_000 })),
    reset: () => update(state => emptyState(state.language, state.nextId)),
  };
})();
