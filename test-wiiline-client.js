const assert = require("node:assert/strict");
const wiiline = require("./wiiline-client");

console.log("Testing Wiiline Integration Scaffold...");

const readiness = wiiline.getReadiness();

assert.equal(readiness.providerId, "b2b-wiiline");
assert.equal(readiness.configured, false);
assert.equal(readiness.liveAccessVerified, false);
assert.equal(readiness.mode, "integration_scaffold");

console.log("Wiiline scaffold test passed.");
