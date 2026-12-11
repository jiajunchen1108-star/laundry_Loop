// Share washer IDs and simulation timing settings across clients.
(() => {
  "use strict";
  const roomConstants = Object.freeze({
    washerIds: Object.freeze(["01", "02", "03"]),
    demoWashMs: 10_000,
    demoPickupMs: 90_000,
    checkInMs: 5 * 60_000,
    standardPickupMs: 10 * 60_000,
  });
  if (typeof module === "object" && module.exports) module.exports = roomConstants;
  else (window.LaundryLoop ??= {}).roomConstants = roomConstants;
})();
