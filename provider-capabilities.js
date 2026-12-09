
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
  assert.equal(
    typeof result.capabilities.kenyaCoverage,
    "string"
  );
}

const oneGlobal = capabilities.getCapabilities("1global");

assert.equal(oneGlobal.providerName, "1GLOBAL");
assert.equal(
  oneGlobal.capabilities.commercialPartnership,
  "not_established"
);
assert.equal(
  oneGlobal.capabilities.publicIntegrationAPI,
  "unverified"
);

assert.equal(
  capabilities.getCapabilityStatus("1global", "kenyaCoverage"),
  "unknown"
);

assert.equal(
  capabilities.getCapabilities("unknown-provider"),
  null
);

assert.equal(
  capabilities.getCapabilityStatus("unknown-provider", "kenyaCoverage"),
  null
);

console.log("All provider capability tests passed.");
  
