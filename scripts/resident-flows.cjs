// Update the bundled resident gateway and public state reader in an existing Node-RED deployment.
const { readFileSync, renameSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const residentTab = "234a69c137e92e00";
const publicReader = new Set(["234a69c137e92b03", "234a69c137e92b04"]);

function renameLegacyText(text) {
  return text.replace("Laundry Loop - Mark 6", "Laundry Loop")
    .replaceAll("Mark 6", "Laundry Loop")
    .replace("Set LAUNDRY_MARK6_ORIGIN to", "Set the server origin to");
}

function updateBundledLabels(node, source) {
  if (!source || source.type !== node.type) return node;
  const updated = { ...node };
  for (const field of ["name", "label"]) {
    if (typeof node[field] === "string" && renameLegacyText(node[field]) === source[field]) {
      updated[field] = source[field];
    }
  }
  if (source.func && node.func?.includes("Mark 6")) {
    // Only change lines that still match a bundled message, even in a customized function.
    const officialLines = new Set(source.func.split("\n"));
    updated.func = node.func.split("\n").map(line => {
      const renamed = renameLegacyText(line);
      return officialLines.has(renamed) ? renamed : line;
    }).join("\n");
  }
  return updated;
}

function mergeResidentFlows(deployed, bundled) {
  const bundledNodes = new Map(bundled.map(node => [node.id, node]));
  const updated = deployed.filter(node => node.id !== residentTab && node.z !== residentTab).map(node => {
    const source = bundledNodes.get(node.id);
    const renamed = updateBundledLabels(node, source);
    if (!publicReader.has(node.id)) return renamed;
    return node.type === "function"
      ? { ...renamed, func: source.func, info: source.info }
      : { ...renamed, info: source.info };
  });
  return [...updated, ...bundled.filter(node => node.id === residentTab || node.z === residentTab)];
}

function installResidentFlows(userDir, bundledPath) {
  const dest = join(userDir, "flows.json");
  const bundledText = readFileSync(bundledPath, "utf8");
  let deployedText;
  try {
    deployedText = readFileSync(dest, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const mergedText = deployedText === undefined ? bundledText
    : JSON.stringify(mergeResidentFlows(JSON.parse(deployedText), JSON.parse(bundledText)), null, 2) + "\n";
  if (mergedText === deployedText) return;
  const temporary = join(userDir, `flows.${process.pid}.tmp`);
  writeFileSync(temporary, mergedText);
  renameSync(temporary, dest);
}

module.exports = { installResidentFlows, mergeResidentFlows };
