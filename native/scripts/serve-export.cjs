// Serves the classroom Expo export and resident API from the same origin.
const { readdir, readFile } = require("node:fs/promises");
const { extname, join, relative, sep } = require("node:path");

const dist = join(__dirname, "..", "dist");
const types = { ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon" };
const screens = /^\/(?:index\.html|washers(?:\/\d{2})?|my-laundry|history(?:\/score)?)?\/?$/;

async function loadExport() {
  const exported = await readFile(join(dist, "index.html"), "utf8");
  const scripts = exported.match(/<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>/gi);
  if (!scripts?.length) throw new Error("Expo Web export is missing its entry script");
  const resident = await readFile(join(__dirname, "../../web/index.html"), "utf8");
  const page = resident.replace(/<script\b[^>]*><\/script>/gi, "")
    .replace("<html ", "<html data-mark6-classroom data-account-settings ")
    .replace("</head>", '<link rel="stylesheet" href="/watermark-preview.css"><style>#root{display:none!important}</style></head>')
    .replace("</body>", '<div id="root"></div>' + scripts.join("") + '</body>');
  const files = new Map();
  for (const item of await readdir(dist, { recursive: true, withFileTypes: true })) {
    if (!item.isFile() || !types[extname(item.name)]) continue;
    const file = join(item.parentPath, item.name);
    files.set("/" + relative(dist, file).split(sep).join("/"), file);
  }
  return async function serve(req, res, pathname) {
    const screen = screens.test(pathname);
    if (screen && pathname !== "/" && pathname !== "/index.html") {
      const id = /^\/washers\/(\d{2})\/?$/.exec(pathname)?.[1];
      const query = new URL(req.url, "http://localhost").search;
      const route = id ? "/washer?washerId=" + id : pathname.startsWith("/washers") ? "/" : pathname.replace(/\/$/, "") + query;
      res.writeHead(302, { Location: "/#" + route }).end();
      return true;
    }
    const asset = files.get(pathname);
    if (!screen && !asset) return false;
    if (screen) res.setHeader("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    const body = req.method === "HEAD" ? undefined : screen ? page : await readFile(asset);
    res.writeHead(200, { "Content-Type": screen ? "text/html; charset=utf-8" : types[extname(asset)] }).end(body);
    return true;
  };
}

module.exports = { loadExport };
