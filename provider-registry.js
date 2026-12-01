
const assert = require("assert");
const registry = require("./provider-registry");

console.log("Testing Nova Provider Registry...");

// Provider count
assert.strictEqual(registry.getProviderCount(), 5);

// Existing providers remain available
assert.ok(registry.getProvider("safaricom"));
assert.ok(registry.getProvider("airtel"));
assert.ok(registry.getProvider("ast-spacemobile"));
assert.ok(registry.getProvider("starlink-direct-to-cell"));

// Wiiline registration
const wiiline = registry.getProvider("wiiline");

assert.ok(wiiline);
assert.strictEqual(wiiline.name, "B2B Wiiline");
assert.strictEqual(wiiline.providerType, "mvna_esim");
assert.strictEqual(wiiline.technology, "eSIM");
assert.strictEqual(wiiline.mode, "sandbox");

// Wiiline capabilities remain accurately classified
assert.strictEqual(
  wiiline.capabilities.esimProvisioning,
  "documented"
);

assert.strictEqual(
  wiiline.capabilities.suspension,
  "unverified"
);

assert.strictEqual(
  wiiline.coverage.kenya,
  "unverified"
);

// Provider type checks
assert.strictEqual(
  registry.getProvidersByType("mobile_operator").length,
  2
);

assert.strictEqual(
  registry.getProvidersByType("satellite_d2d").length,
  2
);

assert.strictEqual(
  registry.getProvidersByType("mvna_esim").length,
  1
);

// Unknown provider
assert.strictEqual(registry.getProvider("unknown"), null);

console.log("All provider registry tests passed.");
