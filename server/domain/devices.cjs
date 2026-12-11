// Select the physical washer from the configured washer IDs.
const { washerIds } = require("../../shared/constants.js");
const hardwareWasher = process.env.LAUNDRY_HARDWARE_WASHER || null;

if (hardwareWasher !== null && !washerIds.includes(hardwareWasher)) {
  throw new Error("LAUNDRY_HARDWARE_WASHER must be 01, 02, or 03.");
}

module.exports = { washerIds, hardwareWasher };
