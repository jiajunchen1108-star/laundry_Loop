// Calculate pickup scores and booking restrictions from a resident's wash history.
(() => {
  "use strict";
  const pickupScorePolicy = Object.freeze({
    startingScore: 80,
    minimum: 0,
    minimumToReserve: 60,
    reservationBlockMs: 3 * 24 * 60 * 60_000,
    maximum: 100,
    onTime: 2,
    overdue: -3,
  });

  function evaluateSessionOutcome(session, asOf = Date.now()) {
    if (!session || typeof session.id !== "string" || !session.id) {
      throw new TypeError("Expected a session with a non-empty string id");
    }
    if (!Number.isFinite(session.deadline) || !Number.isFinite(asOf)) {
      throw new TypeError("Expected finite deadline and asOf timestamps");
    }
    const confirmedAt = session.confirmedAt ?? null;
    if (confirmedAt !== null && !Number.isFinite(confirmedAt)) {
      throw new TypeError("Expected confirmedAt to be null or a finite timestamp");
    }

    if (confirmedAt !== null && confirmedAt <= session.deadline && confirmedAt <= asOf) {
      return { status: "onTime", delta: pickupScorePolicy.onTime, settledAt: confirmedAt };
    }
    if (asOf > session.deadline) {
      return { status: "overdue", delta: pickupScorePolicy.overdue, settledAt: session.deadline + 1 };
    }
    return { status: "active", delta: 0, settledAt: null };
  }

  function pickupScore(sessions, asOf = Date.now()) {
    if (!Number.isFinite(asOf)) {
      throw new TypeError("Expected a finite asOf timestamp");
    }
    if (!Array.isArray(sessions)) {
      throw new TypeError("Expected sessions to be an array");
    }

    const unique = new Map();
    for (const item of sessions) {
      const { id, deadline, confirmedAt = null } = item || {};
      if (
        typeof id !== "string" ||
        !id ||
        !Number.isFinite(deadline) ||
        (confirmedAt !== null && !Number.isFinite(confirmedAt))
      ) {
        throw new TypeError("Expected a session ID and finite timestamps");
      }

      const previous = unique.get(id);
      if (previous && previous.deadline !== deadline) {
        throw new Error("Conflicting pickup deadlines for " + id);
      }

      const times = [previous?.confirmedAt, confirmedAt].filter(Number.isFinite);
      unique.set(id, {
        id,
        washerId: item.washerId,
        deadline,
        confirmedAt: times.length ? Math.min(...times) : null,
      });
    }

    const events = [];
    for (const entry of unique.values()) {
      const outcome = evaluateSessionOutcome(entry, asOf);
      if (outcome.status === "onTime" || outcome.status === "overdue") {
        events.push({
          id: entry.id,
          washerId: entry.washerId,
          at: outcome.settledAt,
          confirmedAt: entry.confirmedAt,
          reason: outcome.status,
        });
      }
    }

    events.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

    let score = pickupScorePolicy.startingScore;
    const ledger = events.map((event) => {
      const before = score;
      score = Math.max(
        pickupScorePolicy.minimum,
        Math.min(pickupScorePolicy.maximum, before + pickupScorePolicy[event.reason])
      );
      return {
        ...event,
        before,
        delta: score - before,
        after: score,
      };
    });

    return { score, ledger };
  }
  function reservationBlockedUntil(ledger, asOf = Date.now()) {
    const { minimumToReserve, reservationBlockMs } = pickupScorePolicy;
    let blockedUntil = 0;
    for (const { at, before, after } of ledger) {
      if (at >= blockedUntil && before >= minimumToReserve && after < minimumToReserve) {
        blockedUntil = at + reservationBlockMs;
      }
    }
    return blockedUntil > asOf ? blockedUntil : null;
  }

  const scoring = { pickupScorePolicy, evaluateSessionOutcome, pickupScore, reservationBlockedUntil };
  if (typeof module === "object" && module.exports) module.exports = scoring;
  else Object.assign(window.LaundryLoop, scoring);
})();
