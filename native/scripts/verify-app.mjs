// Checks sample data, pickup rules, routes and Node-RED integration.
import { advanceStateByClock, applyDrumWeight, getMyLaundryForWasher, getWasherTiming, mark1RoomView, restoreDrumWeights } from "../src/logic/laundryState.js";
import { fetchServerState, isMark1State, postStartWash } from "../src/services/api.js";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { mock } from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import {
  pickupScorePolicy,
  pickupScore,
  evaluateSessionOutcome,
} from "../src/logic/pickupScore.js";
import { createInitialState } from "../src/data/mock.js";
import { translations } from "../src/i18n.js";
import flowInstall from "../../scripts/resident-flows.cjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

function checkPickupScore() {
  const base = 1_795_680_000_000;
  const deadline1 = base + 600_000;

  const activeOnly = [
    { id: "s1", washerId: "01", startedAt: base - 2400_000, finishedAt: base, deadline: deadline1, confirmedAt: null },
  ];
  assert.equal(pickupScore(activeOnly, base + 60_000).score, 80);
  assert.equal(evaluateSessionOutcome(activeOnly[0], base + 60_000).status, "active");

  const onTimeSessions = [
    { id: "s1", washerId: "01", startedAt: base - 2400_000, finishedAt: base, deadline: deadline1, confirmedAt: base + 240_000 },
  ];
  const resOnTime = pickupScore(onTimeSessions, base + 300_000);
  assert.equal(resOnTime.score, 82);
  assert.equal(resOnTime.ledger.length, 1);
  assert.equal(resOnTime.ledger[0].delta, 2);

  const overdueRes = pickupScore(activeOnly, deadline1 + 5000);
  assert.equal(overdueRes.score, 77);
  assert.equal(overdueRes.ledger[0].reason, "overdue");
  assert.equal(overdueRes.ledger[0].delta, -3);

  const lateCollected = [
    { id: "s1", washerId: "01", startedAt: base - 2400_000, finishedAt: base, deadline: deadline1, confirmedAt: deadline1 + 30_000 },
    { id: "s1", washerId: "01", startedAt: base - 2400_000, finishedAt: base, deadline: deadline1, confirmedAt: deadline1 + 90_000 },
  ];
  const lateRes = pickupScore(lateCollected, deadline1 + 120_000);
  assert.equal(lateRes.score, 77);
  assert.equal(lateRes.ledger.length, 1);

  const manyGood = Array.from({ length: 20 }, (_, i) => ({
    id: `g-${i}`,
    deadline: base + (i + 1) * 1000,
    confirmedAt: base + (i + 1) * 1000 - 10,
  }));
  assert.equal(pickupScore(manyGood, base + 100_000).score, pickupScorePolicy.maximum);

  const manyBad = Array.from({ length: 40 }, (_, i) => ({
    id: `b-${i}`,
    deadline: base + (i + 1) * 1000,
    confirmedAt: null,
  }));
  assert.equal(pickupScore(manyBad, base + 100_000).score, pickupScorePolicy.minimum);

  console.log("PASS: pickupScore policy, idempotency & bounds");
}

function checkDataContract() {
  const allowedStatuses = new Set(["Available", "Washing", "Awaiting pickup"]);
  for (const mode of ["ontime", "overdue15s", "washing10s"]) {
    const state = createInitialState({ demoMode: mode, now: 1_795_683_886_000 });
    assert.equal(state.washers.length, 3);
    for (const w of state.washers) {
      assert.match(w.washerId, /^\d{2}$/);
      assert.ok(allowedStatuses.has(w.status), `Invalid status ${w.status}`);
      assert.equal(typeof w.pickupDeadline, "string");
      assert.equal(typeof w.minutesLeft, "number");
      assert.ok(w.minutesLeft >= 0);
      if (w.status === "Awaiting pickup") {
        assert.match(w.pickupDeadline, /^\d{2}:\d{2}$/);
      } else {
        assert.equal(w.pickupDeadline, "");
      }
    }
  }
  assert.ok(translations.en.tabs.room && translations.zh.tabs.room);
  console.log("PASS: W5S2 data contract & bilingual dictionary");
}

async function checkMark1Sources() {
  const requests = [];
  const originalFetch = globalThis.fetch;
  let response;
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    return { ok: true, status: 200, text: async () => JSON.stringify(response) };
  };
  try {
    const sample = await fetchServerState("mock");
    assert.equal(requests.length, 0);
    assert.ok(isMark1State(sample));
    const view = mark1RoomView(sample, sample.now);
    assert.deepEqual(view.sessions, sample.sessions);
    const pickup = view.washers.find(w => w.status === "Awaiting pickup" && w.isMine);
    assert.equal(view.sessions.find(s => s.id === pickup.sessionId).washerId, pickup.washerId);
    for (const [i, washer] of view.washers.entries()) {
      const { secondsLeft, isOverdue, ...published } = washer;
      assert.deepEqual(published, sample.washers[i]);
    }
    assert.equal(pickup.secondsLeft, Math.ceil((pickup.deadlineAt - sample.now) / 1000));
    const washing = view.washers.find(w => w.status === "Washing" && w.isMine);
    assert.deepEqual(view.washers.filter(w => w.isMine).map(w => w.washerId), ["01", "02"]);
    const laterNow = sample.now + 2_000;
    assert.ok(getWasherTiming(pickup, laterNow).progress < getWasherTiming(pickup, sample.now).progress);
    assert.ok(getWasherTiming(washing, laterNow).progress > getWasherTiming(washing, sample.now).progress);
    const offline = { ...pickup, online: false, lastSeenAt: sample.now };
    assert.deepEqual(getWasherTiming(offline, laterNow), getWasherTiming(pickup, sample.now));
    const completed = advanceStateByClock(sample, washing.washEndsAt);
    const awaiting = completed.washers.find(w => w.washerId === washing.washerId);
    assert.equal(awaiting.status, "Awaiting pickup");
    assert.equal(getWasherTiming(awaiting, washing.washEndsAt).remainingSeconds, 90);
    assert.equal(getWasherTiming(awaiting, awaiting.deadlineAt).progress, 0);

    const publicUrl = "http://example.test:1880/laundry/state";
    response = {
      ...sample, username: null, sessions: [],
      washers: sample.washers.map(w => ({ ...w, sessionId: null, isMine: false, online: false, lastSeenAt: sample.now })),
    };
    const room = await fetchServerState(publicUrl);
    assert.equal(requests[0].url, publicUrl);
    assert.equal(requests[0].options.credentials, "omit");
    const later = mark1RoomView(room, pickup.deadlineAt + 1000);
    assert.deepEqual(later.sessions, []);
    assert.ok(later.washers.every(w => w.sessionId === null && w.isMine === false));
    assert.equal(later.washers.find(w => w.washerId === pickup.washerId).secondsLeft, pickup.secondsLeft);
    for (const source of ["mock", publicUrl]) {
      await assert.rejects(postStartWash(source, "03", {}), /read-only/i);
    }
    assert.equal(requests.length, 1);
    response = sample;
    await assert.rejects(fetchServerState(publicUrl), /anonymous/i);

    response = createInitialState({ now: sample.now });
    const legacyUrl = "http://example.test:1880";
    assert.deepEqual(await fetchServerState(legacyUrl), response);
    assert.equal(requests.at(-1).url, legacyUrl + "/state");
    await postStartWash(legacyUrl + "/state", "03", {});
    assert.equal(requests.at(-1).url, legacyUrl + "/washers/03/start");
    assert.equal(requests.at(-1).options.method, "POST");
  } finally {
    globalThis.fetch = originalFetch;
  }
  console.log("PASS: classroom sample, public read-only room, offline timing and writable Node-RED source");
}

function checkPackageDeps() {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const forbidden = ["react-native-svg", "expo-blur", "expo-linear-gradient", "@expo/vector-icons"];
  for (const dep of forbidden) {
    assert.equal(pkg.dependencies[dep], undefined, `Forbidden unbundled dep: ${dep}`);
  }
  for (const asset of [
    "loop-watermark.png",
    "washer-single.png",
    "room-cutaway.png",
    "loop-logo.png",
  ]) {
    const p = path.join(rootDir, "assets", asset);
    assert.ok(fs.existsSync(p), `Missing asset: ${asset}`);
    assert.ok(fs.statSync(p).size > 500, `Asset looks empty: ${asset}`);
  }
  console.log("PASS: package.json zero extra native deps & required visual assets");
}

function checkWasherDetailSelection() {
  const washers = [
    { washerId: "01", status: "Washing", isMine: true },
    { washerId: "02", status: "Awaiting pickup", isMine: true },
    { washerId: "03", status: "Awaiting pickup", isMine: false },
  ];
  const state = { washers, sessions: [
    { washerId: "01", confirmedAt: 20 }, { washerId: "02", confirmedAt: null },
    { washerId: "02", confirmedAt: 15 }, { washerId: "02", confirmedAt: 10 },
  ] };
  assert.equal(getMyLaundryForWasher(state, "02").myActiveWasher, washers[1]);
  assert.equal(getMyLaundryForWasher(state, "01").myActiveWasher, washers[0]);
  const empty = { myActiveWasher: null, lastCompletedSession: null };
  assert.deepEqual(getMyLaundryForWasher(state, "03"), empty);
  assert.deepEqual(getMyLaundryForWasher(state, "99"), empty);
  washers[1] = { washerId: "02", status: "Available", isMine: false };
  assert.deepEqual(getMyLaundryForWasher(state, "02"), {
    myActiveWasher: null, lastCompletedSession: state.sessions[2],
  });
  console.log("PASS: route washerId selects the current owned load or that washer's pickup result");
}

function checkLocalWeightDetection() {
  const start = 1_795_683_886_000;
  const initial = createInitialState({ now: start });
  const mine = initial.washers[0];
  const other = initial.washers[2];
  const run = (state, washer, grams, now = start) =>
    applyDrumWeight(state, washer.washerId, washer.sessionId, grams, now);

  const legacy = structuredClone(initial);
  delete legacy.washers[0].loadWeightGrams;
  assert.equal(restoreDrumWeights(legacy).washers[0].loadWeightGrams, null);

  let state = run(initial, mine, 120);
  state = run(state, mine, 1);
  assert.equal(state.washers[0].status, "Awaiting pickup");
  assert.equal(state.washers[0].loadWeightGrams, 1);
  assert.equal(state.sessions[0].confirmedAt, null);
  state = run(state, mine, 0, start + 1000);
  assert.equal(state.washers[0].status, "Available");
  assert.equal(state.sessions[0].confirmedAt, start + 1000);
  state = run(state, mine, 0, start + 2000);
  assert.equal(state.sessions[0].confirmedAt, start + 1000);

  state = run(state, other, 0);
  assert.equal(state.washers[2].status, "Washing");
  state = advanceStateByClock(state, other.washEndsAt);
  assert.equal(state.washers[2].status, "Awaiting pickup");
  assert.equal(state.washers[2].loadWeightGrams, null);
  state = run(state, other, 120, other.washEndsAt + 1000);
  state = advanceStateByClock(state, state.washers[2].deadlineAt + 1000);
  assert.equal(state.washers[2].status, "Awaiting pickup");
  assert.equal(state.washers[2].isOverdue, true);
  const ownHistory = state.sessions;
  state = run(state, other, 0, state.updatedAt + 1000);
  assert.equal(state.washers[2].status, "Available");
  assert.equal(state.sessions, ownHistory);
  assert.equal(state.lastCompletedSessionId, mine.sessionId);
  console.log("PASS: offline drum weights, legacy snapshots and owner-only history");
}

async function checkNodeRedFlow() {
  const flowFile = "nodered/laundry-loop-flows.json";
  const nodes = JSON.parse(fs.readFileSync(path.join(rootDir, "..", flowFile), "utf8"));
  assert.equal(fs.existsSync(path.join(rootDir, flowFile)), false, "Use the shared Laundry Loop flow source");

  const nodeByName = (name, type) => {
    const node = nodes.find(item => item.name === name && item.type === type);
    assert.ok(node, `Missing Node-RED ${type} node: ${name}`);
    return node;
  };
  const assertRoute = (...route) => {
    for (let i = 1; i < route.length; i++) {
      const from = route[i - 1];
      const to = route[i];
      assert.ok(from.wires?.[0]?.includes(to.id) || from.links?.includes(to.id), `${from.name} must reach ${to.name}`);
    }
  };
  const mqttIn = nodeByName("Subscribe to all washers", "mqtt in");
  const mqttOut = nodeByName("Publish to washer indicator", "mqtt out");
  const command = nodeByName("Build control request", "function");
  const send = nodeByName("Send to Laundry Loop", "http request");
  const report = nodeByName("Report washer status", "function");
  assert.equal(mqttIn.topic, "laundry/mark6/washer/+/event");
  assert.equal(mqttIn.broker, mqttOut.broker);
  assert.equal(String(mqttIn.qos), "2");
  assert.equal(String(mqttOut.qos), "2");
  assert.equal(mqttOut.retain, "false");
  assertRoute(mqttIn, nodeByName("Read MQTT device event", "function"),
    nodeByName("Apply shared washer controls", "link out"), nodeByName("Washer commands", "link in"), command);
  const httpControl = nodeByName("POST /laundry/device-events", "http in");
  assert.equal(httpControl.url, "/laundry/device-events");
  assert.equal(httpControl.method, "post");
  assert.equal(send.method, "POST");
  assertRoute(httpControl, command, send, report);
  assert.ok(report.wires[1].includes(nodeByName("Return device result", "http response").id));

  const httpState = nodeByName("GET /laundry/state", "http in");
  assert.equal(httpState.url, "/laundry/state");
  assert.equal(httpState.method, "get");
  assertRoute(httpState, nodeByName("Choose Laundry Loop address", "function"), nodeByName("GET Laundry Loop public state", "http request"),
    nodeByName("Public room snapshot", "function"), nodeByName("Return JSON", "http response"));
  assertRoute(nodeByName("Check broker connection", "function"), nodeByName("GET /laundry/state", "http request"),
    nodeByName("Send only status changes", "function"), mqttOut);

  const functions = new Map(nodes.filter(node => node.type === "function").map(node => [
    node.name, new vm.Script(`(function() {\n${node.func}\n})()`, { filename: node.name }),
  ]));
  const context = new Map();
  const env = new Map([["LAUNDRY_MARK6_ORIGIN", "http://127.0.0.1:18096"], ["LAUNDRY_NODE_RED_PORT", "11886"],
    ["LAUNDRY_RESIDENT_GATEWAY_KEY", "fixture-key"]]);
  const run = (name, msg) => structuredClone(functions.get(name).runInNewContext({
    msg,
    env,
    flow: context,
    node: { status() {}, warn() {} },
  }));

  const origin = "http://127.0.0.1:18096";
  assert.equal(run("Choose Laundry Loop address", { req: {}, res: {} })[0].url, origin + "/internal/public-state");
  const read = nodeByName("Read resident state", "http in");
  const write = nodeByName("Resident actions", "http in");
  const prepare = nodeByName("Forward to Laundry Loop", "function");
  const upstream = nodeByName("Laundry Loop resident API", "http request");
  const result = nodeByName("Return status and session", "function");
  const respond = nodeByName("Return to the App", "http response");
  assert.deepEqual([read.method, write.method, read.url, write.url], ["get", "post", "/laundry/resident", "/laundry/resident"]);
  assertRoute(read, prepare, upstream, result, respond);
  assertRoute(write, prepare, upstream, result, respond);
  assert.equal(run(prepare.name, { req: { headers: {} } })[1].statusCode, 403);
  const resident = run(prepare.name, { req: { method: "POST", headers: {
    "x-laundry-mark6-gateway-key": "fixture-key", "x-laundry-mark6-target": "/test2/auth/login",
    "x-laundry-mark6-authority": "localhost:18096", "x-laundry-mark6-client-address": "127.0.0.1",
    "content-type": "application/json", cookie: "test2=fixture-cookie",
  } }, payload: {} })[0];
  assert.equal(resident.url, origin + "/internal/resident/test2/auth/login");
  assert.equal(resident.headers.cookie, "test2=fixture-cookie");
  assert.equal(resident.headers["x-laundry-mark6-via"], "node-red");
  const returned = run(result.name, { statusCode: 401, payload: '{"error":"loginRequired"}',
    headers: { "content-type": "application/json", "set-cookie": ["test2=; Max-Age=0"], "retry-after": "9" } });
  assert.equal(returned.statusCode, 401);
  assert.deepEqual(returned.headers["set-cookie"], ["test2=; Max-Age=0"]);
  assert.equal(returned.headers["retry-after"], "9");
  assert.deepEqual(JSON.parse(run(result.name, { error: {} }).payload), { error: "nodeRedUnavailable" });

  const legacyFlow = nodes.filter(node => node.id !== read.z && node.z !== read.z)
    .map(node => node.name === "Choose Laundry Loop address" ? { ...node, name: "Choose Mark 6 address", func: 'msg.url = "/state";' } : node);
  const customNode = { id: "user-note", type: "comment", z: legacyFlow[0].id, name: "Local note" };
  const indicator = legacyFlow.find(node => node.name === "Send only status changes");
  const localMessage = "node.warn('Local diagnostic');\n";
  const oldIndicator = { ...indicator, name: "Local indicator", x: 798, func: localMessage + indicator.func.replace("Waiting for Laundry Loop", "Waiting for Mark 6") };
  const deployed = legacyFlow.map(node => node.id === indicator.id ? oldIndicator : node);
  const upgraded = flowInstall.mergeResidentFlows([...deployed, customNode], nodes);
  assert.deepEqual(upgraded.find(node => node.id === customNode.id), customNode);
  assert.deepEqual(upgraded.find(node => node.id === indicator.id), { ...oldIndicator, func: localMessage + indicator.func });
  assert.deepEqual(upgraded.filter(node => node.z === read.z), nodes.filter(node => node.z === read.z));
  assert.match(upgraded.find(node => node.name === "Choose Laundry Loop address").func, /internal\/public-state/);
  assert.deepEqual(flowInstall.mergeResidentFlows(upgraded, nodes), upgraded);
  const topic = "laundry/mark6/washer/01/event";
  assert.equal(run("Read MQTT device event", { topic, payload: "{}", retain: true }), null);
  assert.equal(run("Read MQTT device event", { topic, payload: "invalid JSON" }), null);
  assert.equal(run("Read MQTT device event", { topic, payload: '{"washerId":"02"}' }), null);

  const oldEnv = { LAUNDRY_DB: process.env.LAUNDRY_DB, LAUNDRY_HARDWARE_WASHER: process.env.LAUNDRY_HARDWARE_WASHER };
  process.env.LAUNDRY_DB = ":memory:";
  process.env.LAUNDRY_HARDWARE_WASHER = "03";
  const clock = mock.timers;
  clock.enable({ apis: ["Date"], now: 1_795_683_886_000 });
  let lab;
  try {
    const { createLab } = await import("../../lab.cjs");
    const { checkIn, readState } = await import("../../server/domain/laundry-service.cjs");
    lab = await createLab();
    const state = (username = null) => readState(lab.db, username);
    const washer = (id, username) => state(username).washers.find(item => item.washerId === id);
    const postEvent = (id, event) => {
      clock.tick(1);
      const parsed = run("Read MQTT device event", { topic: `laundry/mark6/washer/${id}/event`, payload: JSON.stringify(event) });
      const [request, rejected] = run("Build control request", parsed);
      assert.equal(rejected, null);
      assert.equal(request.url, origin + "/internal/washer-control");
      assert.equal(request.headers["x-laundry-mark6-control"], "node-red");
      assert.deepEqual(request.payload, { ...event, washerId: id });
      const [result] = run("Report washer status", { ...request, statusCode: 200, payload: lab.control(request.payload) });
      assert.equal(result.payload.ok, true);
      return result.payload.washer;
    };

    run("Check broker connection", { _msgid: "verify", status: { fill: "green", shape: "dot" } });
    const indicators = () => {
      const poll = run("Check broker connection", {});
      assert.equal(poll.url, "http://127.0.0.1:11886/laundry/state");
      const [response] = run("Public room snapshot", { res: {}, statusCode: 200, payload: state() });
      assert.equal(response.headers["access-control-allow-origin"], "*");
      assert.deepEqual(response.payload.sessions, []);
      assert.ok(response.payload.washers.every(item => !item.isMine && item.sessionId === null));
      const result = run("Send only status changes", { ...poll, statusCode: 200, payload: response.payload });
      return Object.fromEntries((result?.[0] ?? []).map(message => {
        const { washerId, indicator } = message.payload;
        assert.equal(message.topic, `laundry/mark6/washer/${washerId}/indicator`);
        return [washerId, indicator];
      }));
    };

    assert.deepEqual(indicators(), { "01": "READY", "02": "READY", "03": "DARK" });
    const first = postEvent("01", { action: "start", username: "test1", loadWeightGrams: 120 });
    postEvent("02", { action: "start", username: "test2", loadWeightGrams: 80 });
    assert.deepEqual(indicators(), { "01": "WASHING", "02": "WASHING" });
    assert.throws(() => postEvent("01", { action: "start" }), { status: 409, message: "washerUnavailable" });
    assert.throws(() => postEvent("01", { action: "weight", loadWeightGrams: 0 }), { status: 409, message: "washerUnavailable" });
    const firstSession = washer("01", "test1").sessionId;
    assert.ok(firstSession);
    assert.equal(washer("01", "test2").sessionId, null);

    clock.setTime(first.washEndsAt);
    lab.tick();
    assert.deepEqual(indicators(), { "01": "PICKUP" });
    const waiting = washer("01", "test1");
    assert.equal(waiting.deadlineAt - waiting.finishedAt, 90_000);
    assert.equal(washer("02").status, "Washing");
    assert.throws(() => lab.pickup("test2", "01", firstSession), { status: 409, message: "pickupUnavailable" });
    assert.equal(postEvent("01", { action: "weight", loadWeightGrams: 1 }).status, "Awaiting pickup");
    assert.deepEqual(indicators(), {});
    assert.equal(postEvent("01", { action: "weight", loadWeightGrams: 0 }).status, "Available");
    assert.deepEqual(indicators(), { "01": "READY" });
    postEvent("01", { action: "weight", loadWeightGrams: 0 });
    lab.pickup("test1", "01", firstSession);
    assert.deepEqual(indicators(), {});
    assert.deepEqual(state("test1").sessions.map(session => session.id), [firstSession]);
    assert.equal(pickupScore(state("test1").sessions, Date.now()).score, 82);
    assert.deepEqual(state("test2").sessions, []);

    const finished = postEvent("02", { action: "finish" });
    assert.equal(finished.deadlineAt - finished.finishedAt, 90_000);
    assert.deepEqual(indicators(), { "02": "PICKUP" });
    clock.setTime(finished.deadlineAt + 1);
    lab.tick();
    assert.equal(washer("02").status, "Awaiting pickup");
    postEvent("02", { action: "weight", loadWeightGrams: 0 });
    assert.deepEqual(indicators(), { "02": "READY" });
    assert.equal(pickupScore(state("test2").sessions, Date.now()).score, 77);

    assert.throws(() => postEvent("03", { action: "start" }), { status: 409, message: "hardwareWasher" });
    lab.hardwareTelemetry("03", { phase: "idle", observedAt: Date.now(), loadWeightGrams: 0 });
    assert.deepEqual(indicators(), { "03": "READY" });
    checkIn(lab.db, "03", "test1");
    clock.tick(1);
    const startedAt = Date.now();
    const cycle = { cycleId: "verify-pi5", startedAt, estimatedEndAt: startedAt + 10_000 };
    lab.hardwareTelemetry("03", { ...cycle, phase: "washing", observedAt: startedAt, loadWeightGrams: 120 });
    assert.deepEqual(indicators(), { "03": "WASHING" });
    clock.tick(10_000);
    const hardwareFinish = { ...cycle, phase: "finished", finishedAt: Date.now() };
    lab.hardwareTelemetry("03", { ...hardwareFinish, observedAt: Date.now(), loadWeightGrams: 120 });
    assert.deepEqual(indicators(), { "03": "PICKUP" });
    assert.equal(washer("03").deadlineAt - hardwareFinish.finishedAt, 90_000);
    clock.tick(1);
    const empty = { ...hardwareFinish, observedAt: Date.now(), loadWeightGrams: 0 };
    lab.hardwareTelemetry("03", empty);
    lab.hardwareTelemetry("03", empty);
    assert.deepEqual(indicators(), { "03": "READY" });
    assert.equal(state("test1").sessions.filter(session => session.washerId === "03").length, 1);
    assert.deepEqual(indicators(), {});
  } finally {
    lab?.close();
    clock.reset();
    for (const [key, value] of Object.entries(oldEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }

  console.log("PASS: Laundry Loop MQTT routing, HTTP public state, per-washer pickup and Pi telemetry");
}

checkPickupScore();
checkDataContract();
await checkMark1Sources();
checkPackageDeps();
checkLocalWeightDetection();
checkWasherDetailSelection();
await checkNodeRedFlow();
if (process.argv.includes("--gateway")) {
  const { verifyResidentGateway } = await import("./verify-resident-gateway.mjs");
  await verifyResidentGateway();
}
console.log("ALL CHECKS PASSED");
