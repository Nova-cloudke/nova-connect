
"use strict";

const assert = require("node:assert/strict");
const gate = require("./provider-confirmation-gate");

console.log("Testing Provider Confirmation Security Gate...");

const response = {
  providerId: "ast-spacemobile",
  connectionId: "test-001",
  status: "connected",
  confirmationSource: "live_provider",
  confirmedAt: new Date().toISOString(),
  eventId: "event-001"
};

const verified = {
  signatureVerified: true,
  providerAccountVerified: true,
  expectedProviderId: "ast-spacemobile"
};

// 1. Reject missing response
assert.equal(
  gate.verifyConfirmation(null).status,
  "awaiting_provider_confirmation"
);

// 2. Reject incomplete response
assert.equal(
  gate.verifyConfirmation({
    providerId: "ast-spacemobile"
  }).success,
  false
);

// 3. Reject simulation
assert.equal(
  gate.verifyConfirmation(
    { ...response, simulation: true },
    verified
  ).status,
  "simulation_rejected"
);

// 4. Reject untrusted source
assert.equal(
  gate.verifyConfirmation(
    { ...response, confirmationSource: "manual" },
    verified
  ).status,
  "unverified_confirmation"
);

// 5. Reject unverified signature
assert.equal(
  gate.verifyConfirmation(response, {
    ...verified,
    signatureVerified: false
  }).status,
  "signature_not_verified"
);

// 6. Reject unverified provider account
assert.equal(
  gate.verifyConfirmation(response, {
    ...verified,
    providerAccountVerified: false
  }).status,
  "provider_account_not_verified"
);

// 7. Reject provider mismatch
assert.equal(
  gate.verifyConfirmation(response, {
    ...verified,
    expectedProviderId: "starlink-direct-to-cell"
  }).status,
  "provider_mismatch"
);

// 8. Reject provider not connected
assert.equal(
  gate.verifyConfirmation(
    { ...response, status: "pending" },
    verified
  ).status,
  "provider_not_connected"
);

// 9. Reject invalid timestamp
assert.equal(
  gate.verifyConfirmation(
    { ...response, confirmedAt: "not-a-date" },
    verified
  ).status,
  "invalid_confirmation"
);

// 10. Reject missing verification evidence
assert.equal(
  gate.verifyConfirmation(response).success,
  false
);

// 11. Accept verified confirmation
const result = gate.verifyConfirmation(response, verified);

assert.equal(result.success, true);
assert.equal(result.connected, true);
assert.equal(result.status, "provider_confirmed");
assert.equal(result.providerId, "ast-spacemobile");
assert.equal(result.connectionId, "test-001");
assert.equal(result.eventId, "event-001");

console.log("All 11 provider confirmation security checks passed.");
