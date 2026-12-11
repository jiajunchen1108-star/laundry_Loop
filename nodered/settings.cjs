// Bind the Node-RED editor to its local address and configured port.
const port = Number(process.env.LAUNDRY_NODE_RED_PORT || 1886);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("LAUNDRY_NODE_RED_PORT must be an integer between 1 and 65535.");
}

module.exports = { uiHost: "127.0.0.1", uiPort: port, lang: "en-US" };
