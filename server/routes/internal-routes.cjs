// Expose room snapshots, simulator controls and physical washer telemetry to local services.
const { RequestError, readState } = require("../domain/laundry-service.cjs");
const { readBody } = require("../http.cjs");

async function serveInternal(req, res, url, { read, localProcess }, lab) {
  if (read && url.pathname === "/internal/public-state") {
    if (!localProcess) throw new RequestError(403, "invalidRequest");
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" })
      .end(req.method === "HEAD" ? undefined : JSON.stringify(readState(lab.db, null)));
    return true;
  }
  if (read && url.pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" })
      .end(req.method === "HEAD" ? undefined : JSON.stringify({ app: "laundry-loop", mark: 6 }));
    return true;
  }
  if (req.method === "POST" && url.pathname === "/internal/washer-control") {
    if (!localProcess || req.headers["x-laundry-mark6-control"] !== "node-red") {
      throw new RequestError(403, "controlForbidden");
    }
    const state = lab.control(await readBody(req));
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" }).end(JSON.stringify(state));
    return true;
  }
  const hardwarePath = /^\/internal\/washer-telemetry\/(0[1-3])$/.exec(url.pathname);
  if (hardwarePath && (req.method === "GET" || req.method === "POST")) {
    if (!localProcess || req.headers["x-laundry-mark6-control"] !== "pi5") {
      throw new RequestError(403, "controlForbidden");
    }
    const id = hardwarePath[1];
    if (req.method === "GET") {
      const lastReport = lab.hardwareTelemetry(id);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" })
        .end(JSON.stringify({ washerId: id, lastReport }));
    } else {
      lab.hardwareTelemetry(id, await readBody(req));
      res.writeHead(204).end();
    }
    return true;
  }
  return false;
}

module.exports = { serveInternal };
