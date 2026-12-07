
"use strict";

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

  async function updateEventStatus(eventId, status, error = null) {
    await pool.query(`
      UPDATE provider_webhook_events
      SET
        processing_status = $1,
        last_processing_error = $2,
        processed_at = CASE
          WHEN $1 = 'processed' THEN NOW()
          ELSE processed_at
        END,
        processing_updated_at = NOW()
      WHERE provider_id = $3
        AND event_id = $4
    `, [
      status,
      error,
      WIILINE_PROVIDER_ID,
      eventId
    ]);
  }

  return async function processWiilineEvent(eventId) {
    const id = String(eventId || "").trim();

    if (!/^[a-zA-Z0-9_-]{1,150}$/.test(id)) {
      throw new Error("Invalid Wiiline event ID.");
    }

    // Atomically claim only pending or failed events.
    const claim = await pool.query(`
      UPDATE provider_webhook_events
      SET
        processing_status = 'processing',
        processing_attempts = processing_attempts + 1,
        processing_started_at = NOW(),
        processing_updated_at = NOW(),
        last_processing_error = NULL
      WHERE provider_id = $1
        AND event_id = $2
        AND processing_status IN ('pending', 'failed')
      RETURNING
        id,
        provider_id,
        event_id,
        event_type,
        payload,
        received_at
    `, [
      WIILINE_PROVIDER_ID,
      id
    ]);

    if (!claim.rows.length) {
      const existing = await pool.query(`
        SELECT processing_status
        FROM provider_webhook_events
        WHERE provider_id = $1
          AND event_id = $2
        LIMIT 1
      `, [
        WIILINE_PROVIDER_ID,
        id
      ]);

      if (!existing.rows.length) {
        return {
          success: false,
          processed: false,
          reason: "event_not_found"
        };
      }

      return {
        success: false,
        processed: false,
        duplicate: true,
        reason: "event_not_claimable",
        processingStatus: existing.rows[0].processing_status
      };
    }

    const event = claim.rows[0];

    try {
      if (!ALLOWED_EVENT_TYPES.has(event.event_type)) {
        await updateEventStatus(id, "ignored", "unsupported_event_type");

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
        await updateEventStatus(id, "ignored", "invalid_event_payload");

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
        await updateEventStatus(id, "ignored", "missing_connection_id");

        return {
          success: false,
          processed: false,
          reason: "missing_connection_id"
        };
      }

      const serviceResult = await pool.query(`
        SELECT
          provider_service_id,
          provider_id,
          connection_id,
          status
        FROM provider_services
        WHERE provider_id = $1
          AND connection_id = $2
        LIMIT 2
      `, [
        WIILINE_PROVIDER_ID,
        connectionId
      ]);

      if (serviceResult.rows.length !== 1) {
        const reason = serviceResult.rows.length
          ? "ambiguous_provider_service"
          : "provider_service_not_found";

        await updateEventStatus(id, "ignored", reason);

        return {
          success: false,
          processed: false,
          reason
        };
      }

      const service = serviceResult.rows[0];

      await updateEventStatus(id, "processed");

      return {
        success: true,
        processed: true,
        duplicate: false,
        processingStatus: "processed",
        providerServiceId: service.provider_service_id,
        connectionId,
        eventType: event.event_type,
        providerConfirmed: false,
        internetAccessGranted: false,
        message:
          "Event matched and recorded. Provider verification and manual approval are still required."
      };

    } catch (error) {
      await updateEventStatus(
        id,
        "failed",
        String(error.message || "Event processing failed").slice(0, 1000)
      ).catch(() => {});

      throw error;
    }
  };
}

module.exports = {
  createWiilineEventProcessor,
  WIILINE_PROVIDER_ID,
  ALLOWED_EVENT_TYPES
};
                      
