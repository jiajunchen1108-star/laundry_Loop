// Format wash and pickup countdowns using the same time rules across clients.
(() => {
  "use strict";

  function formatClockHHmm(timestamp, fallback = "") {
    if (!Number.isFinite(timestamp)) return fallback;
    const time = new Date(timestamp);
    return [time.getHours(), time.getMinutes()].map(part => String(part).padStart(2, "0")).join(":");
  }

  function formatCountdownMMSS(seconds) {
    const time = Math.max(0, Math.floor(seconds));
    return [Math.floor(time / 60), time % 60].map(part => String(part).padStart(2, "0")).join(":");
  }

  function pickupTiming(status, deadlineAt, observedAt) {
    if (status !== "Awaiting pickup" || !Number.isFinite(deadlineAt)) {
      return { pickupDeadline: "", minutesLeft: 0 };
    }
    return {
      pickupDeadline: formatClockHHmm(deadlineAt),
      minutesLeft: Number.isFinite(observedAt) ? Math.max(0, Math.ceil((deadlineAt - observedAt) / 60_000)) : 0,
    };
  }

  const timing = { formatClockHHmm, formatCountdownMMSS, pickupTiming };
  if (typeof module === "object" && module.exports) module.exports = timing;
  else Object.assign(window.LaundryLoop ??= {}, timing);
})();
