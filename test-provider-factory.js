
const assert = require("node:assert/strict");
const factory = require("./provider-factory");

console.log("Testing Provider Factory...");

const providers = factory.getSupportedProviders();

assert.equal(providers.length, 5);

const expectedIds = [
  "safaricom",
  "airtel",
  "b2b-wiiline",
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

assert.throws(
  () => factory.createProvider("unknown-provider"),
  /Unsupported provider/
);

console.log("All provider factory tests passed.");
