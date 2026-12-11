// Manage the SQLite schema, transactions and exclusive access to a laundry room.
const { mkdirSync, realpathSync } = require("node:fs");
const { basename, dirname, join } = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { hardwareWasher } = require("../domain/devices.cjs");

function databasePath() {
  const filename = hardwareWasher ? `hardware-${hardwareWasher}.sqlite` : "laundry.sqlite";
  return process.env.LAUNDRY_DB || join(__dirname, "../..", ".runtime", filename);
}

function enableWal(db) {
  const deadline = performance.now() + 5000;
  const wait = new Int32Array(new SharedArrayBuffer(4));
  for (;;) {
    try {
      db.exec("PRAGMA journal_mode = WAL");
      return;
    } catch (error) {
      if ((error.errcode & 255) !== 5 || performance.now() >= deadline) throw error;
      Atomics.wait(wait, 0, 0, 25);
    }
  }
}

function openDatabase(file = databasePath()) {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA busy_timeout = 5000");
  if (file !== ":memory:") enableWal(db);
  transaction(db, () => {
    db.exec(`CREATE TABLE IF NOT EXISTS residents (
      username TEXT PRIMARY KEY,
      password_hash TEXT NOT NULL,
      login_name TEXT
    ) STRICT`);
    if (!db.prepare("PRAGMA table_info(residents)").all().some(column => column.name === "login_name")) {
      db.exec("ALTER TABLE residents ADD COLUMN login_name TEXT");
    }
    db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS residents_login_name
      ON residents (COALESCE(login_name, username) COLLATE NOCASE);
    CREATE TABLE IF NOT EXISTS phone_assignments (
      ip TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE REFERENCES residents(username) ON DELETE CASCADE
    ) STRICT;
    CREATE TABLE IF NOT EXISTS logins (
      token_hash TEXT PRIMARY KEY,
      username TEXT NOT NULL REFERENCES residents(username) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS washers (
      washer_id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL,
      last_observed_at INTEGER,
      last_report TEXT,
      load_weight INTEGER,
      active_session TEXT REFERENCES washes(id),
      checked_in_by TEXT REFERENCES residents(username),
      checked_in_at INTEGER,
      check_in_expires INTEGER
    ) STRICT;
    CREATE TABLE IF NOT EXISTS washes (
      id TEXT PRIMARY KEY,
      washer_id TEXT NOT NULL REFERENCES washers(washer_id),
      device_cycle_id TEXT NOT NULL,
      username TEXT REFERENCES residents(username),
      cycle_key TEXT,
      started_at INTEGER NOT NULL,
      estimated_end_at INTEGER,
      finished_at INTEGER,
      deadline_at INTEGER,
      picked_up_at INTEGER,
      UNIQUE (washer_id, device_cycle_id)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS washes_by_resident ON washes(username, finished_at);
    CREATE TABLE IF NOT EXISTS prior_check_ins (
      washer_id TEXT NOT NULL REFERENCES washers(washer_id) ON DELETE CASCADE,
      username TEXT NOT NULL REFERENCES residents(username),
      starts_at INTEGER NOT NULL,
      ends_at INTEGER NOT NULL,
      PRIMARY KEY (washer_id, starts_at)
    ) STRICT;
    `);
  });
  return db;
}

function lockLabDatabase(file) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  let location;
  try {
    location = realpathSync(file);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    location = join(realpathSync(dirname(file)), basename(file));
  }

  const owner = new DatabaseSync(location + ".lock");
  try {
    owner.exec("BEGIN EXCLUSIVE");
  } catch (error) {
    owner.close();
    if ((error.errcode & 255) === 5) {
      throw new Error("This Laundry Loop database is already in use. Stop its running server or specify a different LAUNDRY_DB.");
    }
    throw error;
  }
  return { location, owner };
}

function openLabDatabase(file = databasePath()) {
  const lock = file === ":memory:" ? null : lockLabDatabase(file);
  try {
    const db = openDatabase(lock?.location ?? file);
    let closed = false;
    return {
      db,
      close() {
        if (closed) return;
        closed = true;
        try { db.close(); }
        finally { lock?.owner.close(); }
      },
    };
  } catch (error) {
    lock?.owner.close();
    throw error;
  }
}

function transaction(db, action) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = action();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

module.exports = { openDatabase, openLabDatabase, transaction };
