
const assert = require("node:assert/strict");
const bridge = require("./provider-connection-bridge");

console.log("Testing Provider Connection Bridge...");

assert.throws(
  () => bridge.requestProviderConnection({
    customer: { phone: "+254700000000" },
    packageCode: "1h"
  }),
  /Provider ID is required/
);

assert.throws(
  () => bridge.requestProviderConnection({
    providerId: "safaricom",
    customer: {},
    packageCode: "1h"
  }),
  /Customer phone number is required/
);

assert.throws(
  () => bridge.requestProviderConnection({
    providerId: "safaricom",
    customer: { phone: "+254700000000" },
    packageCode: " "
  }),
  /Package code is required/
);

let wiilineError;

try {
  bridge.requestProviderConnection({
    providerId: "b2b-wiiline",
    customer: { phone: "+254700000000" },
    packageCode: "1h"
  });
} catch (error) {
  wiilineError = error;
}

assert.ok(wiilineError);
assert.equal(wiilineError.code, "integration_not_ready");
assert.equal(wiilineError.readiness.mode, "integration_scaffold");
assert.equal(wiilineError.readiness.authenticationVerified, false);
assert.equal(wiilineError.readiness.connectionVerified, false);
assert.equal(wiilineError.readiness.liveAccessVerified, false);

const result = bridge.requestProviderConnection({
  providerId: "safaricom",
  customer: { phone: "+254700000000" },
  packageCode: "1h"
});

assert.equal(result.success, true);
assert.equal(result.mode, "simulation");
assert.equal(result.providerService.internetAccess, false);
assert.equal(result.providerService.providerConfirmed, false);
assert.equal(result.providerService.activationAllowed, false);

const serviceId = result.providerService.serviceId;

const linked = bridge.linkConnection(
  serviceId,
  "TEST-CONNECTION-1"
);

assert.equal(linked.connectionId, "TEST-CONNECTION-1");

const fetched = bridge.getProviderConnection(serviceId);
assert.equal(fetched.connectionId, "TEST-CONNECTION-1");
assert.ok(fetched.adapterService);

const disconnected =
  bridge.disconnectProviderConnection(serviceId);

assert.equal(disconnected.success, true);
assert.equal(disconnected.providerService.internetAccess, false);

console.log("All provider connection bridge checks passed.");
