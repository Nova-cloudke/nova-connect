
"use strict";

const assert = require("node:assert/strict");
const manager = require("./connection-state-manager");
const eventLog = require("./connection-event-log");

console.log("Testing Integrated Connection State Manager...");

eventLog.clearEvents();

// 1. Create connection
const created = manager.createConnection(
  "test-connection-001",
  "ast-spacemobile"
);

assert.equal(created.state, manager.STATES.AWAITING);

// 2. Check creation event
assert.equal(
  eventLog.getConnectionEvents("test-connection-001")[0].eventType,
  "connection_created"
);

// 3. Prevent connecting before provider confirmation
assert.throws(() => {
  manager.startConnecting("test-connection-001");
});

// 4. Reject simulated confirmation
const rejected = manager.confirmConnection(
  "test-connection-001",
  {
    providerId: "ast-spacemobile",
    connectionId: "test-connection-001",
    status: "connected",
    confirmationSource: "live_provider",
    confirmedAt: new Date().toISOString(),
    eventId: "event-001",
    simulation: true
  },
  {
    signatureVerified: true,
    providerAccountVerified: true
  }
);

assert.equal(rejected.success, false);
assert.equal(rejected.connection.state, manager.STATES.FAILED);

// 5. Create second connection
manager.createConnection(
  "test-connection-002",
  "ast-spacemobile"
);

// 6. Reject confirmation without trusted verification
const unverified = manager.confirmConnection(
  "test-connection-002",
  {
    providerId: "ast-spacemobile",
    connectionId: "test-connection-002",
    status: "connected",
    confirmationSource: "live_provider",
    confirmedAt: new Date().toISOString(),
    eventId: "event-002"
  }
);

assert.equal(unverified.success, false);
assert.equal(
  unverified.connection.state,
  manager.STATES.FAILED
);

// 7. Create third connection
manager.createConnection(
  "test-connection-003",
  "ast-spacemobile"
);

// 8. Accept confirmation with trusted verification evidence
const confirmation = manager.confirmConnection(
  "test-connection-003",
  {
    providerId: "ast-spacemobile",
    connectionId: "test-connection-003",
    status: "connected",
    confirmationSource: "live_provider",
    confirmedAt: new Date().toISOString(),
    eventId: "event-003"
  },
  {
    signatureVerified: true,
    providerAccountVerified: true
  }
);

assert.equal(confirmation.success, true);
assert.equal(
  confirmation.connection.state,
  manager.STATES.CONFIRMED
);

// 9. Start connection
assert.equal(
  manager.startConnecting("test-connection-003").state,
  manager.STATES.CONNECTING
);

// 10. Mark connected
assert.equal(
  manager.markConnected("test-connection-003").state,
  manager.STATES.CONNECTED
);

// 11. Disconnect
assert.equal(
  manager.disconnect("test-connection-003").state,
  manager.STATES.DISCONNECTED
);

// 12. Verify lifecycle events
const events = eventLog.getConnectionEvents(
  "test-connection-003"
);

assert.deepEqual(
  events.map(event => event.eventType),
  [
    "connection_created",
    "provider_confirmation_received",
    "provider_confirmed",
    "connection_started",
    "connection_established",
    "connection_disconnected"
  ]
);

// 13. Verify retrieval
assert.equal(
  manager.getConnection("test-connection-003").state,
  manager.STATES.DISCONNECTED
);

assert.equal(manager.getConnection("unknown"), null);

console.log("All 13 integrated connection checks passed.");
    
