"""Detect washer transitions from consecutive vibration and weight windows."""
import statistics
from collections import deque
from uuid import uuid4

STABLE_WINDOWS = 3
HEARTBEAT_MS = 4000
WASH_MS = 10000
EMPTY_GRAMS = 8
MAX_GRAMS = 5000


def stable_weight(samples):
    if not samples or max(samples) - min(samples) > 5:
        return None
    grams = statistics.median(samples)
    if not -EMPTY_GRAMS <= grams <= MAX_GRAMS:
        return None
    return 0 if grams <= EMPTY_GRAMS else round(grams)


class CycleDetector:
    def __init__(self, start_mg, stop_mg, last_report=None):
        self.start_mg = start_mg
        self.stop_mg = stop_mg
        self.report = last_report or {"phase": "idle", "observedAt": 0, "loadWeightGrams": None}
        self.cycle = {
            key: self.report[key]
            for key in ("cycleId", "startedAt", "cycleKey", "estimatedEndAt", "finishedAt")
            if key in self.report
        }
        self.phase = self.report["phase"]
        if self.phase == "finished" and self.report["loadWeightGrams"] == 0:
            self.phase = "idle"
            self.cycle = {}
        self.active_since = None
        self.active_windows = 0
        self.quiet = deque(maxlen=STABLE_WINDOWS)
        self.weight = None

    def observe(self, began_at, observed_at, rms, weights):
        if rms > self.stop_mg:
            self.quiet.clear()
        else:
            self.quiet.append(weights)
        stable = None
        if len(self.quiet) == STABLE_WINDOWS:
            stable = stable_weight([sample for window in self.quiet for sample in window])
        if stable is not None:
            self.weight = stable

        if self.phase == "idle" and rms >= self.start_mg:
            if self.active_windows == 0:
                self.active_since = began_at
            self.active_windows += 1
            if self.active_windows < STABLE_WINDOWS:
                return None
            started_at = max(self.active_since, self.report["observedAt"])
            self.cycle = {"cycleId": uuid4().hex, "cycleKey": "quick",
                          "startedAt": started_at, "estimatedEndAt": started_at + WASH_MS}
            self.phase = "washing"
            return self.emit(observed_at, self.weight, transition=True)
        self.active_windows = 0

        if self.phase == "washing" and stable is not None:
            self.cycle["finishedAt"] = observed_at
            self.phase = "finished"
            result = self.emit(observed_at, stable, transition=True)
            if stable == 0:
                self.release()
            return result

        if self.phase == "finished" and stable == 0:
            result = self.emit(observed_at, 0, transition=True)
            self.release()
            return result

        previous_weight = self.report["loadWeightGrams"]
        idle_changed = self.phase == "idle" and stable is not None and (
            previous_weight is None or (stable == 0) != (previous_weight == 0)
        )
        if idle_changed or observed_at - self.report["observedAt"] >= HEARTBEAT_MS:
            weight = self.weight if self.phase == "washing" else stable
            return self.emit(observed_at, weight)
        return None

    def emit(self, observed_at, weight, transition=False):
        if observed_at <= self.report["observedAt"]:
            raise RuntimeError("System clock is behind the last observation. Check time synchronization.")
        self.report = {"phase": self.phase, "observedAt": observed_at,
                       "loadWeightGrams": weight, **self.cycle}
        return self.report, transition

    def release(self):
        self.phase = "idle"
        self.cycle = {}
