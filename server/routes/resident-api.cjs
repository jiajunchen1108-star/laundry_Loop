// Dispatch requests to the resident, device, QR and static asset handlers.
const { RequestError, checkIn, receiveTelemetry, readState } = require("../domain/laundry-service.cjs");
const { checkOrigin } = require("../middleware/access.cjs");
const { createResidentSession } = require("../middleware/resident-session.cjs");
const { staticFile } = require("./assets.cjs");
const { json, readBody } = require("../http.cjs");

function createHandler(db, { cookieName = "laundry_live_session", publicOrigin = null } = {}) {
  const { sessionToken, sessionOwner, signInAssignedAccount, login, editProfile, logout } = createResidentSession(db, cookieName, publicOrigin);

  async function handle(req, res) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    const { pathname, search } = new URL(req.url, "http://localhost");
    const read = req.method === "GET" || req.method === "HEAD";
    if (read && ["/blue.html", "/web/blue.html", "/web/index.html"].includes(pathname)) {
      res.writeHead(302, { Location: "/" + search }).end();
      return;
    }
    if (read && pathname === "/state") {
      json(res, 200, readState(db, sessionOwner(req)));
      return;
    }
    const device = /^\/devices\/([A-Za-z0-9_-]{1,32})\/telemetry$/.exec(pathname);
    if (req.method === "POST" && device) {
      const key = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization ?? "")?.[1];
      if (!key) throw new RequestError(401, "invalidDeviceKey");
      receiveTelemetry(db, device[1], key, await readBody(req));
      res.writeHead(204, { "Cache-Control": "no-store" }).end();
      return;
    }
    if (req.method === "POST") {
      checkOrigin(req, publicOrigin || undefined);
      if (pathname === "/auth/login") return login(req, res);
      const token = sessionToken(req);
      if (pathname === "/auth/profile") return editProfile(req, res, token);
      if (pathname === "/auth/logout") return logout(req, res, token);
      const action = /^\/washers\/([A-Za-z0-9_-]{1,32})\/(check-in|cancel-check-in)$/.exec(pathname);
      if (action) {
        const username = sessionOwner(req, token);
        if (!username) throw new RequestError(401, "loginRequired");
        checkIn(db, action[1], username, action[2] === "cancel-check-in");
        json(res, 200, readState(db, username));
        return;
      }
    }
    if (read) return staticFile(req, res, pathname);
    throw new RequestError(404, "notFound");
  }

  function respond(req, res) {
    return handle(req, res).catch(error => {
      if (error.status === 413) res.shouldKeepAlive = false;
      if (!(error instanceof RequestError)) console.error(error);
      if (!res.headersSent && !res.destroyed) json(res, error.status || 500, { error: error.status ? error.message : "serverError" });
      else res.destroy();
    });
  }

  return { handle: respond, sessionOwner, signInAssignedAccount };
}

module.exports = { createHandler };
