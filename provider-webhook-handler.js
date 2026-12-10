
"use strict";

const assert = require("assert");

const {
  createProviderWebhookHandler
} = require("./provider-webhook-handler");

const connectionManager = require("./connection-state-manager");

let checks = 0;

function check(condition, message) {
  assert.strictEqual(condition, true, message);
  checks++;
  console.log("PASS:", message);
}

function makeRequest() {
  return {
    rawBody: Buffer.from('{"event":"provider.test"}'),
    headers: {
      "content-type": "application/json"
    }
  };
}

function makeVerifier(result) {
  return {
    async verifyWebhook() {
      return result;
    }
  };
}

// Test-only event store.
// Production must use persistent database storage.
function makeTestEventStore() {
  const events = new Map();

  return {
    async claimEvent(providerId, eventId, connectionId) {
      const key = `${providerId}:${eventId}`;

      if (events.has(key)) {
        return false;
      }

      events.set(key, {
        connectionId,
        status: "claimed"
      });

      return true;
    },

    async markProcessed(providerId, eventId, result) {
      const key = `${providerId}:${eventId}`;
      const event = events.get(key);

      if (!event) {
        throw new Error("Event was not claimed");
      }

      event.status = "processed";
      event.result = result;
    },

    async releaseEvent(providerId, eventId) {
      events.delete(`${providerId}:${eventId}`);
    }
  };
}

function makeVerifiedEvent(connectionId, eventId) {
  return {
    signatureVerified: true,
    providerAccountVerified: true,
    event: {
      providerId: "1global",
      connectionId,
      eventId,
      status: "connected",
      confirmedAt: new Date().toISOString()
    }
  };
}

async function runTests() {
  console.log("-----------------------------------");
  console.log("Testing Provider Webhook Handler");
  console.log("-----------------------------------");

  // 1. Unknown provider must be rejected.
  {
    const handler = createProviderWebhookHandler({
      verifiers: {}
    });

    const result = await handler.processWebhook(
      "unknown-provider",
      makeRequest()
    );

    check(
      result.code === "unknown_provider",
      "Unknown providers are rejected"
    );
  }

  // 2. Missing verifier must be rejected.
  {
    const handler = createProviderWebhookHandler({
      verifiers: {}
    });

    const result = await handler.processWebhook(
      "1global",
      makeRequest()
    );

    check(
      result.code === "verifier_not_configured",
      "Missing provider verifiers are rejected"
    );
  }

  // 3. Missing raw request data must be rejected.
  {
    const handler = createProviderWebhookHandler({
      verifiers: {
        "1global": makeVerifier({
          signatureVerified: true,
          providerAccountVerified: true,
          event: {}
        })
      }
    });

    const result = await handler.processWebhook(
      "1global",
      {}
    );

    check(
      result.code === "invalid_request",
      "Requests without raw body and headers are rejected"
    );
  }

  // 4. Invalid signature must be rejected.
  {
    const handler = createProviderWebhookHandler({
      verifiers: {
        "1global": makeVerifier({
          signatureVerified: false,
          providerAccountVerified: true,
          event: {}
        })
      }
    });

    const result = await handler.processWebhook(
      "1global",
      makeRequest()
    );

    check(
      result.code === "invalid_signature",
      "Invalid provider signatures are rejected"
    );
  }

  // 5. Unverified provider account must be rejected.
  {
    const handler = createProviderWebhookHandler({
      verifiers: {
        "1global": makeVerifier({
          signatureVerified: true,
          providerAccountVerified: false,
          event: {}
        })
      }
    });

    const result = await handler.processWebhook(
      "1global",
      makeRequest()
    );

    check(
      result.code === "unverified_provider_account",
      "Unverified provider accounts are rejected"
    );
  }

  // 6. Missing normalized event must be rejected.
  {
    const handler = createProviderWebhookHandler({
      verifiers: {
        "1global": makeVerifier({
          signatureVerified: true,
          providerAccountVerified: true
        })
      }
    });

    const result = await handler.processWebhook(
      "1global",
      makeRequest()
    );

    check(
      result.code === "invalid_provider_event",
      "Missing normalized provider events are rejected"
    );
  }

  // 7. Provider identity mismatch must be rejected.
  {
    const handler = createProviderWebhookHandler({
      verifiers: {
        "1global": makeVerifier({
          signatureVerified: true,
          providerAccountVerified: true,
          event: {
            providerId: "airtel",
            connectionId: "mismatch-connection",
            eventId: "mismatch-event",
            status: "connected",
            confirmedAt: new Date().toISOString()
          }
        })
      }
    });

    const result = await handler.processWebhook(
      "1global",
      makeRequest()
    );

    check(
      result.code === "provider_mismatch",
      "Events from a different provider are rejected"
    );
  }

  // 8. Non-existent connection must be rejected.
  {
    const handler = createProviderWebhookHandler({
      verifiers: {
        "1global": makeVerifier(
          makeVerifiedEvent(
            "missing-connection",
            "missing-event"
          )
        )
      }
    });

    const result = await handler.processWebhook(
      "1global",
      makeRequest()
    );

    check(
      result.code === "connection_not_found",
      "Unknown connections are rejected"
    );
  }

  // 9. Connection belonging to another provider must be rejected.
  {
    const connectionId = "webhook-wrong-owner-test";

    connectionManager.createConnection(
      connectionId,
      "airtel"
    );

    const handler = createProviderWebhookHandler({
      verifiers: {
        "1global": makeVerifier(
          makeVerifiedEvent(
            connectionId,
            "wrong-owner-event"
          )
        )
      }
    });

    const result = await handler.processWebhook(
      "1global",
      makeRequest()
    );

    check(
      result.code === "connection_provider_mismatch",
      "Connections owned by another provider are rejected"
    );
  }

  // 10. Non-connected provider status must be rejected.
  {
    const connectionId = "webhook-pending-test";

    connectionManager.createConnection(
      connectionId,
      "1global"
    );

    const event = makeVerifiedEvent(
      connectionId,
      "pending-event"
    );

    event.event.status = "pending";

    const handler = createProviderWebhookHandler({
      verifiers: {
        "1global": makeVerifier(event)
      }
    });

    const result = await handler.processWebhook(
      "1global",
      makeRequest()
    );

    check(
      result.code === "provider_not_connected",
      "Non-connected provider events cannot confirm connections"
    );
  }

  // 11. Invalid timestamps must be rejected.
  {
    const connectionId = "webhook-invalid-time-test";

    connectionManager.createConnection(
      connectionId,
      "1global"
    );

    const event = makeVerifiedEvent(
      connectionId,
      "invalid-time-event"
    );

    event.event.confirmedAt = "not-a-date";

    const handler = createProviderWebhookHandler({
      verifiers: {
        "1global": makeVerifier(event)
      }
    });

    const result = await handler.processWebhook(
      "1global",
      makeRequest()
    );

    check(
      result.code === "invalid_timestamp",
      "Invalid provider timestamps are rejected"
    );
  }

  // 12. A valid verified event must confirm the connection.
  {
    const connectionId = "webhook-valid-confirmation-test";

    connectionManager.createConnection(
      connectionId,
      "1global"
    );

    const event = makeVerifiedEvent(
      connectionId,
      "valid-confirmation-event"
    );

    const handler = createProviderWebhookHandler({
      verifiers: {
        "1global": makeVerifier(event)
      },
      eventStore: makeTestEventStore()
    });

    const result = await handler.processWebhook(
      "1global",
      makeRequest()
    );

    const connection =
      connectionManager.getConnection(connectionId);

    check(
      result.success === true &&
      connection.state === connectionManager.STATES.CONFIRMED,
      "Verified provider events confirm the matching connection"
    );
  }

  // 13. Repeated event must be handled as a duplicate.
  {
    const connectionId = "webhook-duplicate-test";

    connectionManager.createConnection(
      connectionId,
      "1global"
    );

    const event = makeVerifiedEvent(
      connectionId,
      "duplicate-event"
    );

    const eventStore = makeTestEventStore();

    const handler = createProviderWebhookHandler({
      verifiers: {
        "1global": makeVerifier(event)
      },
      eventStore
    });

    const first = await handler.processWebhook(
      "1global",
      makeRequest()
    );

    const second = await handler.processWebhook(
      "1global",
      makeRequest()
    );

    check(
      first.success === true &&
      second.success === true &&
      second.duplicate === true,
      "Repeated provider events are handled as duplicates"
    );
  }

  // 14. Client-supplied verification flags cannot bypass
  // the server-side verifier.
  {
    const connectionId = "webhook-client-flags-test";

    connectionManager.createConnection(
      connectionId,
      "1global"
    );

    const handler = createProviderWebhookHandler({
      verifiers: {
        "1global": makeVerifier({
          signatureVerified: false,
          providerAccountVerified: false,
          event: makeVerifiedEvent(
            connectionId,
            "client-flags-event"
          ).event
        })
      }
    });

    const request = makeRequest();

    request.body = {
      signatureVerified: true,
      providerAccountVerified: true,
      status: "connected"
    };

    const result = await handler.processWebhook(
      "1global",
      request
    );

    check(
      result.code === "invalid_signature" &&
      connectionManager.getConnection(connectionId).state ===
        connectionManager.STATES.AWAITING,
      "Client-supplied verification flags cannot authorize connections"
    );
  }

  console.log("-----------------------------------");
  console.log(`All ${checks} provider webhook checks passed.`);
  console.log("-----------------------------------");
}

runTests().catch(error => {
  console.error("PROVIDER WEBHOOK TEST FAILED");
  console.error(error);
  process.exitCode = 1;
});
        
