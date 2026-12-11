// Exercises the resident gateway with isolated sessions and a temporary database.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import accounts from "../../server/domain/account-service.cjs";
import database from "../../server/db/database.cjs";
import flowInstall from "../../scripts/resident-flows.cjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const washer = state => state.washers.find(row => row.washerId === "03");

async function reservePort() {
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  return probe;
}

function start(args, env) {
  const child = spawn(args[0], args.slice(1), { cwd: root, env, detached: process.platform !== "win32", stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  for (const stream of [child.stdout, child.stderr]) stream.on("data", chunk => { log = (log + chunk).slice(-5000); });
  return { child, log: () => log };
}

async function stop(service) {
  if (!service || service.child.exitCode !== null || service.child.signalCode !== null) return;
  const { child } = service;
  const exited = once(child, "exit");
  if (process.platform === "win32") child.kill("SIGTERM");
  else process.kill(-child.pid, "SIGTERM");
  await exited;
}

async function request(origin, path, { body, headers } = {}) {
  return fetch(origin + path, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? headers : { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
}

async function ready(origin, path) {
  for (let attempt = 0; attempt < 80; attempt++) {
    try { if ((await request(origin, path)).ok) return; } catch {}
    await delay(200);
  }
  throw new Error(`Timed out waiting for ${origin}${path}`);
}

function residentClient(origin, prefix = "") {
  let cookie;
  return async (path, body, status = 200) => {
    const headers = { origin, "sec-fetch-site": "same-origin" };
    if (cookie) headers.cookie = cookie;
    const response = await request(origin, prefix + path, { headers, body });
    const snapshot = await response.json();
    assert.equal(response.status, status, `${prefix}${path}: ${snapshot.error || "unexpected status"}`);
    const saved = response.headers.getSetCookie()[0];
    if (saved) cookie = saved.split(";")[0];
    return snapshot;
  };
}

async function classroomBrowser(origin, residents, modulePath) {
  const { chromium } = await import(pathToFileURL(modulePath));
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const pages = await Promise.all(residents.map(async (credentials, index) => {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
        locale: "en-US", reducedMotion: "reduce" });
      const signedIn = await context.request.post(origin + "/auth/login", { data: credentials });
      assert.equal(signedIn.status(), 200);
      const page = await context.newPage();
      if (index === 0) await page.clock.install();
      await page.addInitScript(() => {
        window.stateReads = [];
        window.residentWrites = [];
        window.roomNotices = 0;
        const fetch = window.fetch;
        const Source = window.EventSource;
        window.fetch = function (target, options) {
          const path = new URL(target, location.href).pathname;
          if (options?.method === "POST") window.residentWrites.push({ path, credentials: options.credentials });
          if (path === "/state" && (options?.method ?? "GET") === "GET") {
            window.stateReads.push(location.hash);
          }
          return fetch.call(this, target, options);
        };
        window.EventSource = class extends Source {
          constructor(...args) {
            super(...args);
            this.addEventListener("room-changed", () => window.roomNotices++);
          }
        };
      });
      await page.goto(origin);
      await page.waitForFunction(name => window.LaundryLoop?.store?.getModel().state.username === name, credentials.username);
      return page;
    }));

    const actor = pages[0];
    for (const hash of ["#/washer?washerId=03", "#/my-laundry", "#/history", "#/history/score", "#/"]) {
      await actor.evaluate(() => window.LaundryLoop.store.refresh());
      const before = await actor.evaluate(() => window.stateReads.length);
      await actor.evaluate(route => { location.hash = route; }, hash);
      await actor.waitForFunction(({ before, hash }) => window.stateReads.slice(before).includes(hash), { before, hash }, { timeout: 1500 });
    }
    console.log("PASS: switching each of the five classroom data pages triggers GET");
    return { browser, pages, actor };
  } catch (error) {
    await browser.close();
    throw error;
  }
}

async function verifyDetailPickup({ actor, pages }, sessionId) {
  const observer = pages[1];
  await observer.locator('a[href="#/washer?washerId=03&from=room"]').click();
  await observer.locator('[data-washer-inspector="03"]').waitFor();
  const action = '[data-action="test-pickup"]';
  assert.equal(await observer.locator(action).count(), 0);

  await actor.locator('#tabs a[href="#/my-laundry"]').click();
  await actor.locator(action).waitFor();
  await actor.locator('a[href="#/washer?washerId=03&from=my"]').click();
  const detail = actor.locator('[data-washer-inspector="03"]');
  const button = detail.locator(action);
  await button.waitFor();
  const path = `/test/washers/03/pickup/${sessionId}`;
  await actor.clock.pauseAt(new Date(await actor.evaluate(() => Date.now() + 1000)));
  try {
    await actor.route(new URL(path, actor.url()).href, route => route.fulfill({
      status: 409, json: { error: "pickupUnavailable" },
    }), { times: 1 });
    await button.dispatchEvent("click");
    await detail.getByRole("alert").filter({ hasText: "The washer status has changed." }).waitFor({ timeout: 3000 });
    assert.ok(await button.isEnabled());
  } finally {
    await actor.clock.resume();
  }
  const [response] = await Promise.all([
    actor.waitForResponse(response => new URL(response.url()).pathname === path),
    button.click(),
  ]);
  assert.equal(response.status(), 200);
  assert.equal(washer(await response.json()).status, "Available");
  await button.waitFor({ state: "detached" });
  assert.equal(await detail.getByRole("alert").count(), 0);
  assert.deepEqual(await actor.evaluate(() => window.residentWrites.at(-1)), { path, credentials: "include" });
  console.log("PASS: only the owner can collect in washer details, see an immediate failure, and retry through Expo");
}

async function verifyProfileUpdate(page, resident) {
  await page.locator('#header [data-action="account"]').click();
  await page.locator('#dialog [data-action="profile"]').click();
  const form = page.locator("#profile-form");
  const username = "updated-resident";
  await form.locator('[name="username"]').fill(username);
  await form.locator('[name="currentPassword"]').fill(resident.password);
  const [response] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === "/auth/profile"),
    form.locator('[type="submit"]').click(),
  ]);
  assert.equal(response.status(), 200);
  assert.equal((await response.json()).username, username);
  assert.deepEqual(await page.evaluate(() => window.residentWrites.at(-1)), { path: "/auth/profile", credentials: "include" });
  await page.reload();
  await page.waitForFunction(name => window.LaundryLoop?.store?.getModel().state.username === name, username);
  console.log("PASS: the Expo profile form updates the signed-in resident and survives reload");
}

export async function verifyResidentGateway() {
  const folder = await mkdtemp(join(tmpdir(), "mark6-gateway-"));
  const userDir = join(folder, "node-red");
  const dbPath = join(folder, "residents.sqlite");
  let app, gateway, ui;
  try {
    await mkdir(userDir);
    flowInstall.installResidentFlows(userDir, join(root, "nodered/laundry-loop-flows.json"));
    const db = database.openDatabase(dbPath);
    let residents;
    try {
      residents = await Promise.all(Array.from({ length: 6 }, (_, index) => accounts.assignPhoneAccount(db, `192.0.2.${index + 10}`)));
    } finally { db.close(); }
    assert.equal(new Set(residents.map(item => item.username)).size, 6);

    const probes = await Promise.all([reservePort(), reservePort()]);
    const [appPort, gatewayPort] = probes.map(probe => probe.address().port);
    await Promise.all(probes.map(probe => new Promise(resolve => probe.close(resolve))));
    const origin = `http://127.0.0.1:${appPort}`;
    const nodeRedOrigin = `http://127.0.0.1:${gatewayPort}`;
    const env = { ...process.env, LAUNDRY_DB: dbPath, LAUNDRY_TEST_PORT: String(appPort),
      LAUNDRY_NODE_RED_PORT: String(gatewayPort), LAUNDRY_MARK6_ORIGIN: origin,
      LAUNDRY_RESIDENT_GATEWAY_KEY: randomBytes(32).toString("base64url") };
    delete env.LAUNDRY_HARDWARE_WASHER;
    const nodeRed = env.MARK6_NODE_RED_EXECUTABLE
      ? [process.execPath, env.MARK6_NODE_RED_EXECUTABLE]
      : [process.platform === "win32" ? "npx.cmd" : "npx", "--yes", "--prefer-offline", "node-red"];
    const startGateway = () => start([...nodeRed, "--settings", "nodered/settings.cjs", "--userDir", userDir, "flows.json"], env);
    app = start([process.execPath, "server.cjs", "--classroom", "--lan"], env);
    await ready(origin, "/health");
    gateway = startGateway();
    await ready(origin, "/state");
    assert.equal((await request(nodeRedOrigin, "/laundry/resident")).status, 403);
    assert.equal((await request(origin, "/internal/resident/state", { headers: { "x-laundry-mark6-via": "node-red" } })).status, 403);

    const clients = residents.map(() => residentClient(origin));
    await Promise.all(clients.map(async (client, index) => {
      const login = await client("/auth/login", residents[index]);
      assert.equal(login.username, residents[index].username);
      assert.equal((await client("/state")).username, login.username);
    }));
    const test1 = residentClient(origin, "/test1");
    const test2 = residentClient(origin, "/test2");
    const phone = residentClient(origin, "/phone");
    await Promise.all([test1("/auth/login", residents[0]), test2("/auth/login", residents[1])]);
    const phoneSignup = await phone("/auth/enroll", {});
    assert.equal((await phone("/state")).username, phoneSignup.credentials.username);
    assert.equal((await test1("/state")).username, residents[0].username);
    assert.equal((await test2("/state")).username, residents[1].username);
    if (env.MARK6_PLAYWRIGHT_MODULE) ui = await classroomBrowser(origin, residents, env.MARK6_PLAYWRIGHT_MODULE);

    async function assertRoom(status, owner, historyCount) {
      const snapshots = await Promise.all(clients.map(client => client("/state")));
      snapshots.forEach((snapshot, index) => {
        assert.equal(washer(snapshot).status, status);
        assert.equal(washer(snapshot).isMine, index === owner);
        assert.equal(snapshot.sessions.filter(session => session.confirmedAt !== null).length, index === 0 ? historyCount : 0);
        if (index !== 0) assert.equal(washer(snapshot).sessionId, null);
      });
      if (ui) await Promise.all(ui.pages.map((page, index) => page.waitForFunction(({ status, mine, count }) => {
        const model = window.LaundryLoop.store.getModel();
        const machine = model.state.washers.find(item => item.washerId === "03");
        return machine?.status === status && machine.isMine === mine &&
          model.state.sessions.filter(session => session.confirmedAt !== null).length === count &&
          model.scoreSummary.score === (count ? 82 : 80);
      }, { status, mine: owner === index, count: index === 0 ? historyCount : 0 }, { timeout: 6000 })));
      return snapshots;
    }

    const actor = clients[0];
    const noticesBefore = ui && await Promise.all(ui.pages.map(page => page.evaluate(() => window.roomNotices)));
    const booked = await actor("/washers/03/check-in", {});
    assert.equal(washer(booked).isMine, true);
    await assertRoom("Checked in", 0, 0);
    if (ui) await Promise.all(ui.pages.map((page, index) => page.waitForFunction(before => window.roomNotices > before, noticesBefore[index])));
    await clients[1]("/washers/03/check-in", {}, 409);
    assert.equal(washer(await actor("/washers/03/cancel-check-in", {})).status, "Available");
    await assertRoom("Available", -1, 0);
    await actor("/washers/03/check-in", {});

    for (const [verb, status] of [["start", "Washing"], ["finish", "Awaiting pickup"]]) {
      const device = await request(nodeRedOrigin, "/laundry/device-events", { body: { washerId: "03", action: verb, loadWeightGrams: 120 } });
      assert.equal(device.status, 200);
      await assertRoom(status, 0, 0);
    }
    const sessionId = washer(await actor("/state")).sessionId;
    await clients[1](`/test/washers/03/pickup/${sessionId}`, {}, 409);
    if (ui) {
      await verifyDetailPickup(ui, sessionId);
    } else {
      assert.equal(washer(await actor(`/test/washers/03/pickup/${sessionId}`, {})).status, "Available");
    }
    await assertRoom("Available", -1, 1);
    const publicSnapshot = await (await request(nodeRedOrigin, "/laundry/state")).json();
    assert.deepEqual(publicSnapshot.sessions, []);
    assert.equal(publicSnapshot.username, null);
    console.log("PASS: six concurrent residents receive reservation, cancellation, wash, and pickup; owner history stays private");

    await stop(gateway);
    assert.equal((await request(origin, "/")).status, 200);
    const offline = await Promise.all(clients.map(client => client("/state", undefined, 502)));
    assert.ok(offline.every(body => body.error === "nodeRedUnavailable"));
    assert.deepEqual(await actor("/washers/03/check-in", {}, 502), { error: "nodeRedUnavailable" });
    if (ui) await Promise.all(ui.pages.map(page => page.getByText("Node-RED is offline.", { exact: false }).waitFor()));
    gateway = startGateway();
    await ready(origin, "/state");
    await assertRoom("Available", -1, 1);
    if (ui) await Promise.all(ui.pages.map(page => page.getByText("Node-RED is offline.", { exact: false }).waitFor({ state: "hidden" })));
    assert.equal((await actor("/auth/logout", {})).username, null);
    assert.equal((await clients[1]("/state")).username, residents[1].username);
    console.log("PASS: stopping only Node-RED preserves the page, returns 502, and all six clients recover after restart");
    if (ui) await verifyProfileUpdate(ui.pages[5], residents[5]);
  } catch (error) {
    if (app) console.error(app.log());
    if (gateway) console.error(gateway.log());
    throw error;
  } finally {
    await ui?.browser.close();
    await Promise.all([stop(gateway), stop(app)]);
    await rm(folder, { recursive: true, force: true });
  }
}
