// Feed simulated wash events and physical sensor readings into the same room.
const { randomBytes, randomUUID } = require("node:crypto");
const { openLabDatabase, transaction } = require("../db/database.cjs");
const { hashPassword, hashToken } = require("./credentials.cjs");
const { checkIn, readState, receiveTelemetry, RequestError } = require("./laundry-service.cjs");
const { washerIds, hardwareWasher } = require("./devices.cjs");
const { demoWashMs: WASH_MS, demoPickupMs: PICKUP_WINDOW_MS } = require("../../shared/constants.js");
const PHASE_LABELS = { idle: "Available", washing: "Washing", finished: "Awaiting pickup" };

async function createLab(onRoomChanged = () => {}, { autoStartReserved = true } = {}) {
  const { db, close } = openLabDatabase();
  try {
    const lab = await initializeLab(db, onRoomChanged, autoStartReserved);
    return { ...lab, close };
  } catch (error) {
    close();
    throw error;
  }
}

async function initializeLab(db, onRoomChanged, autoStartReserved) {
  const machines = new Map();
  const residentExists = db.prepare("SELECT 1 FROM residents WHERE username = ?");
  const addResident = db.prepare(`INSERT INTO residents (username, password_hash) VALUES (?, ?)
    ON CONFLICT(username) DO NOTHING`);
  for (const username of ["tester", "test1", "test2"]) {
    if (!residentExists.get(username)) addResident.run(username, await hashPassword("laundry-test-only"));
  }

  function send(id, machine, report, when, notify = true) {
    const previous = machine.report;
    const observedAt = Math.max(when, (previous?.observedAt ?? 0) + 1);
    const next = { ...report, observedAt };
    receiveTelemetry(db, id, machine.key, next, PICKUP_WINDOW_MS);
    machine.report = next;
    if (notify && previous) {
      const phaseChanged = previous.phase !== next.phase;
      if (phaseChanged) {
        const transition = `${PHASE_LABELS[previous.phase]} → ${PHASE_LABELS[next.phase]}`;
        console.info(`[${new Date(observedAt).toISOString()}] Washer ${id}: ${transition} (${next.loadWeightGrams} g)`);
      }
      if (phaseChanged || previous.loadWeightGrams !== next.loadWeightGrams) {
      onRoomChanged();
      }
    }
  }

  const loadWasher = db.prepare(`INSERT INTO washers (washer_id, token_hash) VALUES (?, ?)
    ON CONFLICT(washer_id) DO UPDATE SET token_hash = excluded.token_hash
    RETURNING last_report`);
  transaction(db, () => {
    for (const id of washerIds) {
      const key = randomBytes(32).toString("base64url");
      const tokenHash = hashToken(key);
      const saved = loadWasher.get(id, tokenHash).last_report;
      machines.set(id, { key, report: saved === null ? null : JSON.parse(saved) });
    }
  });
  const started = Date.now();
  for (const [id, machine] of machines) {
    if (id === hardwareWasher) continue;
    const report = machine.report;
    if (!report || (report.phase === "finished" && report.loadWeightGrams === 0)) {
      send(id, machine, { phase: "idle", loadWeightGrams: 0 }, started, false);
    } else if (report.phase === "washing" && Number.isFinite(report.estimatedEndAt) && started >= report.estimatedEndAt) {
      finishWash(id, machine, started, false);
    } else {
      send(id, machine, report, started, false);
    }
  }

  function startWash(id, machine, now, measuredWeight) {
    const startedAt = Math.max(now, machine.report.observedAt + 1);
    send(id, machine, {
      phase: "washing", cycleId: randomUUID(), startedAt, estimatedEndAt: startedAt + WASH_MS,
      cycleKey: "quick", loadWeightGrams: measuredWeight ?? (machine.report.loadWeightGrams || 2400),
    }, startedAt);
  }

  function finishWash(id, machine, now, notify = true) {
    const report = machine.report;
    const finishedAt = Math.max(report.startedAt + 1, Math.min(now, report.estimatedEndAt ?? now));
    send(id, machine, { ...report, phase: "finished", finishedAt }, now, notify);
  }

  function emptyDrum(id, machine, now) {
    send(id, machine, { ...machine.report, loadWeightGrams: 0 }, now, false);
    send(id, machine, { phase: "idle", loadWeightGrams: 0 }, now);
  }

  const reservations = db.prepare("SELECT washer_id FROM washers WHERE checked_in_by IS NOT NULL AND check_in_expires > ?");
  const reservationOwner = db.prepare("SELECT checked_in_by FROM washers WHERE washer_id = ? AND check_in_expires > ?");

  function tick() {
    const now = Date.now();
    const reserved = new Set(reservations.all(now).map(row => row.washer_id));
    for (const [id, machine] of machines) {
      if (id === hardwareWasher) continue;
      const report = machine.report;
      if (autoStartReserved && report.phase === "idle" && reserved.has(id)) {
        startWash(id, machine, now);
      } else if (report.phase === "washing" && Number.isFinite(report.estimatedEndAt) && now >= report.estimatedEndAt) {
        finishWash(id, machine, now);
      } else if (now - report.observedAt >= 5000) {
        send(id, machine, report, now);
      }
    }
  }

  function control(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new RequestError(400, "invalidControl");
    const { washerId, action, username, loadWeightGrams } = input;
    const machine = machines.get(washerId);
    if (!machine) throw new RequestError(404, "unknownWasher");
    if (washerId === hardwareWasher) throw new RequestError(409, "hardwareWasher");
    const report = machine.report;
    const now = Date.now();

    switch (action) {
      case "start": {
        if (username !== undefined && !["test1", "test2"].includes(username)) throw new RequestError(400, "invalidControl");
        if (loadWeightGrams !== undefined && (!Number.isSafeInteger(loadWeightGrams) || loadWeightGrams < 1 || loadWeightGrams > 5000)) {
          throw new RequestError(400, "invalidControl");
        }
        const reservedBy = reservationOwner.get(washerId, now)?.checked_in_by;
        if (report.phase !== "idle" || (!reservedBy && report.loadWeightGrams !== 0)) {
          throw new RequestError(409, "washerUnavailable");
        }
        if (username !== undefined) checkIn(db, washerId, username, false, now);
        startWash(washerId, machine, now, loadWeightGrams);
        break;
      }
      case "finish":
        if (report.phase === "idle") throw new RequestError(409, "washNotRunning");
        if (report.phase === "washing") finishWash(washerId, machine, now);
        break;
      case "weight":
        if (!Number.isSafeInteger(loadWeightGrams) || loadWeightGrams < 0) {
          throw new RequestError(400, "invalidControl");
        }
        if (loadWeightGrams === 0 && report.phase === "washing") {
          throw new RequestError(409, "washerUnavailable");
        }
        if (loadWeightGrams === 0 && report.phase === "finished") {
          emptyDrum(washerId, machine, now);
        } else if (loadWeightGrams !== report.loadWeightGrams) {
          send(washerId, machine, { ...report, loadWeightGrams }, now);
        }
        break;
      default:
        throw new RequestError(400, "invalidControl");
    }
    return readState(db, null);
  }

  function pickup(username, id, sessionId) {
    const wash = db.prepare("SELECT username, washer_id, picked_up_at FROM washes WHERE id = ?").get(sessionId);
    if (!wash || wash.username !== username || wash.washer_id !== id) throw new RequestError(409, "pickupUnavailable");
    if (wash.picked_up_at === null) {
      const machine = machines.get(id);
      const active = db.prepare("SELECT active_session FROM washers WHERE washer_id = ?").get(id);
      if (id === hardwareWasher || active?.active_session !== sessionId || machine?.report.phase !== "finished") {
        throw new RequestError(409, "pickupUnavailable");
      }
      emptyDrum(id, machine, Date.now());
    }
    return readState(db, username);
  }

  function hardwareTelemetry(id, report) {
    if (id !== hardwareWasher) throw new RequestError(404, "unknownHardwareWasher");
    const machine = machines.get(id);
    if (report === undefined) return machine.report;
    const weight = report.loadWeightGrams;
    if (weight !== undefined && weight !== null && weight > 5000) {
      throw new RequestError(400, "invalidTelemetry");
    }
    const before = machine.report;
    receiveTelemetry(db, id, machine.key, report, PICKUP_WINDOW_MS);
    machine.report = JSON.parse(db.prepare("SELECT last_report FROM washers WHERE washer_id = ?").get(id).last_report);
    if (before?.phase !== machine.report.phase || before?.loadWeightGrams !== machine.report.loadWeightGrams) {
      onRoomChanged();
    }
  }

  return { db, tick, pickup, control, hardwareTelemetry };
}

module.exports = { createLab };
