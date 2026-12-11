// Manage resident identities and enroll phones that join the room for the first time.
const { randomBytes } = require("node:crypto");
const { isIP } = require("node:net");
const { hashPassword } = require("./credentials.cjs");
const { transaction } = require("../db/database.cjs");

const usernamePattern = /^[A-Za-z0-9_-]{1,32}$/;
const generatedPhoneName = /^phone[0-9]+$/;
const demoNames = new Set(["tester", "test1", "test2"]);
const pendingEnrollments = new WeakMap();

function findResidentByLoginName(db, name) {
  return db.prepare(`SELECT username, login_name, password_hash FROM residents
    WHERE COALESCE(login_name, username) = ? COLLATE NOCASE`).get(name);
}

function displayUsername(db, username) {
  if (username === null) return null;
  return db.prepare("SELECT COALESCE(login_name, username) AS name FROM residents WHERE username = ?")
    .get(username)?.name ?? null;
}

function isReservedForAnotherAccount(name, username) {
  const canonicalName = name.toLowerCase();
  return canonicalName !== username && (demoNames.has(canonicalName) || generatedPhoneName.test(canonicalName));
}

function normalizeAddress(ip) {
  if (typeof ip !== "string") return "";
  const ipv4 = ip.toLowerCase().startsWith("::ffff:") ? ip.slice(7) : "";
  return isIP(ipv4) === 4 ? ipv4 : ip;
}

async function assignPhoneAccount(db, ip) {
  const address = normalizeAddress(ip);
  if (!isIP(address)) return null;
  let pending = pendingEnrollments.get(db);
  if (!pending) pendingEnrollments.set(db, pending = new Set());
  if (pending.has(address)) return null;

  const assignment = db.prepare("SELECT 1 FROM phone_assignments WHERE ip = ?");
  if (assignment.get(address)) return null;

  pending.add(address);
  try {
    const password = randomBytes(24).toString("base64url");
    const passwordHash = await hashPassword(password);
    return transaction(db, () => {
      if (assignment.get(address)) return null;
      let serial = db.prepare("SELECT COUNT(*) AS count FROM phone_assignments").get().count + 1;
      const stableIdExists = db.prepare("SELECT 1 FROM residents WHERE username = ?");
      let username = "phone" + serial;
      while (stableIdExists.get(username) || findResidentByLoginName(db, username)) {
        username = "phone" + ++serial;
      }
      db.prepare("INSERT INTO residents (username, password_hash) VALUES (?, ?)").run(username, passwordHash);
      db.prepare("INSERT INTO phone_assignments (ip, username) VALUES (?, ?)").run(address, username);
      return { username, password };
    });
  } finally {
    pending.delete(address);
  }
}

module.exports = {
  usernamePattern, assignPhoneAccount, displayUsername, findResidentByLoginName, isReservedForAnotherAccount, normalizeAddress,
};
