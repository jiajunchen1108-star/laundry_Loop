// Start and stop the HTTP listener, machine simulation and live event stream.
const { createServer } = require("node:http");
const { once } = require("node:events");
const { readConfig, phoneAddresses } = require("./config.cjs");
const { requestAccess } = require("./middleware/access.cjs");
const { createSseHub } = require("./realtime/sse-hub.cjs");
const { createLab } = require("./domain/lab-simulator.cjs");
const { RequestError } = require("./domain/laundry-service.cjs");
const { createHandler } = require("./routes/resident-api.cjs");
const { unwrapResidentRequest } = require("./routes/gateway-proxy.cjs");
const { serveInternal } = require("./routes/internal-routes.cjs");
const { serveQr, logLanEntry } = require("./routes/qr-routes.cjs");
const { serveResident } = require("./routes/resident-routes.cjs");

async function startTestServer() {
  const config = readConfig();
  const { lan, classroom, host, portSetting, requestedPort, gatewayKey } = config;
  const expoPage = classroom ? await require("../native/scripts/serve-export.cjs").loadExport() : null;
  let addresses = lan ? phoneAddresses() : [];
  const refreshAddresses = () => addresses = phoneAddresses();
  const events = createSseHub();
  const { roomChanged } = events;
  let lab;
  let room;
  let initializing = true;
  let stopping = false;
  let httpClosed = false;
  let activeRequests = 0;
  let timer;
  let heartbeat;
  let shutdownTimeout;

  function closeLabWhenIdle() {
    if (!httpClosed || initializing || activeRequests !== 0) return;
    process.removeListener("SIGINT", shutdown);
    process.removeListener("SIGTERM", shutdown);
    const openedLab = lab;
    lab = undefined;
    openedLab?.close();
  }

  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    res.once("finish", () => {
      if (stopping) server.closeIdleConnections();
    });
    activeRequests++;
    try {
      if (stopping) {
        res.setHeader("Connection", "close");
        throw new RequestError(503, "serverStopping");
      }
      if (!room) throw new RequestError(503, "serverStarting");
      const access = requestAccess(req, port, addresses);
      const url = new URL(req.url, "http://localhost");
      const read = req.method === "GET" || req.method === "HEAD";
      if (read && expoPage && await expoPage(req, res, url.pathname)) return;
      const internal = unwrapResidentRequest(req, url, access, gatewayKey);
      if (await serveInternal(req, res, url, { ...access, read }, room.lab)) return;
      if (lan && serveQr(req, res, url, { ...access, read }, config, refreshAddresses)) return;
      await serveResident(req, res, url, { room, read, internal, events, config });
    } catch (error) {
      if (stopping && res.destroyed && !req.complete) return;
      if (error.status === 413) res.shouldKeepAlive = false;
      if (!error.status) console.error(error);
      if (!res.headersSent && !res.destroyed) res.writeHead(error.status || 500, { "Content-Type": "application/json; charset=utf-8" })
        .end(JSON.stringify({ error: error.status ? error.message : "serverError" }));
    } finally {
      activeRequests--;
      closeLabWhenIdle();
    }
  });

  function shutdown() {
    if (stopping) return;
    stopping = true;
    clearInterval(timer);
    clearInterval(heartbeat);
    server.close();
    events.close();
    shutdownTimeout = setTimeout(() => server.closeAllConnections(), 5000).unref();
  }

  async function listen(listener, port, host) {
    const ready = once(listener, "listening");
    listener.listen(port, host);
    await ready;
  }
  try {
    if (requestedPort !== 0) {
      const probe = createServer();
      await listen(probe, requestedPort, lan ? "127.0.0.1" : "0.0.0.0");
      const closed = once(probe, "close");
      probe.close();
      await closed;
    }
    await listen(server, requestedPort, host);
  } catch (error) {
    if (portSetting || error.code !== "EADDRINUSE") throw error;
    await listen(server, 0, host);
  }

  const port = server.address().port;
  const closed = once(server, "close");
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  server.once("close", () => {
    clearTimeout(shutdownTimeout);
    httpClosed = true;
    closeLabWhenIdle();
  });

  try {
    lab = await createLab(roomChanged, { autoStartReserved: !classroom });
    if (stopping) return;
    const reservation = lab.db.prepare("SELECT checked_in_at FROM washers WHERE washer_id = ?");
    const entries = new Map([
      ["", createHandler(lab.db, { cookieName: "laundry_mark6_session" })],
      ["/test1", createHandler(lab.db, { cookieName: "laundry_mark6_test1_session" })],
      ["/test2", createHandler(lab.db, { cookieName: "laundry_mark6_test2_session" })],
    ]);
    if (lan) entries.set("/phone", createHandler(lab.db, { cookieName: "laundry_mark6_phone_session" }));
    room = { lab, reservation, entries };
  } catch (error) {
    shutdown();
    server.closeAllConnections();
    await closed;
    throw error;
  } finally {
    initializing = false;
    closeLabWhenIdle();
  }

  timer = setInterval(lab.tick, 250);
  heartbeat = setInterval(events.heartbeat, 25_000);
  console.log(`Laundry Loop Web  http://127.0.0.1:${port}/`);
  if (lan) logLanEntry(port, addresses, config);
}

module.exports = { startTestServer };
