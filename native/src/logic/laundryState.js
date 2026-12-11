// Computes washer timing, active sessions and simulated pickup state.
import { DEFAULT_GRACE_SEC, DEMO_GRACE_SEC, formatClockHHmm } from "../data/mock.js";
import { pickupTiming } from "../../data/pickupTiming.js";

export function mark1RoomView(state, now) {
  const washers = state.washers.map(washer => {
    const seen = washer.online ? now : Number.isFinite(washer.lastSeenAt) ? Math.min(now, washer.lastSeenAt) : null;
    const waiting = washer.status === "Awaiting pickup" && Number.isFinite(washer.deadlineAt);
    const timeLeft = waiting && Number.isFinite(seen) ? washer.deadlineAt - seen : null;
    const timing = pickupTiming(washer.status, washer.deadlineAt, seen);
    return {
      ...washer,
      pickupDeadline: washer.pickupDeadline ?? timing.pickupDeadline,
      minutesLeft: timing.minutesLeft,
      secondsLeft: timeLeft === null ? 0 : Math.max(0, Math.ceil(timeLeft / 1000)),
      isOverdue: timeLeft !== null && timeLeft < 0,
    };
  });
  return { ...state, updatedAt: state.now, washers };
}

export function getMyLaundryForWasher({ washers, sessions }, washerId) {
  const washer = washers.find(item => item.washerId === washerId);
  if (washer?.isMine && washer.status !== "Available") {
    return { myActiveWasher: washer, lastCompletedSession: null };
  }

  let lastCompletedSession = null;
  if (washer?.status === "Available") {
    for (const session of sessions) {
      if (session.washerId === washerId && Number.isFinite(session.confirmedAt) &&
          (!lastCompletedSession || session.confirmedAt > lastCompletedSession.confirmedAt)) {
        lastCompletedSession = session;
      }
    }
  }
  return { myActiveWasher: null, lastCompletedSession };
}

export function getWasherTiming(washer, now) {
  const washing = washer.status === "Washing";
  if (!washing && washer.status !== "Awaiting pickup") return null;

  const start = washing ? washer.startedAt : washer.finishedAt;
  const end = washing ? washer.washEndsAt : washer.deadlineAt;
  const at = washer.online !== false ? now : Math.min(now, washer.lastSeenAt ?? NaN);
  if (![start, end, at].every(Number.isFinite) || end <= start) return null;

  const elapsed = Math.min(1, Math.max(0, (at - start) / (end - start)));
  const remainingSeconds = Math.max(0, Math.ceil((end - at) / 1000));
  return {
    end,
    remainingSeconds,
    progress: washing ? elapsed : 1 - elapsed,
    urgent: !washing && remainingSeconds <= 60,
  };
}

export function restoreDrumWeights(state) {
  const washers = state.washers.map(washer => {
    const occupied = washer.status !== "Available";
    const grams = washer.loadWeightGrams;
    const loadWeightGrams = Number.isSafeInteger(grams) && grams >= 0 ? grams : occupied ? null : 0;
    const sessionId = washer.sessionId ?? (occupied ? `session-${washer.washerId}-${washer.startedAt ?? washer.finishedAt ?? state.updatedAt}` : null);
    return { ...washer, loadWeightGrams, sessionId };
  });
  return { ...state, washers };
}

export function advanceStateByClock(prev, nowMs, { trackSeconds = true } = {}) {
  let changed = false;
  let nextSessions = prev.sessions;

  const nextWashers = prev.washers.map((w) => {
    if (w.status === "Washing" && Number.isFinite(w.washEndsAt) && nowMs >= w.washEndsAt) {
      changed = true;
      const finishedAt = w.washEndsAt;
      const graceSec = w.cycleKey === "demo10s" ? DEMO_GRACE_SEC : prev.gracePeriodSec ?? DEFAULT_GRACE_SEC;
      const deadlineAt = finishedAt + graceSec * 1000;
      const secLeft = Math.max(0, Math.ceil((deadlineAt - nowMs) / 1000));
      const sessionId = w.sessionId || `session-${w.washerId}-${Math.floor((w.startedAt || finishedAt) / 1000)}`;

      if (w.isMine) {
        const exists = nextSessions.some((s) => s.id === sessionId);
        if (!exists) {
          nextSessions = [
            {
              id: sessionId,
              washerId: w.washerId,
              cycleKey: w.cycleKey || "standard",
              durationMinutes: w.durationMinutes || 40,
              startedAt: w.startedAt || finishedAt - 40 * 60 * 1000,
              finishedAt,
              deadline: deadlineAt,
              confirmedAt: null,
            },
            ...nextSessions,
          ];
        }
      }

      return {
        ...w,
        loadWeightGrams: w.loadWeightGrams > 0 ? w.loadWeightGrams : null,
        status: "Awaiting pickup",
        pickupDeadline: formatClockHHmm(deadlineAt),
        minutesLeft: secLeft > 0 ? Math.ceil(secLeft / 60) : 0,
        secondsLeft: secLeft,
        finishedAt,
        deadlineAt,
        isOverdue: nowMs > deadlineAt,
        sessionId,
      };
    }

    if (w.status === "Awaiting pickup" && Number.isFinite(w.deadlineAt)) {
      const secLeft = Math.max(0, Math.ceil((w.deadlineAt - nowMs) / 1000));
      const minLeft = secLeft > 0 ? Math.ceil(secLeft / 60) : 0;
      const overdue = nowMs > w.deadlineAt;
      if ((trackSeconds && secLeft !== w.secondsLeft) || minLeft !== w.minutesLeft || overdue !== w.isOverdue) {
        changed = true;
        return {
          ...w,
          secondsLeft: secLeft,
          minutesLeft: minLeft,
          isOverdue: overdue,
        };
      }
    }

    return w;
  });

  if (!changed) {
    return prev;
  }

  return {
    ...prev,
    updatedAt: nowMs,
    washers: nextWashers,
    sessions: nextSessions,
  };
}

export function applyDrumWeight(state, washerId, sessionId, grams, now) {
  if (!Number.isSafeInteger(grams) || grams < 0) return state;
  const current = advanceStateByClock(state, now);
  const washer = current.washers.find(item => item.washerId === washerId);
  if (!washer || washer.status === "Available" || washer.sessionId !== sessionId) return current;

  const emptyAfterWash = washer.status === "Awaiting pickup" && grams === 0;
  if (!emptyAfterWash && washer.loadWeightGrams === grams) return current;
  let next = { ...washer, loadWeightGrams: grams };
  if (emptyAfterWash) {
    next = {
      ...next, status: "Available", sessionId: null, isMine: false, ownerName: "",
      startedAt: null, washEndsAt: null, finishedAt: null, deadlineAt: null,
      pickupDeadline: "", minutesLeft: 0, secondsLeft: 0, isOverdue: false,
    };
  }
  const stateWithWeight = {
    ...current, updatedAt: now,
    washers: current.washers.map(item => item.washerId === washerId ? next : item),
  };
  if (!emptyAfterWash || !washer.isMine) return stateWithWeight;
  return {
    ...stateWithWeight,
    activeWasherId: current.activeWasherId === washerId ? null : current.activeWasherId,
    lastCompletedSessionId: sessionId,
    sessions: current.sessions.map(session =>
      session.id === sessionId && session.confirmedAt == null ? { ...session, confirmedAt: now } : session
    ),
  };
}
