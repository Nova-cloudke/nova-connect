
"use strict";

const assert = require("node:assert/strict");
const registry = require("./provider-registry");

console.log("Testing Nova Provider Registry...");

assert.equal(registry.getProviderCount(), 5);
assert.equal(registry.getAllProviders().length, 5);

const expectedIds = [
  "safaricom",
  "airtel",
  "1global",
  "ast-spacemobile",
  "starlink-direct-to-cell"
];

for (const id of expectedIds) {
  assert.ok(registry.getProvider(id), `Missing provider: ${id}`);
}

// 1GLOBAL connectivity classification
const oneGlobal = registry.getProvider("1global");

assert.ok(oneGlobal);
assert.equal(oneGlobal.name, "1GLOBAL");
assert.equal(oneGlobal.role, "primary_connectivity_candidate");
assert.equal(oneGlobal.providerType, "connectivity_provider");
assert.equal(oneGlobal.technology, "Internet Connectivity");
assert.equal(oneGlobal.integration.directInternetActivation, "unverified");
assert.equal(oneGlobal.partnership, "not_established");

// Provider type counts
assert.equal(registry.getProvidersByType("mobile_operator").length, 2);
assert.equal(registry.getProvidersByType("satellite_d2d").length, 2);
assert.equal(registry.getProvidersByType("connectivity_provider").length, 1);

// No eSIM provider classification remains
assert.equal(registry.getProvidersByType("mvna_esim").length, 0);

// Unknown provider
assert.equal(registry.getProvider("unknown"), null);

console.log("All provider registry tests passed.");
