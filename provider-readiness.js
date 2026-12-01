const assert = require("node:assert/strict");
const readiness = require("./provider-readiness");

console.log("Testing Provider Connection Readiness...");

const providers = readiness.assessAllProviders();

assert.equal(providers.length, 5);

assert.ok(readiness.assessProvider("safaricom"));
assert.ok(readiness.assessProvider("airtel"));
assert.ok(readiness.assessProvider("wiiline"));
assert.ok(readiness.assessProvider("ast-spacemobile"));
assert.ok(readiness.assessProvider("starlink-direct-to-cell"));

for (const provider of providers) {
  assert.equal(provider.connectionReady, false);
  assert.equal(provider.decision, "not_ready");
}

assert.equal(readiness.assessProvider("unknown-provider"), null);

console.log("All provider readiness tests passed.");
