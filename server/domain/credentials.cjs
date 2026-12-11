// Hash passwords and session tokens and verify resident credentials.
const { createHash, randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");
const deriveKey = promisify(scrypt);

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function sameHash(left, right) {
  return timingSafeEqual(Buffer.from(left, "hex"), Buffer.from(right, "hex"));
}

async function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  return salt + ":" + (await deriveKey(password, salt, 64)).toString("hex");
}

async function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  const result = await hashPassword(password, salt);
  return sameHash(result.split(":")[1], hash);
}

module.exports = { hashToken, sameHash, hashPassword, verifyPassword };
