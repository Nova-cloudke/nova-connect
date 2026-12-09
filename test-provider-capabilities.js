
"use strict";

const assert = require("node:assert/strict");
const capabilities = require("./provider-capabilities");

console.log("Testing Provider Capabilities...");

const expectedIds = [
  "safaricom",
  "airtel",
  "1global",
  "ast-spacemobile",
  "starlink-direct-to-cell"
];

const all = capabilities.getAllCapabilities();

assert.equal(all.length, 5);

for (const id of expectedIds) {
  const result = capabilities.getCapabilities(id);

  assert.ok(result, `Missing capabilities for ${id}`);
  assert.equal(result.providerId, id);
  assert.ok(result.capabilities);
}

assert.equal(
  capabilities.getCapabilities("1global").providerName,
  "1GLOBAL"
);

assert.equal(
  capabilities.getCapabilityStatus("1global", "kenyaCoverage"),
  "unknown"
);

assert.equal(
  capabilities.getCapabilities("unknown-provider"),
  null
);

console.log("All provider capability tests passed.");
