
const assert = require("node:assert/strict");
const registry = require("./provider-registry");

console.log("Testing Nova Provider Registry...");

assert.equal(registry.getProviderCount(), 5);
assert.equal(registry.getAllProviders().length, 5);

const expectedIds = [
  "safaricom",
  "airtel",
  "b2b-wiiline",
  "ast-spacemobile",
  "starlink-direct-to-cell"
];

for (const id of expectedIds) {
  assert.ok(registry.getProvider(id), `Missing provider: ${id}`);
}

const wiiline = registry.getProvider("b2b-wiiline");

assert.ok(wiiline);
assert.equal(wiiline.name, "B2B Wiiline");
assert.equal(wiiline.providerType, "mvna_esim");
assert.equal(wiiline.technology, "eSIM");

assert.equal(registry.getProvidersByType("mobile_operator").length, 2);
assert.equal(registry.getProvidersByType("satellite_d2d").length, 2);
assert.equal(registry.getProvidersByType("mvna_esim").length, 1);

assert.equal(registry.getProvider("unknown"), null);

console.log("All provider registry tests passed.");
  
