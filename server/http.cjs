// Read JSON request bodies and send JSON responses.
const { RequestError } = require("./domain/laundry-service.cjs");

function json(res, status, value) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(value));
}

async function readBody(req) {
  if (req.headers["content-type"]?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new RequestError(415, "invalidRequest");
  }
  const maxBytes = 4096;
  if (Number(req.headers["content-length"]) > maxBytes) throw new RequestError(413, "invalidRequest");
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBytes) throw new RequestError(413, "invalidRequest");
    chunks.push(chunk);
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch {}
  throw new RequestError(400, "invalidRequest");
}

module.exports = { json, readBody };
