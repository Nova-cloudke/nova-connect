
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

  let processingStatus = options.processingStatus || "pending";

  const pool = {
    calls,

    async query(sql, params = []) {
      calls.push({ sql, params });

      if (sql.includes("UPDATE provider_webhook_events")) {
        if (sql.includes("RETURNING")) {
          if (
            !event ||
            !["pending", "failed"].includes(processingStatus)
          ) {
            return { rows: [], rowCount: 0 };
          }

          processingStatus = "processing";

          return {
            rows: [{
              ...event,
              received_at: new Date()
            }],
            rowCount: 1
          };
        }

        processingStatus = params[0];

        return { rows: [], rowCount: 1 };
      }

      if (
        sql.includes("SELECT processing_status") &&
        sql.includes("provider_webhook_events")
      ) {
        return event
          ? {
              rows: [{ processing_status: processingStatus }],
              rowCount: 1
            }
          : { rows: [], rowCount: 0 };
      }

      if (sql.includes("FROM provider_services")) {
        return {
          rows: service === null
            ? []
            : Array.isArray(service)
              ? service
              : [service],
          rowCount: service === null
            ? 0
            : Array.isArray(service)
              ? service.length
              : 1
        };
      }

      throw new Error("Unexpected database query: " + sql);
    }
  };

  return pool;
}

async function runTests() {
  console.log("Testing Wiiline event processor...");

  // TEST 1: Valid event is matched and recorded.

  {
    const pool = createMockPool();
    const processEvent = createWiilineEventProcessor(pool);

    const result = await processEvent("event-123");

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.processed, true);
    assert.strictEqual(result.providerServiceId, "service-123");
    assert.strictEqual(result.connectionId, "connection-123");
    assert.strictEqual(result.processingStatus, "processed");
    assert.strictEqual(result.internetAccessGranted, false);
    assert.strictEqual(result.providerConfirmed, false);

    console.log("PASS: Valid event matching and recording.");
  }

  // TEST 2: Invalid event ID is rejected.

  {
    const pool = createMockPool();
    const processEvent = createWiilineEventProcessor(pool);

    await assert.rejects(
      () => processEvent("../invalid"),
      /Invalid Wiiline event ID/
    );

    console.log("PASS: Invalid event ID rejected.");
  }

  // TEST 3: Event not found.

  {
    const pool = createMockPool({ event: null });
    const processEvent = createWiilineEventProcessor(pool);

    const result = await processEvent("missing-event");

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.reason, "event_not_found");

    console.log("PASS: Missing event rejected.");
  }

  // TEST 4: Unsupported event is ignored.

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

    assert(
      pool.calls.some(call =>
        call.sql.includes("UPDATE provider_webhook_events") &&
        call.params[0] === "ignored"
      )
    );

    console.log("PASS: Unsupported event ignored.");
  }

  // TEST 5: Missing connection ID is ignored.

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

  // TEST 6: Unknown provider service is ignored.

  {
    const pool = createMockPool({ service: null });
    const processEvent = createWiilineEventProcessor(pool);
    const result = await processEvent("event-123");

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.reason, "provider_service_not_found");

    console.log("PASS: Unknown provider service rejected.");
  }

  // TEST 7: Ambiguous provider service is rejected.

  {
    const pool = createMockPool({
      service: [
        { provider_service_id: "service-1" },
        { provider_service_id: "service-2" }
      ]
    });

    const processEvent = createWiilineEventProcessor(pool);
    const result = await processEvent("event-123");

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.reason, "ambiguous_provider_service");

    console.log("PASS: Ambiguous provider service rejected.");
  }

  // TEST 8: Already-processing events cannot be claimed again.

  {
    const pool = createMockPool({
      processingStatus: "processing"
    });

    const processEvent = createWiilineEventProcessor(pool);
    const result = await processEvent("event-123");

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.duplicate, true);
    assert.strictEqual(result.reason, "event_not_claimable");
    assert.strictEqual(result.processingStatus, "processing");

    console.log("PASS: Processing event cannot be claimed twice.");
  }

  // TEST 9: Already-processed events cannot be claimed again.

  {
    const pool = createMockPool({
      processingStatus: "processed"
    });

    const processEvent = createWiilineEventProcessor(pool);
    const result = await processEvent("event-123");

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.duplicate, true);
    assert.strictEqual(result.processingStatus, "processed");

    console.log("PASS: Processed event cannot be processed again.");
  }

  // TEST 10: No automatic internet activation.

  {
    const pool = createMockPool();
    const processEvent = createWiilineEventProcessor(pool);

    const result = await processEvent("event-123");

    assert.strictEqual(result.internetAccessGranted, false);
    assert.strictEqual(result.providerConfirmed, false);

    const serviceUpdates = pool.calls.filter(call =>
      call.sql.trim().startsWith("UPDATE provider_services")
    );

    assert.strictEqual(serviceUpdates.length, 0);

    console.log("PASS: No automatic internet activation.");
  }

  console.log("--------------------------------");
  console.log("All Wiiline event processor tests passed.");
}

runTests().catch(error => {
  console.error("TEST FAILED:", error);
  process.exitCode = 1;
});
          
