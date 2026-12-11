// Resolve runtime ports, network interfaces and phone entry addresses.
const { networkInterfaces } = require("node:os");
const { join } = require("node:path");
const root = join(__dirname, "..");

function phoneAddresses() {
  const addresses = [];
  for (const [name, records] of Object.entries(networkInterfaces())) {
    if (/^(utun|tun\d|tap\d|awdl|llw|wg\d|tailscale|zerotier|docker|br-|bridge|veth|vmnet|vboxnet|virbr|vethernet)|vpn|wintun/i.test(name)) continue;
    const preferred = /^(en0$|wl|wi-?fi|wlan|无线)/i.test(name);
    for (const { address, family, internal } of records) {
      if (family === "IPv4" && !internal && !address.startsWith("127.")) {
        addresses.push({ address, preferred });
      }
    }
  }
  addresses.sort((a, b) => Number(b.preferred) - Number(a.preferred));
  return [...new Set(addresses.map(record => record.address))];
}

function readConfig(args = process.argv, env = process.env) {
  const lan = args.includes("--lan");
  const classroom = args.includes("--classroom");
  const phonePath = classroom ? "/" : "/join";
  const host = lan ? "0.0.0.0" : "127.0.0.1";
  const portSetting = env.LAUNDRY_TEST_PORT;
  const requestedPort = Number(portSetting || 8096);
  const gatewayPort = Number(env.LAUNDRY_NODE_RED_PORT || 1886);
  const gatewayKey = env.LAUNDRY_RESIDENT_GATEWAY_KEY;
  if (!Number.isInteger(requestedPort) || requestedPort < 0 || requestedPort > 65535) {
    throw new Error("LAUNDRY_TEST_PORT must be an integer between 0 and 65535.");
  }
  if (!Number.isInteger(gatewayPort) || gatewayPort < 1 || gatewayPort > 65535) {
    throw new Error("LAUNDRY_NODE_RED_PORT must be an integer between 1 and 65535.");
  }
  return { lan, classroom, phonePath, host, portSetting, requestedPort, gatewayPort, gatewayKey };
}

module.exports = { root, phoneAddresses, readConfig };
