
const assert = require("node:assert/strict");
const factory = require("./provider-factory");

console.log("Testing Provider Factory...");

// 1. All registered providers
const providers = factory.getAllProviders();
assert.equal(providers.length, 5);

// 2. Check provider creation
for (const provider of providers) {
  const adapter = factory.createProviderAdapter(provider.id);
  assert.ok(adapter);
}

// 3. Check known providers
assert.ok(factory.createProviderAdapter("safaricom"));
assert.ok(factory.createProviderAdapter("airtel"));
assert.ok(factory.createProviderAdapter("b2b-wiiline"));
assert.ok(factory.createProviderAdapter("ast-spacemobile"));
assert.ok(factory.createProviderAdapter("starlink-direct-to-cell"));

console.log("All provider factory checks passed.");
