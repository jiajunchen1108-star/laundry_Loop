// Launch and supervise the HTTP server, Node-RED, Mosquitto and the optional Pi monitor.
const { spawn } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const { existsSync, mkdirSync } = require("node:fs");
const { join } = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { installResidentFlows } = require("./resident-flows.cjs");

const root = join(__dirname, "..");
const children = new Set();
const retries = new Set();
const separateGroups = process.platform !== "win32";
const lan = process.argv.includes("--lan");
const hardware = process.argv.includes("--hardware");
if (hardware) process.env.LAUNDRY_HARDWARE_WASHER ||= "03";
const { hardwareWasher } = require("../server/domain/devices.cjs");
const userDir = process.env.LAUNDRY_NODE_RED_USER_DIR || join(root, ".runtime", hardwareWasher ? "node-red-hardware" : "node-red");
let stopping = false;

function port(name, fallback) {
  const value = Number(process.env[name] || fallback);
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(`${name} must be a port from 1 to 65535.`);
  }
  return value;
}

function stop(exitCode) {
  if (stopping) return;
  stopping = true;
  for (const retry of retries) clearTimeout(retry);
  process.exitCode = exitCode;
  for (const child of children) {
    if (!child.pid) continue;
    try {
      if (separateGroups) process.kill(-child.pid, "SIGTERM");
      else child.kill();
    } catch (error) {
      if (error.code !== "ESRCH") console.error(error.message);
    }
  }
}

function run(name, command, args, env, retry = false) {
  const child = spawn(command, args, {
    cwd: root, stdio: "inherit", detached: separateGroups, env,
  });
  children.add(child);
  child.once("error", error => ended(error.message, 1, !["ENOENT", "EACCES"].includes(error.code)));
  child.once("exit", (code, signal) => ended(signal ?? code, code));
  function ended(reason, code, retryable = true) {
    children.delete(child);
    if (stopping) return;
    console.error(`${name} exited (${reason}).`);
    if (retry && retryable) {
      console.error(`Restarting ${name} in 5 seconds.`);
      const timer = setTimeout(() => {
        retries.delete(timer);
        run(name, command, args, env, retry);
      }, 5000);
      retries.add(timer);
    } else if (!retry) {
      stop(code || 1);
    }
  }
}

function startPiMonitor(httpPort) {
  const calibration = process.env.LAUNDRY_PI_CALIBRATION || join(root, ".runtime", "pi5-calibration.json");
  const python = process.env.LAUNDRY_PI_PYTHON || join(root, ".runtime", "pi5-venv", "bin", "python");
  if (process.platform !== "linux" || !existsSync("/dev/i2c-1")) {
    console.log(`Hardware washer ${hardwareWasher}: offline (Pi 5 I²C is unavailable on this host).`);
    return;
  }
  if (!existsSync(calibration)) {
    console.log(`Hardware washer ${hardwareWasher}: offline (missing sensor calibration at ${calibration}).`);
    return;
  }
  console.log(`Hardware washer ${hardwareWasher}: waiting for Pi 5 sensor readings.`);
  run("Pi 5 monitor", python, ["-u", "hardware/pi5/monitor.py", "run"], {
    ...process.env, LAUNDRY_TEST_PORT: String(httpPort), PYTHONUNBUFFERED: "1",
  }, true);
}

async function waitForRoom(url) {
  const deadline = Date.now() + 120_000;
  while (!stopping && Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1500) });
      if (response.ok && Array.isArray((await response.json()).washers)) return true;
    } catch {
    }
    await delay(500);
  }
  if (!stopping) console.error(`Node-RED is unavailable. Laundry Loop remains open and will reconnect when the flow is ready.`);
  return false;
}

async function start() {
  const httpPort = port("LAUNDRY_TEST_PORT", 8096);
  const editorPort = port("LAUNDRY_NODE_RED_PORT", 1886);
  const origin = `http://127.0.0.1:${httpPort}`;
  const editor = `http://127.0.0.1:${editorPort}`;
  const gatewayKey = randomBytes(32).toString("base64url");
  mkdirSync(userDir, { recursive: true });
  installResidentFlows(userDir, join(root, "nodered", "laundry-loop-flows.json"));

  run("Mosquitto", "mosquitto", ["-c", "mosquitto.conf"]);
  const serverArgs = ["server.cjs", ...(lan ? ["--lan"] : [])];
  if (process.argv.includes("--classroom")) serverArgs.push("--classroom");
  run("Laundry Loop HTTP", process.execPath, serverArgs, {
    ...process.env, LAUNDRY_TEST_PORT: String(httpPort), LAUNDRY_NODE_RED_PORT: String(editorPort),
    LAUNDRY_RESIDENT_GATEWAY_KEY: gatewayKey,
  });
  run("Node-RED", process.platform === "win32" ? "npx.cmd" : "npx", [
    "--yes", "--prefer-offline", "node-red", "--settings", "nodered/settings.cjs", "--userDir", userDir, "flows.json",
  ], {
    ...process.env, LAUNDRY_MARK6_ORIGIN: origin, LAUNDRY_NODE_RED_PORT: String(editorPort),
    LAUNDRY_RESIDENT_GATEWAY_KEY: gatewayKey,
  }, true);
  if (hardware) startPiMonitor(httpPort);

  if (await waitForRoom(`${origin}/state`)) {
    console.log(`\nLaundry Loop ready\nApp / HTTP: ${origin}/\nNode-RED: ${editor}/\nMosquitto: mqtt://127.0.0.1:18886\nPress Ctrl+C to stop Laundry Loop.`);
  }
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
start().catch(error => {
  console.error(error.message);
  stop(1);
});
