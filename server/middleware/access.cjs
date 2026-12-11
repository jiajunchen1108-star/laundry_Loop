// Validate request origins and identify connections from the local host.
const { RequestError } = require("../domain/laundry-service.cjs");

function requestAccess(req, port, addresses) {
  let authority = req.headers.host;
  if (port === 80 && authority?.endsWith(":80")) authority = req.headers.host = authority.slice(0, -3);
  const suffix = port === 80 ? "" : ":" + port;
  const hosts = ["127.0.0.1", "localhost", ...addresses];
  if (!hosts.some(host => host + suffix === authority)) throw new RequestError(403, "invalidRequest");
  const loopback = req.socket.remoteAddress === "127.0.0.1" &&
    (authority === "127.0.0.1" + suffix || authority === "localhost" + suffix);
  const localProcess = loopback && !req.headers.origin && !req.headers["sec-fetch-site"];
  return { authority, suffix, hosts, loopback, localProcess };
}

function checkOrigin(req, origin = "http://" + req.headers.host) {
  if ((req.headers.origin && req.headers.origin !== origin) ||
      (req.headers["sec-fetch-site"] && req.headers["sec-fetch-site"] !== "same-origin")) {
    throw new RequestError(403, "invalidRequest");
  }
}

module.exports = { requestAccess, checkOrigin };
