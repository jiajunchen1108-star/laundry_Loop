// Send resident requests to the live laundry service.
(() => {
  "use strict";

  async function request(path, body) {
    const options = { signal: AbortSignal.timeout(5000), cache: "no-store" };
    if (body !== undefined) {
      Object.assign(options, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    }
    const response = await fetch(path, options);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "serverError");
    if (!Array.isArray(data.washers) || !Array.isArray(data.sessions) || !Number.isFinite(data.now)) {
      throw new Error("serverError");
    }
    return data;
  }

  window.LaundryLoop.api = {
    state: () => request("state"),
    login: (username, password) => request("auth/login", { username, password }),
    logout: () => request("auth/logout", {}),
    enrollPhone: () => request("auth/enroll", {}),
    updateProfile: profile => request("auth/profile", profile),
    checkIn: (id, cancel) => request(`washers/${encodeURIComponent(id)}/${cancel ? "cancel-check-in" : "check-in"}`, {}),
    confirmSimulatedPickup: (id, sessionId) => request(`test/washers/${encodeURIComponent(id)}/pickup/${encodeURIComponent(sessionId)}`, {}),
  };
})();
