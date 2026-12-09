
"use strict";

const assert = require("node:assert/strict");
const bridge = require("./provider-connection-bridge");

console.log("Testing Provider Connection Bridge...");

// Provider ID is required
assert.throws(
  () => bridge.requestProviderConnection({
    customer: { phone: "+254700000000" },
    packageCode: "1h"
  }),
  /Provider ID is required/
);

// Customer phone is required
assert.throws(
  () => bridge.requestProviderConnection({
    providerId: "safaricom",
    customer: {},
    packageCode: "1h"
  }),
  /Customer phone number is required/
);

// Package code is required
assert.throws(
  () => bridge.requestProviderConnection({
    providerId: "safaricom",
    customer: { phone: "+254700000000" },
    packageCode: " "
  }),
  /Package code is required/
);

// 1GLOBAL must remain blocked until its integration is verified
let oneGlobalError;

try {
  bridge.requestProviderConnection({
    providerId: "1global",
    customer: { phone: "+254700000000" },
    packageCode: "1h"
  });
} catch (error) {
  oneGlobalError = error;
}

assert.ok(oneGlobalError);
assert.equal(oneGlobalError.code, "integration_not_ready");
assert.equal(
  oneGlobalError.readiness.mode,
  "integration_scaffold"
);
assert.equal(
  oneGlobalError.readiness.authenticationVerified,
  false
);
assert.equal(
  oneGlobalError.readiness.connectionVerified,
  false
);
assert.equal(
  oneGlobalError.readiness.liveAccessVerified,
  false
);

// Safaricom remains simulation-only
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

// Link connection
const serviceId = result.providerService.serviceId;

const linked = bridge.linkConnection(
  serviceId,
  "TEST-CONNECTION-1"
);

assert.equal(linked.connectionId, "TEST-CONNECTION-1");

// Retrieve connection
const fetched = bridge.getProviderConnection(serviceId);

assert.equal(fetched.connectionId, "TEST-CONNECTION-1");
assert.ok(fetched.adapterService);

// Disconnect connection
const disconnected =
  bridge.disconnectProviderConnection(serviceId);

assert.equal(disconnected.success, true);
assert.equal(disconnected.providerService.internetAccess, false);

console.log("All provider connection bridge checks passed.");
