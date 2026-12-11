// Reads washer snapshots and sends resident and device actions over HTTP.
import { mockState } from "../../data/mock.js";

const DEFAULT_TIMEOUT_MS = 5000;

export function normalizeBaseUrl(url) {
  return String(url || "").trim().replace(/\/+$/, "");
}

async function requestJson(baseUrl, path, options = {}) {
  const endpoint = normalizeBaseUrl(baseUrl);
  if (!endpoint) {
    throw new Error("Node-RED server URL is empty");
  }

  if (endpoint === "mock") throw new Error("The classroom sample is read-only");
  const url = new URL(endpoint);
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Enter an HTTP or HTTPS Node-RED address");
  const roomBase = url.pathname.replace(/\/state\/?$/, "").replace(/\/$/, "");
  const publicEndpoint = url.pathname.replace(/\/$/, "").endsWith("/laundry/state");
  if (options.method === "POST" && publicEndpoint) {
    throw new Error("The public room is read-only");
  }
  const pathname = roomBase + path;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS) : null;

  try {
    const response = await fetch(url.origin + pathname + url.search, {
      method: options.method || "GET",
      credentials: options.resident ? "include" : "omit",
      headers: options.method === "POST" ? { "Content-Type": "application/json" } : undefined,
      body: options.method === "POST" ? JSON.stringify(options.body ?? {}) : undefined,
      signal: controller ? controller.signal : undefined,
    });

    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      throw new Error(`Invalid JSON from server (HTTP ${response.status})`);
    }

    if (!response.ok) {
      const msg = (data && data.error) || `HTTP ${response.status}`;
      throw new Error(msg);
    }

    if (!Array.isArray(data?.washers) || !Array.isArray(data?.sessions)) {
      throw new Error("Expected washers and sessions in the Node-RED response");
    }
    if (options.resident) {
      if (!isMark1State(data) || !(data.username === null || typeof data.username === "string")) {
        throw new Error("Expected a resident account snapshot");
      }
    } else if (publicEndpoint || isMark1State(data)) {
      if (!isMark1State(data) || data.username !== null || data.reservationBlockedUntil !== null ||
          data.sessions.length || data.washers.some(w => !w || w.isMine !== false || w.sessionId !== null)) {
        throw new Error("Expected an anonymous room snapshot");
      }
    } else if (!Number.isFinite(data.updatedAt) || !Number.isFinite(data.gracePeriodSec)) {
      throw new Error("Unknown Node-RED room data");
    }
    return data;
  } catch (err) {
    if (err && err.name === "AbortError") {
      throw new Error("Request timed out (5s)");
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function fetchServerState(baseUrl) {
  if (normalizeBaseUrl(baseUrl) === "mock") return Promise.resolve(mockState);
  return requestJson(baseUrl, "/state", { method: "GET" });
}

export function isMark1State(state) {
  return Number.isFinite(state?.now) && typeof state.roomName === "string" &&
    Object.hasOwn(state, "username") && Object.hasOwn(state, "reservationBlockedUntil");
}

export function fetchResidentState(endpoint) {
  return requestJson(endpoint, "/state", { resident: true });
}

export async function loginResident(endpoint, username, password) {
  const signedIn = await requestJson(endpoint, "/auth/login", {
    method: "POST", resident: true, body: { username, password },
  });
  const restored = await fetchResidentState(endpoint);
  if (!restored.username || restored.username !== signedIn.username) throw new Error("cookiesRequired");
  return restored;
}

export function logoutResident(endpoint) {
  return requestJson(endpoint, "/auth/logout", { method: "POST", resident: true });
}

export function checkInResident(endpoint, washerId, cancel = false) {
  return requestJson(endpoint, `/washers/${encodeURIComponent(washerId)}/${cancel ? "cancel-check-in" : "check-in"}`, { method: "POST", resident: true });
}

export function updateResidentProfile(endpoint, profile) {
  return requestJson(endpoint, "/auth/profile", { method: "POST", resident: true, body: profile });
}

export function confirmSimulatedPickup(endpoint, washerId, sessionId) {
  const path = `/test/washers/${encodeURIComponent(washerId)}/pickup/${encodeURIComponent(sessionId)}`;
  return requestJson(endpoint, path, { method: "POST", resident: true });
}

export function postStartWash(baseUrl, washerId, payload) {
  return requestJson(baseUrl, `/washers/${encodeURIComponent(washerId)}/start`, {
    method: "POST",
    body: payload,
  });
}

export function postFinishWash(baseUrl, washerId, sessionId) {
  return requestJson(baseUrl, `/washers/${encodeURIComponent(washerId)}/finish`, {
    method: "POST",
    body: { sessionId },
  });
}

export function postDrumWeight(baseUrl, washerId, loadWeightGrams, sessionId) {
  return requestJson(baseUrl, `/washers/${encodeURIComponent(washerId)}/weight`, {
    method: "POST",
    body: { loadWeightGrams, sessionId },
  });
}

export function postResetDemo(baseUrl, payload) {
  return requestJson(baseUrl, "/demo/reset", {
    method: "POST",
    body: payload,
  });
}
