// Limit concurrent and unsuccessful login attempts from each address.
const { normalizeAddress } = require("../domain/account-service.cjs");
const { RequestError } = require("../domain/laundry-service.cjs");
const authenticationAttempts = new WeakMap();

function createLoginLimiter(db) {
  let attempts = authenticationAttempts.get(db);
  if (!attempts) authenticationAttempts.set(db, attempts = new Map());

  function limitLogin(req, res) {
    const now = Date.now();
    for (const [address, entry] of attempts) {
      if (entry.until <= now) attempts.delete(address);
    }
    const address = normalizeAddress(req.residentAddress ?? req.socket.remoteAddress);
    const entry = attempts.get(address) ?? { count: 0, until: now + 60_000 };
    if (entry.count >= 12 || (!attempts.has(address) && attempts.size >= 1024)) {
      res.setHeader("Retry-After", Math.max(1, Math.ceil((entry.until - now) / 1000)));
      throw new RequestError(429, "tooManyLogins");
    }
    entry.count++;
    attempts.set(address, entry);
    return entry;
  }
  return limitLogin;
}

module.exports = { createLoginLimiter };
