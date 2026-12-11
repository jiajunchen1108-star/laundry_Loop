// Serve the resident room, account actions and live updates at each entry point.
const { readFile } = require("node:fs/promises");
const { join } = require("node:path");
const { root } = require("../config.cjs");
const { RequestError, readState } = require("../domain/laundry-service.cjs");
const { assignPhoneAccount } = require("../domain/account-service.cjs");
const { checkOrigin } = require("../middleware/access.cjs");
const { readBody } = require("../http.cjs");
const { residentPrefixes, simulatedPickup, washerBooking, proxyResidentRequest } = require("./gateway-proxy.cjs");

const web = join(root, "web");
const publicAssets = new Map([
  ["/virtual-washer.js", "text/javascript; charset=utf-8"],
  ["/watermark-glow.png", "image/png"],
  ["/watermark-preview.css", "text/css; charset=utf-8"],
  ["/watermark-particles.svg", "image/svg+xml"],
  ["/phone-qr.css", "text/css; charset=utf-8"],
]);

async function residentPage(glow, phoneEnrollment) {
  const html = await readFile(join(web, "index.html"), "utf8");
  const entry = '  <script defer src="script.js"></script>';
  if (!html.includes(entry)) throw new Error("Resident page entry script not found.");
  const attributes = phoneEnrollment ? "data-shared-test-room data-phone-enrollment" : "data-shared-test-room";
  const page = html.replace("<html ", `<html data-account-settings ${attributes} `)
    .replace(entry, '  <script defer src="virtual-washer.js"></script>\n' + entry);
  return glow ? page.replace("</head>", '  <link rel="stylesheet" href="watermark-preview.css">\n</head>') : page;
}

async function serveResident(req, res, url, { room, read, internal, events, config }) {
  const { lab, reservation, entries } = room;
  const prefix = residentPrefixes.exec(url.pathname)?.[0] ?? "";
  const entry = entries.get(prefix);
  if (!entry) throw new RequestError(404, "notFound");
  const path = url.pathname.slice(prefix.length);
  if (!internal && await proxyResidentRequest(req, res, url, config)) return;
  if (read && ["", "/blue.html", "/web/blue.html", "/web/index.html"].includes(path)) {
    res.writeHead(302, { Location: prefix + "/" + url.search }).end();
    return;
  }
  if (req.method === "GET" && path === "/events") {
    events.subscribe(res);
    return;
  }
  if (prefix === "/phone" && path === "/auth/enroll" && req.method === "POST") {
    checkOrigin(req);
    await readBody(req);
    let username = entry.sessionOwner(req);
    const credentials = username ? null : await assignPhoneAccount(lab.db, req.residentAddress ?? req.socket.remoteAddress);
    if (credentials) {
      username = credentials.username;
      entry.signInAssignedAccount(req, res, username);
    }
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" })
      .end(JSON.stringify({ ...readState(lab.db, username), credentials }));
    return;
  }
  if (read && ["/", "/index.html"].includes(path)) {
    const page = await residentPage(url.searchParams.get("watermark") === "glow", prefix === "/phone");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(page);
    return;
  }
  if (read && publicAssets.has(path)) {
    const asset = await readFile(join(root, "public", path.slice(1)));
    res.writeHead(200, { "Content-Type": publicAssets.get(path) }).end(asset);
    return;
  }
  const pickup = simulatedPickup.exec(path);
  if (pickup && req.method === "POST") {
    checkOrigin(req);
    if (req.headers["content-type"]?.split(";")[0] !== "application/json") throw new RequestError(415, "invalidRequest");
    const username = entry.sessionOwner(req);
    if (!username) throw new RequestError(401, "loginRequired");
    req.resume();
    const next = lab.pickup(username, pickup[1], pickup[2]);
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" }).end(JSON.stringify(next));
    return;
  }
  url.pathname = path;
  req.url = url.href;
  const booking = req.method === "POST" ? washerBooking.exec(path)?.[1] : null;
  const before = booking && reservation.get(booking)?.checked_in_at;
  await entry.handle(req, res);
  if (booking && res.statusCode === 200 && before !== reservation.get(booking)?.checked_in_at) events.roomChanged();
}

module.exports = { serveResident };
