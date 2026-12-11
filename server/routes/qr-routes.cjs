// Serve the QR entry page and print reachable addresses for nearby phones.
const { RequestError } = require("../domain/laundry-service.cjs");
const { qrPage, qrSvg, qrTerminal } = require("./qr-rendering.cjs");

function serveQr(req, res, url, { read, suffix }, { phonePath, classroom }, refreshAddresses) {
  const joinFromQr = ["/join", "/join/"].includes(url.pathname) ||
    (url.pathname === "/" && url.searchParams.get("join") === "1");
  if (read && joinFromQr) {
    res.writeHead(302, { Location: "/phone/?watermark=glow" }).end();
    return true;
  }
  if (read && ["/qr", "/qr.svg"].includes(url.pathname)) {
    const addresses = refreshAddresses();
    const ip = url.searchParams.get("ip");
    if (ip !== null && !addresses.includes(ip)) throw new RequestError(400, "invalidRequest");
    const urls = addresses.map(address => `http://${address}${suffix}${phonePath}`);
    const selected = ip !== null ? urls[addresses.indexOf(ip)] : urls[0] ?? null;
    const svg = url.pathname === "/qr.svg";
    if (svg && !selected) throw new RequestError(503, "noLanAddress");
    const content = svg ? qrSvg(selected) : qrPage(urls, selected, classroom);
    res.writeHead(200, { "Content-Type": (svg ? "image/svg+xml" : "text/html") + "; charset=utf-8" })
      .end(req.method === "HEAD" ? undefined : content);
    return true;
  }
  return false;
}

function logLanEntry(port, addresses, { phonePath, classroom }) {
  console.log(`QR page  http://127.0.0.1:${port}/qr`);
  if (addresses.length) {
    const url = `http://${addresses[0]}:${port}${phonePath}`;
    console.log(classroom ? "Expo classroom: scan on the same Wi-Fi and sign in to reserve a washer."
      : "Scan from each phone on the same Wi-Fi. First-time accounts receive sign-in details.");
    console.log(`Phone link  ${url}`);
    try {
      console.log(qrTerminal(url));
    } catch (error) {
      console.warn(`Terminal QR unavailable (${error.message}). Open http://127.0.0.1:${port}/qr to try again.`);
    }
  } else {
    console.log("Connect this computer to the phones’ network, then refresh the QR page.");
  }
}

module.exports = { serveQr, logLanEntry };
