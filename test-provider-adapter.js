
"use strict";

const assert = require("node:assert/strict");
const provider = require("./provider-adapter");

console.log("Testing Nova Network Provider Adapter...");

assert.equal(provider.MODE, "simulation");

// 1. Safaricom lookup
const safaricom = provider.getProvider("safaricom");
assert.equal(safaricom.name, "Safaricom");

// 2. Airtel lookup
const airtel = provider.getProvider("airtel");
assert.equal(airtel.name, "Airtel");

// 3. 1GLOBAL lookup
const oneGlobal = provider.getProvider("1global");
assert.equal(oneGlobal.name, "1GLOBAL");

// 4. Unknown provider
assert.throws(
  () => provider.getProvider("unknown-provider"),
  /Unknown provider/
);

// 5. Customer eligibility
const customer = {
  phone: "+254700000000"
};

assert.equal(
  provider.checkEligibility(customer).eligible,
  true
);

// 6. Invalid customer
assert.throws(
  () => provider.activate({}, "1-hour", "safaricom"),
  /Customer phone number is required/
);

// 7. Safaricom coverage
const coverage = provider.checkCoverage("Kenya", "safaricom");

assert.equal(coverage.availability, "unknown");
assert.equal(coverage.verified, false);

// 8. Safaricom simulated activation
const service = provider.activate(
  customer,
  "1-hour",
  "safaricom"
);

assert.equal(service.providerId, "safaricom");
assert.equal(service.status, "simulated_pending");
assert.equal(service.providerConnection, "not_connected");
assert.equal(service.activationAllowed, false);

// 9. Service status
const status = provider.getStatus(service.serviceId);
assert.equal(status.status, "simulated_pending");

// 10. Deactivation
const result = provider.deactivate(service.serviceId);

assert.equal(result.success, true);
assert.equal(
  result.service.status,
  "simulated_deactivated"
);

// 11. Missing package
assert.throws(
  () => provider.activate(customer, "", "safaricom"),
  /Package code is required/
);

console.log("All network provider adapter tests passed.");
