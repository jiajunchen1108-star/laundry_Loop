// Manage sign-in, session cookies and profile changes for each resident entry.
const { randomBytes } = require("node:crypto");
const { transaction } = require("../db/database.cjs");
const { hashPassword, hashToken, verifyPassword } = require("../domain/credentials.cjs");
const { usernamePattern, findResidentByLoginName, isReservedForAnotherAccount } = require("../domain/account-service.cjs");
const { RequestError, readState } = require("../domain/laundry-service.cjs");
const { json, readBody } = require("../http.cjs");
const { createLoginLimiter } = require("./login-limit.cjs");
const SESSION_MS = 7 * 24 * 60 * 60_000;
const fallbackHash = "0".repeat(32) + ":" + "0".repeat(128);

function createResidentSession(db, cookieName, publicOrigin) {
  const secureCookie = publicOrigin?.startsWith("https://");
  const limitLogin = createLoginLimiter(db);

  function sessionToken(req) {
    const encoded = (req.headers.cookie ?? "").split(";")
      .map(item => item.trim()).find(item => item.startsWith(cookieName + "="));
    const token = encoded?.slice(cookieName.length + 1);
    return token?.length === 43 && /^[A-Za-z0-9_-]+$/.test(token) ? hashToken(token) : null;
  }

  function sessionOwner(req, tokenHash = sessionToken(req)) {
    if (!tokenHash) return null;
    return db.prepare("SELECT username FROM logins WHERE token_hash = ? AND expires_at > ?")
      .get(tokenHash, Date.now())?.username ?? null;
  }

  function setCookie(res, token, age) {
    res.setHeader("Set-Cookie", `${cookieName}=${token}; Max-Age=${age}; Path=/; HttpOnly; SameSite=Strict${secureCookie ? "; Secure" : ""}`);
  }


  async function login(req, res) {
    const { username, password } = await readBody(req);
    if (typeof username !== "string" || !usernamePattern.test(username) ||
        typeof password !== "string" || password.length > 128) throw new RequestError(401, "invalidLogin");
    const attemptsAtAddress = limitLogin(req, res);

    const account = findResidentByLoginName(db, username);
    const valid = await verifyPassword(password, account?.password_hash ?? fallbackHash);
    if (!valid || !account) throw new RequestError(401, "invalidLogin");
    attemptsAtAddress.count--;
    startSession(req, res, account);
    json(res, 200, readState(db, account.username));
  }

  function startSession(req, res, account) {
    const previousToken = sessionToken(req);
    const token = randomBytes(32).toString("base64url");
    transaction(db, () => {
      const now = Date.now();
      const result = db.prepare(`INSERT INTO logins SELECT ?, username, ? FROM residents
          WHERE username = ? AND password_hash = ? AND login_name IS ?`)
        .run(hashToken(token), now + SESSION_MS, account.username, account.password_hash, account.login_name);
      if (result.changes !== 1) throw new RequestError(401, "invalidLogin");
      db.prepare("DELETE FROM logins WHERE expires_at <= ? OR token_hash = ?").run(now, previousToken);
    });
    setCookie(res, token, SESSION_MS / 1000);
  }

  function signInAssignedAccount(req, res, username) {
    const account = db.prepare("SELECT username, login_name, password_hash FROM residents WHERE username = ?").get(username);
    if (!account) throw new RequestError(401, "invalidLogin");
    if (sessionOwner(req) !== username) startSession(req, res, account);
  }

  async function editProfile(req, res, token) {
    const username = sessionOwner(req, token);
    if (!username) throw new RequestError(401, "loginRequired");
    const { username: name, password = "", currentPassword } = await readBody(req);
    if (typeof name !== "string" || !usernamePattern.test(name) ||
        typeof currentPassword !== "string" || currentPassword.length < 1 || currentPassword.length > 128 ||
        typeof password !== "string" || password.length > 128 || (password.length > 0 && password.length < 8)) {
      throw new RequestError(400, "invalidProfile");
    }
    const account = db.prepare("SELECT password_hash FROM residents WHERE username = ?").get(username);
    if (!account) throw new RequestError(401, "loginRequired");
    const attemptsAtAddress = limitLogin(req, res);
    if (!(await verifyPassword(currentPassword, account.password_hash))) {
      throw new RequestError(401, "invalidCurrentPassword");
    }
    attemptsAtAddress.count--;

    const passwordChanged = password.length > 0 && password !== currentPassword;
    const nextHash = passwordChanged ? await hashPassword(password) : account.password_hash;
    transaction(db, () => {
      if (sessionOwner(req, token) !== username) throw new RequestError(401, "loginRequired");
      const namedAccount = findResidentByLoginName(db, name);
      if (isReservedForAnotherAccount(name, username) || (namedAccount && namedAccount.username !== username)) {
        throw new RequestError(409, "usernameTaken");
      }
      const updated = db.prepare(`UPDATE residents SET login_name = ?, password_hash = ?
        WHERE username = ? AND password_hash = ?`).run(name === username ? null : name, nextHash, username, account.password_hash);
      if (updated.changes !== 1) throw new RequestError(401, "invalidCurrentPassword");
      if (passwordChanged) {
        db.prepare("DELETE FROM logins WHERE username = ? AND token_hash <> ?").run(username, token);
      }
    });
    json(res, 200, readState(db, username));
  }

  function logout(req, res, token) {
    if (sessionOwner(req, token)) db.prepare("DELETE FROM logins WHERE token_hash = ?").run(token);
    setCookie(res, "", 0);
    json(res, 200, readState(db, null));
  }

  return { sessionToken, sessionOwner, signInAssignedAccount, login, editProfile, logout };
}

module.exports = { createResidentSession };
