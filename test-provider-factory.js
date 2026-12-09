
"use strict";

const assert = require("node:assert/strict");
const factory = require("./provider-factory");

console.log("Testing Provider Factory...");

const providers = factory.getSupportedProviders();

assert.equal(providers.length, 5);

const expectedIds = [
  "safaricom",
  "airtel",
  "1global",
  "ast-spacemobile",
  "starlink-direct-to-cell"
];

for (const id of expectedIds) {
  const result = factory.createProvider(id);

  assert.ok(result);
  assert.equal(result.providerId, id);
  assert.ok(result.provider);
  assert.equal(result.mode, "simulation");
}

// Verify 1GLOBAL integration remains a scaffold
const oneGlobal = factory.createProvider("1global");

assert.ok(oneGlobal.integrationClient);
assert.equal(oneGlobal.integrationReadiness.provider, "1GLOBAL");
assert.equal(oneGlobal.integrationReadiness.mode, "integration_scaffold");
assert.equal(oneGlobal.integrationReadiness.authenticationVerified, false);
assert.equal(oneGlobal.integrationReadiness.connectionVerified, false);
assert.equal(oneGlobal.integrationReadiness.liveAccessVerified, false);

assert.throws(
  () => factory.createProvider("unknown-provider"),
  /Unsupported provider/
);

console.log("All provider factory tests passed.");

 
