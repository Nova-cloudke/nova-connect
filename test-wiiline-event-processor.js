
"use strict";

const assert = require("assert");

const {
  createWiilineEventProcessor
} = require("./wiiline-event-processor");

function createMockPool(options = {}) {
  const calls = [];

  const event = options.event === undefined
    ? {
        id: 1,
        provider_id: "b2b-wiiline",
        event_id: "event-123",
        event_type: "connection.activated",
        payload: {
          connection_id: "connection-123"
        }
      }
    : options.event;

  const service = options.service === undefined
    ? {
        provider_service_id: "service-123",
        provider_id: "b2b-wiiline",
        connection_id: "connection-123",
        status: "simulated_pending"
      }
    : options.service;

  const client = {
    async query(sql, params = []) {
      calls.push({ sql, params });

      if (sql.includes("BEGIN") || sql.includes("COMMIT") ||
          sql.includes("ROLLBACK")) {
        return { rows: [], rowCount: 0 };
      }

      if (sql.includes("FROM provider_webhook_events")) {
        return {
          rows: event ? [event] : [],
          rowCount: event ? 1 : 0
        };
      }

      if (sql.includes("FROM provider_services")) {
        return {
          rows: service ? [service] : [],
          rowCount: service ? 1 : 0
        };
      }

      throw new Error("Unexpected database query.");
    },

    release() {
      calls.push({ released: true });
    }
  };

  return {
    calls,

    async connect() {
      return client;
    },

    async query() {
      throw new Error("Processor must use a transaction.");
    }
  };
}

async function runTests() {
  console.log("Testing Wiiline event processor...");

  // TEST 1: Valid event

  {
    const pool = createMockPool();
    const processEvent = createWiilineEventProcessor(pool);

    const result = await processEvent("event-123");

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.processed, true);
    assert.strictEqual(result.providerServiceId, "service-123");
    assert.strictEqual(result.connectionId, "connection-123");
    assert.strictEqual(result.internetAccessGranted, false);
    assert.strictEqual(result.providerConfirmed, false);

    console.log("PASS: Valid event matching.");
  }

  // TEST 2: Invalid event ID

  {
    const pool = createMockPool();
    const processEvent = createWiilineEventProcessor(pool);

    await assert.rejects(
      () => processEvent("../invalid"),
      /Invalid Wiiline event ID/
    );

    console.log("PASS: Invalid event ID rejected.");
  }

  // TEST 3: Event not found

  {
    const pool = createMockPool({ event: null });
    const processEvent = createWiilineEventProcessor(pool);

    const result = await processEvent("missing-event");

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.reason, "event_not_found");

    console.log("PASS: Missing event rejected.");
  }

  // TEST 4: Unsupported event

  {
    const pool = createMockPool({
      event: {
        id: 2,
        provider_id: "b2b-wiiline",
        event_id: "event-456",
        event_type: "unknown.event",
        payload: {
          connection_id: "connection-123"
        }
      }
    });

    const processEvent = createWiilineEventProcessor(pool);

    const result = await processEvent("event-456");

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.reason, "unsupported_event_type");

    console.log("PASS: Unsupported event rejected.");
  }

  // TEST 5: Missing connection ID

  {
    const pool = createMockPool({
      event: {
        id: 3,
        provider_id: "b2b-wiiline",
        event_id: "event-789",
        event_type: "connection.activated",
        payload: {}
      }
    });

    const processEvent = createWiilineEventProcessor(pool);

    const result = await processEvent("event-789");

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.reason, "missing_connection_id");

    console.log("PASS: Missing connection ID rejected.");
  }

  // TEST 6: Provider service not found

  {
    const pool = createMockPool({ service: null });
    const processEvent = createWiilineEventProcessor(pool);

    const result = await processEvent("event-123");

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.reason, "provider_service_not_found");

    console.log("PASS: Unknown provider service rejected.");
  }

  // TEST 7: Ambiguous provider service

  {
    const pool = createMockPool();

    pool.connect = async () => ({
      async query(sql) {
        if (sql.includes("BEGIN") ||
            sql.includes("COMMIT") ||
            sql.includes("ROLLBACK")) {
          return { rows: [], rowCount: 0 };
        }

        if (sql.includes("provider_webhook_events")) {
          return {
            rows: [{
              id: 1,
              provider_id: "b2b-wiiline",
              event_id: "event-123",
              event_type: "connection.activated",
              payload: {
                connection_id: "connection-123"
              }
            }]
          };
        }

        if (sql.includes("provider_services")) {
          return {
            rows: [
              { provider_service_id: "service-1" },
              { provider_service_id: "service-2" }
            ]
          };
        }

        throw new Error("Unexpected query.");
      },

      release() {}
    });

    const processEvent = createWiilineEventProcessor(pool);

    const result = await processEvent("event-123");

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.reason, "ambiguous_provider_service");

    console.log("PASS: Ambiguous provider service rejected.");
  }

  // TEST 8: No automatic activation

  {
    const pool = createMockPool();
    const processEvent = createWiilineEventProcessor(pool);

    const result = await processEvent("event-123");

    assert.strictEqual(result.internetAccessGranted, false);
    assert.strictEqual(result.providerConfirmed, false);

    const updates = pool.calls.filter(call =>
      typeof call.sql === "string" &&
      call.sql.trim().startsWith("UPDATE provider_services")
    );

    assert.strictEqual(updates.length, 0);

    console.log("PASS: No automatic internet activation.");
  }

  console.log("--------------------------------");
  console.log("All Wiiline event processor tests passed.");
}

runTests().catch(error => {
  console.error("TEST FAILED:", error);
  process.exitCode = 1;
});
    
