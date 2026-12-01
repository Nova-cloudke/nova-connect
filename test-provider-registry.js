
const assert = require("assert");
const registry = require("./provider-registry");

console.log("Testing Nova Provider Registry...");

assert.strictEqual(registry.getProviderCount(), 4);

assert.ok(registry.getProvider("safaricom"));
assert.ok(registry.getProvider("airtel"));
assert.ok(registry.getProvider("ast-spacemobile"));
assert.ok(registry.getProvider("starlink-direct-to-cell"));

const wiiline = registry.getProvider("wiiline");

assert.ok(wiiline);
assert.strictEqual(wiiline.name, "B2B Wiiline");
assert.strictEqual(wiiline.providerType, "mvna_esim");
assert.strictEqual(wiiline.technology, "eSIM");
assert.strictEqual(wiiline.mode, "sandbox");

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

assert.strictEqual(registry.getProvider("unknown"), null);

console.log("All provider registry tests passed.");
                   
