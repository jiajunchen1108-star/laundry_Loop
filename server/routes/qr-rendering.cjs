// Render phone entry links as QR codes for the terminal and browser.
const { join, sep } = require("node:path");
const qrDirectory = join(__dirname, "../vendor", "QRCode") + sep;

function qrCode(url) {
  try {
    const QRCode = require("../vendor/QRCode");
    const correction = require("../vendor/QRCode/QRErrorCorrectLevel");
    const code = new QRCode(-1, correction.M);
    code.addData(url);
    code.make();
    return code;
  } catch (error) {
    for (const filename of Object.keys(require.cache)) {
      if (filename.startsWith(qrDirectory)) delete require.cache[filename];
    }
    throw error;
  }
}

function qrSvg(url) {
  const code = qrCode(url);
  const modules = code.getModuleCount();
  const margin = 4;
  const size = modules + 2 * margin;
  const marks = [];
  for (let row = 0; row < modules; row++) {
    for (let col = 0; col < modules; col++) {
      if (code.isDark(row, col)) marks.push(`M${col + margin} ${row + margin}h1v1h-1z`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size * 9}" height="${size * 9}" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="white"/><path d="${marks.join("")}" fill="#111820"/></svg>`;
}

function qrTerminal(url) {
  const code = qrCode(url);
  const modules = code.getModuleCount();
  const margin = 4;
  const size = modules + 2 * margin;
  const blocks = [" ", "▄", "▀", "█"];
  const isDark = (row, col) => row >= margin && row < modules + margin &&
    col >= margin && col < modules + margin && code.isDark(row - margin, col - margin);
  const lines = [];
  for (let row = 0; row < size; row += 2) {
    let line = "";
    for (let col = 0; col < size; col++) {
      line += blocks[2 * Number(isDark(row, col)) + Number(isDark(row + 1, col))];
    }
    lines.push("\x1b[30;47m" + line + "\x1b[0m");
  }
  return lines.join("\n");
}

function html(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function qrPage(urls, selectedUrl, classroom = false) {
  let contents;
  if (selectedUrl) {
    const selectedIp = new URL(selectedUrl).hostname;
    const choices = urls.length > 1
      ? `<nav aria-label="Choose the computer's LAN address"><span>Switch network address</span>${urls.map(url => {
        const ip = new URL(url).hostname;
        const current = ip === selectedIp ? ' aria-current="page"' : "";
        return `<a href="/qr?ip=${encodeURIComponent(ip)}"${current}>${html(ip)}</a>`;
      }).join("")}</nav>` : "";
    contents = `<h1>Scan to enter the laundry room</h1>
      <p>${classroom ? "Connect your phone and computer to the same Wi-Fi, scan to open the Expo classroom app, and sign in to reserve a washer." : "Connect each phone to the same network and scan this code. First-time visitors receive their own sign-in credentials."}</p>
      <img class="code" src="/qr.svg?ip=${encodeURIComponent(selectedIp)}" width="320" height="320" alt="Laundry room QR entry">
      <a class="address" href="${html(selectedUrl)}">${html(selectedUrl)}</a>${choices}`;
  } else {
    contents = `<h1>Waiting for a local network</h1>
      <p>Connect this computer to the same Wi-Fi or hotspot as your phone, then refresh to generate the QR code.</p>
      <a class="address" href="/qr">Refresh network address</a>`;
  }
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Scan to Join · Laundry Loop</title><link rel="icon" href="/assets/loop-logo.png">
<link rel="stylesheet" href="/phone-qr.css"></head>
<body><main><div class="brand"><img alt="" width="28" height="28" src="/assets/loop-logo.png">Laundry Loop</div>
${contents}</main></body></html>`;
}

module.exports = { qrSvg, qrPage, qrTerminal };
