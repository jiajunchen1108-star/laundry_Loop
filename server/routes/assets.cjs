// Serve the resident interface and its static assets.
const { readFile } = require("node:fs/promises");
const { join, extname } = require("node:path");
const { root } = require("../config.cjs");
const { RequestError } = require("../domain/laundry-service.cjs");

const WEB = join(root, "web");
const sharedScripts = new Set(["constants.js", "pickupTiming.js", "pickupScore.js", "i18n/base.js"]);

const assetTypes = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
};

async function staticFile(req, res, pathname) {
  const resource = pathname === "/" ? "index.html" : pathname.slice(1);
  const shared = resource.startsWith("shared/") && sharedScripts.has(resource.slice(7));
  if (!shared && (!/^(?:(?:assets|data|adapters|core|views|effects|styles)\/)?[a-zA-Z0-9.-]+$/.test(resource) || resource.startsWith("."))) {
    throw new RequestError(404, "notFound");
  }
  const type = assetTypes[extname(resource)];
  if (!type) throw new RequestError(404, "notFound");

  let content;
  try { content = await readFile(shared ? join(root, resource) : join(WEB, resource)); }
  catch (error) {
    if (error.code === "ENOENT") throw new RequestError(404, "notFound");
    throw error;
  }
  res.writeHead(200, {
    "Content-Type": type,
    "Content-Length": content.length,
    "Cache-Control": "no-cache",
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    "Referrer-Policy": "same-origin",
  });
  res.end(req.method === "HEAD" ? undefined : content);
}

module.exports = { staticFile };
