
"use strict";

const crypto = require("crypto");

const WIILINE_PROVIDER_ID = "b2b-wiiline";

const ALLOWED_EVENT_TYPES = new Set([
  "connection.created",
  "connection.updated",
  "connection.activated",
  "connection.suspended",
  "connection.terminated",
  "subscription.updated",
  "usage.updated"
]);

function createWiilineEventProcessor(pool) {
  if (!pool || typeof pool.query !== "function") {
    throw new Error("A valid PostgreSQL pool is required.");
  }

  return async function processWiilineEvent(eventId) {
    const id = String(eventId || "").trim();

    if (!/^[a-zA-Z0-9_-]{1,150}$/.test(id)) {
      throw new Error("Invalid Wiiline event ID.");
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const eventResult = await client.query(`
        SELECT
          id,
          provider_id,
          event_id,
          event_type,
          payload,
          received_at
        FROM provider_webhook_events
        WHERE provider_id = $1
          AND event_id = $2
        FOR UPDATE
      `, [
        WIILINE_PROVIDER_ID,
        id
      ]);

      if (!eventResult.rows.length) {
        await client.query("ROLLBACK");

        return {
          success: false,
          processed: false,
          reason: "event_not_found"
        };
      }

      const event = eventResult.rows[0];

      if (!ALLOWED_EVENT_TYPES.has(event.event_type)) {
        await client.query("ROLLBACK");

        return {
          success: false,
          processed: false,
          reason: "unsupported_event_type"
        };
      }

      const payload = event.payload;

      if (
        !payload ||
        typeof payload !== "object" ||
        Array.isArray(payload)
      ) {
        await client.query("ROLLBACK");

        return {
          success: false,
          processed: false,
          reason: "invalid_event_payload"
        };
      }

      const connectionId = String(
        payload.connection_id || ""
      ).trim();

      if (!connectionId || connectionId.length > 150) {
        await client.query("ROLLBACK");

        return {
          success: false,
          processed: false,
          reason: "missing_connection_id"
        };
      }

      const serviceResult = await client.query(`
        SELECT
          provider_service_id,
          provider_id,
          connection_id,
          status
        FROM provider_services
        WHERE provider_id = $1
          AND connection_id = $2
        FOR UPDATE
      `, [
        WIILINE_PROVIDER_ID,
        connectionId
      ]);

      if (serviceResult.rows.length !== 1) {
        await client.query("ROLLBACK");

        return {
          success: false,
          processed: false,
          reason: serviceResult.rows.length
            ? "ambiguous_provider_service"
            : "provider_service_not_found"
        };
      }

      const service = serviceResult.rows[0];

      const result = {
        success: true,
        processed: true,
        internetAccessGranted: false,
        providerServiceId: service.provider_service_id,
        connectionId,
        eventType: event.event_type,
        providerConfirmed: false,
        message: "Event matched. Manual/provider verification is still required."
      };

      await client.query("COMMIT");

      return result;

    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;

    } finally {
      client.release();
    }
  };
}

module.exports = {
  createWiilineEventProcessor,
  WIILINE_PROVIDER_ID,
  ALLOWED_EVENT_TYPES
};
    
