// Start the HTTP service for residents and devices.
const { startTestServer } = require("./server/index.cjs");

startTestServer().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
