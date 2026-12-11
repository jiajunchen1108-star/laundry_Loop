// Track reservations, wash cycles and pickups, and build each resident's view of the room.
const { randomUUID } = require("node:crypto");
const { pickupTiming } = require("../../shared/pickupTiming.js");
const { transaction } = require("../db/database.cjs");
const { hashToken, sameHash } = require("./credentials.cjs");
const { displayUsername } = require("./account-service.cjs");
const { pickupScore, reservationBlockedUntil } = require("../../shared/pickupScore.js");
const { hardwareWasher } = require("./devices.cjs");

const { checkInMs: CHECK_IN_MS, standardPickupMs: PICKUP_MS } = require("../../shared/constants.js");
const ONLINE_MS = 45_000;

class RequestError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

function isOnline(washer, now) {
  return washer.last_observed_at !== null && washer.last_observed_at > now - ONLINE_MS;
}

function retainUnreportedCheckIn(db, washer, now) {
  if (washer.checked_in_by === null) return;
  const end = Math.min(washer.check_in_expires, now);
  if (end <= Math.max(washer.checked_in_at, washer.last_observed_at ?? 0)) return;
  db.prepare(`INSERT INTO prior_check_ins (washer_id, username, starts_at, ends_at)
              VALUES (?, ?, ?, ?)`).run(washer.washer_id, washer.checked_in_by, washer.checked_in_at, end);
}

function checkIn(db, washerId, username, cancel = false, now = Date.now()) {
  transaction(db, () => {
    const washer = db.prepare("SELECT * FROM washers WHERE washer_id = ?").get(washerId);
    if (!washer) throw new RequestError(404, "unknownWasher");
    const reserved = washer.check_in_expires > now;
    if (cancel) {
      if (reserved && washer.checked_in_by === username) {
        retainUnreportedCheckIn(db, washer, now);
        db.prepare(`UPDATE washers SET checked_in_by = NULL, checked_in_at = NULL,
                    check_in_expires = NULL WHERE washer_id = ?`).run(washerId);
      } else if (reserved) {
        throw new RequestError(409, "washerUnavailable");
      }
      return;
    }
    if (reserved && washer.checked_in_by === username) return;
    if (reserved || washer.active_session || !isOnline(washer, now) || washer.load_weight !== 0) {
      throw new RequestError(409, "washerUnavailable");
    }
    if (reservationBlock(readFinishedSessions(db, username), now) !== null) {
      throw new RequestError(403, "reservationBlocked");
    }
    retainUnreportedCheckIn(db, washer, now);
    db.prepare(`UPDATE washers SET checked_in_by = ?, checked_in_at = ?, check_in_expires = ?
                WHERE washer_id = ?`).run(username, now, now + CHECK_IN_MS, washerId);
  });
}

function parseReport(body, now) {
  const { phase, observedAt, loadWeightGrams = null } = body;
  const validTime = time => Number.isSafeInteger(time) && time > 0;
  if (!["idle", "washing", "finished"].includes(phase) || !validTime(observedAt) || observedAt > now + 5_000 ||
      !(loadWeightGrams === null || (Number.isSafeInteger(loadWeightGrams) && loadWeightGrams >= 0))) {
    throw new RequestError(400, "invalidTelemetry");
  }
  if (phase === "idle") return { phase, observedAt, loadWeightGrams };

  const { cycleId, startedAt, cycleKey = null, estimatedEndAt = null, finishedAt = null } = body;
  if (typeof cycleId !== "string" || !/^[A-Za-z0-9_.:-]{1,96}$/.test(cycleId) ||
      !validTime(startedAt) || startedAt > observedAt || ![null, "standard", "quick", "other"].includes(cycleKey) ||
      (estimatedEndAt !== null && (!validTime(estimatedEndAt) || estimatedEndAt <= startedAt)) ||
      (phase === "finished"
        ? !validTime(finishedAt) || finishedAt < startedAt || finishedAt > observedAt
        : finishedAt !== null)) {
    throw new RequestError(400, "invalidTelemetry");
  }
  return { phase, observedAt, loadWeightGrams, cycleId, startedAt, cycleKey, estimatedEndAt, finishedAt };
}

function receiveTelemetry(db, washerId, key, body, pickupWindowMs = PICKUP_MS) {
  return transaction(db, () => {
    const washer = db.prepare("SELECT * FROM washers WHERE washer_id = ?").get(washerId);
    if (!washer || !sameHash(hashToken(key), washer.token_hash)) throw new RequestError(401, "invalidDeviceKey");
    const report = parseReport(body, Date.now());
    const { phase, observedAt, loadWeightGrams, cycleId, cycleKey, startedAt, estimatedEndAt, finishedAt } = report;
    const serial = JSON.stringify(report);
    if (observedAt === washer.last_observed_at && serial === washer.last_report) return;
    if (washer.last_observed_at !== null && observedAt <= washer.last_observed_at) throw new RequestError(409, "staleTelemetry");

    if (phase === "idle") {
      if (washer.active_session) throw new RequestError(409, "cycleConflict");
      db.prepare("DELETE FROM prior_check_ins WHERE washer_id = ? AND ends_at <= ?").run(washerId, observedAt);
      db.prepare(`UPDATE washers SET last_observed_at = ?, last_report = ?, load_weight = ?
                  WHERE washer_id = ?`).run(observedAt, serial, loadWeightGrams, washerId);
      return;
    }

    let wash = db.prepare("SELECT * FROM washes WHERE washer_id = ? AND device_cycle_id = ?").get(washerId, cycleId);
    if (wash && wash.picked_up_at !== null) {
      const lastReport = JSON.parse(washer.last_report);
      if (lastReport?.cycleId === cycleId && phase === "finished" && finishedAt === wash.finished_at && startedAt === wash.started_at && loadWeightGrams === 0) {
        if (washer.active_session) throw new RequestError(409, "cycleConflict");
        db.prepare("DELETE FROM prior_check_ins WHERE washer_id = ? AND ends_at <= ?").run(washerId, observedAt);
        db.prepare(`UPDATE washers SET last_observed_at = ?, last_report = ?, load_weight = 0
                    WHERE washer_id = ?`).run(observedAt, serial, washerId);
        return;
      }
      throw new RequestError(409, "cycleConflict");
    }
    if (washer.active_session && washer.active_session !== wash?.id) throw new RequestError(409, "cycleConflict");

    if (!wash) {
      if (washer.last_observed_at !== null && startedAt < washer.last_observed_at) {
        throw new RequestError(409, "cycleConflict");
      }
      const currentOwner = washer.checked_in_by !== null && startedAt >= washer.checked_in_at &&
        startedAt < washer.check_in_expires;
      const username = currentOwner ? washer.checked_in_by : db.prepare(`SELECT username FROM prior_check_ins
        WHERE washer_id = ? AND starts_at <= ? AND ends_at > ?`).get(washerId, startedAt, startedAt)?.username ?? null;
      const id = randomUUID();
      db.prepare(`INSERT INTO washes (id, washer_id, device_cycle_id, username, cycle_key, started_at, estimated_end_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?)`).run(id, washerId, cycleId, username, cycleKey, startedAt, estimatedEndAt);
      wash = { id, started_at: startedAt, finished_at: null };
    }
    if (wash.started_at !== startedAt || (wash.finished_at !== null && wash.finished_at !== finishedAt)) {
      throw new RequestError(409, "cycleConflict");
    }

    const pickedUp = phase === "finished" && loadWeightGrams === 0;
    db.prepare(`UPDATE washes SET cycle_key = COALESCE(?, cycle_key), estimated_end_at = COALESCE(?, estimated_end_at),
                finished_at = ?, deadline_at = COALESCE(deadline_at, ?), picked_up_at = ? WHERE id = ?`).run(
      cycleKey, estimatedEndAt, finishedAt, finishedAt === null ? null : finishedAt + pickupWindowMs,
      pickedUp ? observedAt : null, wash.id,
    );
    db.prepare(`UPDATE washers SET last_observed_at = ?, last_report = ?, load_weight = ?, active_session = ?
                WHERE washer_id = ?`).run(
      observedAt, serial, loadWeightGrams, pickedUp ? null : wash.id, washerId,
    );
    db.prepare(`UPDATE washers SET checked_in_by = NULL, checked_in_at = NULL, check_in_expires = NULL
                WHERE washer_id = ? AND checked_in_at <= ?`).run(washerId, observedAt);
    db.prepare("DELETE FROM prior_check_ins WHERE washer_id = ? AND starts_at <= ?").run(washerId, observedAt);
  });
}

function durationMinutes(start, end) {
  return end === null ? null : Math.ceil((end - start) / 60_000);
}

function readFinishedSessions(db, username) {
  if (username === null) return [];
  return db.prepare(`SELECT id, washer_id, cycle_key, started_at, finished_at,
    deadline_at, picked_up_at FROM washes WHERE username = ? AND finished_at IS NOT NULL ORDER BY finished_at DESC`).all(username)
    .map(wash => ({
      id: wash.id, washerId: wash.washer_id, cycleKey: wash.cycle_key,
      durationMinutes: durationMinutes(wash.started_at, wash.finished_at),
      startedAt: wash.started_at, finishedAt: wash.finished_at, deadline: wash.deadline_at, confirmedAt: wash.picked_up_at,
    }));
}

function reservationBlock(sessions, now) {
  return reservationBlockedUntil(pickupScore(sessions, now).ledger, now);
}

function readState(db, username) {
  const now = Date.now();
  const records = db.prepare(`SELECT w.*, s.id AS session_id, s.username, s.cycle_key, s.started_at,
      s.estimated_end_at, s.finished_at, s.deadline_at FROM washers w
      LEFT JOIN washes s ON s.id = w.active_session ORDER BY w.washer_id`).all();
  const washers = records.map(record => {
    const online = isOnline(record, now);
    const reserved = !record.session_id && record.check_in_expires > now;
    const isMine = username !== null && username === (reserved ? record.checked_in_by : record.username);
    const status = record.session_id
      ? (record.finished_at !== null ? "Awaiting pickup" : "Washing")
      : reserved ? "Checked in" : record.load_weight === 0 ? "Available" : "Unavailable";
    return {
      washerId: record.washer_id, online, status, isMine,
      ...(record.washer_id === hardwareWasher ? { hardware: true } : {}),
      ...pickupTiming(status, record.deadline_at, online ? now : record.last_observed_at),
      loadWeightGrams: record.load_weight, lastSeenAt: record.last_observed_at,
      checkInExpiresAt: reserved ? record.check_in_expires : null,
      cycleKey: record.cycle_key, startedAt: record.started_at,
      washEndsAt: record.estimated_end_at, finishedAt: record.finished_at, deadlineAt: record.deadline_at,
      durationMinutes: durationMinutes(record.started_at, record.finished_at ?? record.estimated_end_at),
      sessionId: isMine ? record.session_id : null,
    };
  });
  const sessions = readFinishedSessions(db, username);
  return {
    username: displayUsername(db, username), now, washers, sessions,
    reservationBlockedUntil: reservationBlock(sessions, now),
    roomName: process.env.LAUNDRY_ROOM_NAME || "宿舍共享洗衣房 / Dorm laundry room",
  };
}

module.exports = { RequestError, checkIn, receiveTelemetry, readState };
