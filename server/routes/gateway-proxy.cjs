// Relay resident requests and session cookies between the public server and the Node-RED gateway.
const { RequestError } = require("../domain/laundry-service.cjs");
const { readBody } = require("../http.cjs");

const residentPrefixes = /^\/(?:test[12]|phone)(?=\/|$)/;
const washerBooking = /^\/washers\/([A-Za-z0-9_-]{1,32})\/(?:cancel-)?check-in$/;
const simulatedPickup = /^\/test\/washers\/(\d{2})\/pickup\/([0-9a-f-]{36})$/;
const accountActions = new Set(["/auth/login", "/auth/logout", "/auth/profile"]);

function isResidentRoute(pathname, method) {
  const prefix = residentPrefixes.exec(pathname)?.[0] ?? "";
  const path = pathname.slice(prefix.length);
  return method === "GET" && path === "/state" || method === "POST" && (
    accountActions.has(path) || prefix === "/phone" && path === "/auth/enroll" ||
    washerBooking.test(path) || simulatedPickup.test(path)
  );
}

async function forwardResidentRequest(req, res, pathname, body, port, key) {
  const headers = {
    "x-laundry-mark6-gateway-key": key,
    "x-laundry-mark6-target": pathname,
    "x-laundry-mark6-authority": req.headers.host,
    "x-laundry-mark6-client-address": req.socket.remoteAddress,
  };
  for (const name of ["cookie", "origin", "sec-fetch-site"]) {
    if (req.headers[name]) headers[name] = req.headers[name];
  }
  if (body !== undefined) headers["content-type"] = "application/json";

  const upstream = await fetch(`http://127.0.0.1:${port}/laundry/resident`, {
    method: req.method,
    headers,
    body,
    redirect: "error",
    signal: AbortSignal.timeout(3500),
  });
  if (!upstream.headers.get("content-type")?.startsWith("application/json")) {
    throw new Error("Node-RED resident flow did not return JSON");
  }
  const payload = await upstream.text();
  const cookies = upstream.headers.getSetCookie();
  if (cookies.length) res.setHeader("Set-Cookie", cookies);
  res.setHeader("Content-Type", upstream.headers.get("content-type"));
  const retryAfter = upstream.headers.get("retry-after");
  if (retryAfter) res.setHeader("Retry-After", retryAfter);
  res.writeHead(upstream.status).end(payload);
}

function unwrapResidentRequest(req, url, { loopback, hosts, suffix }, gatewayKey) {
  const internal = url.pathname.startsWith("/internal/resident/");
  if (internal) {
    const originalAuthority = req.headers["x-laundry-mark6-authority"];
    const clientAddress = req.headers["x-laundry-mark6-client-address"];
    url.pathname = url.pathname.slice("/internal/resident".length);
    if (!loopback || !gatewayKey || req.headers["x-laundry-mark6-via"] !== "node-red" ||
        req.headers["x-laundry-mark6-gateway-key"] !== gatewayKey || !isResidentRoute(url.pathname, req.method) ||
        !hosts.some(host => host + suffix === originalAuthority) || typeof clientAddress !== "string") {
      throw new RequestError(403, "invalidRequest");
    }
    req.headers.host = originalAuthority;
    req.residentAddress = clientAddress;
  }
  return internal;
}

async function proxyResidentRequest(req, res, url, { gatewayPort, gatewayKey }) {
  if (isResidentRoute(url.pathname, req.method)) {
    const body = req.method === "POST" ? JSON.stringify(await readBody(req)) : undefined;
    if (!gatewayKey) throw new RequestError(502, "nodeRedUnavailable");
    try {
      await forwardResidentRequest(req, res, url.pathname, body, gatewayPort, gatewayKey);
    } catch {
      throw new RequestError(502, "nodeRedUnavailable");
    }
    return true;
  }
  return false;
}

module.exports = { residentPrefixes, simulatedPickup, washerBooking, unwrapResidentRequest, proxyResidentRequest };
