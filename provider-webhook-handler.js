
"use strict";

/**
 * NOVA CONNECT
 * Provider Webhook Handler
 *
 * Persistent event storage is mandatory.
 *
 * Required eventStore methods:
 * - claimEvent(providerId, eventId, connectionId)
 * - markProcessed(providerId, eventId, result)
 * - releaseEvent(providerId, eventId)
 *
 * claimEvent MUST use an atomic database insert protected by
 * a UNIQUE(provider_id, event_id) constraint.
 *
 * Never use an in-memory fallback in production.
 */

const connectionManager = require("./connection-state-manager");
const registry = require("./provider-registry");

function error(code, message) {
  return {
    success: false,
    code,
    message
  };
}

function validString(value) {
  return (
    typeof value === "string" &&
    value.trim().length > 0
  );
}

function createProviderWebhookHandler(options = {}) {
  const verifiers = options.verifiers || {};
  const eventStore = options.eventStore;

  function validateStore() {
    return Boolean(
      eventStore &&
      typeof eventStore.claimEvent === "function" &&
      typeof eventStore.markProcessed === "function" &&
      typeof eventStore.releaseEvent === "function"
    );
  }

  async function processWebhook(providerId, request) {
    if (!validateStore()) {
      return error(
        "persistent_event_store_required",
        "Persistent event storage is not configured"
      );
    }

    const provider = registry.getProvider(providerId);

    if (!provider) {
      return error(
        "unknown_provider",
        "Provider is not registered"
      );
    }

    const verifier = verifiers[providerId];

    if (
      !verifier ||
      typeof verifier.verifyWebhook !== "function"
    ) {
      return error(
        "verifier_not_configured",
        "Provider webhook verifier is not configured"
      );
    }

    if (
      !request ||
      !Buffer.isBuffer(request.rawBody) ||
      !request.headers ||
      typeof request.headers !== "object"
    ) {
      return error(
        "invalid_request",
        "Original raw request body and headers are required"
      );
    }

    let verification;

    try {
      verification = await verifier.verifyWebhook({
        rawBody: request.rawBody,
        headers: request.headers
      });
    } catch {
      return error(
        "verification_error",
        "Provider webhook verification failed"
      );
    }

    if (
      !verification ||
      verification.signatureVerified !== true
    ) {
      return error(
        "invalid_signature",
        "Provider signature verification failed"
      );
    }

    if (
      verification.providerAccountVerified !== true
    ) {
      return error(
        "unverified_provider_account",
        "Provider account identity could not be verified"
      );
    }

    const event = verification.event;

    if (
      !event ||
      typeof event !== "object" ||
      Array.isArray(event)
    ) {
      return error(
        "invalid_provider_event",
        "Normalized provider event is missing"
      );
    }

    const {
      providerId: eventProviderId,
      connectionId,
      eventId,
      status,
      confirmedAt
    } = event;

    if (
      !validString(eventProviderId) ||
      !validString(connectionId) ||
      !validString(eventId) ||
      !validString(status) ||
      !validString(confirmedAt)
    ) {
      return error(
        "missing_event_fields",
        "Required provider event fields are missing"
      );
    }

    if (eventProviderId !== providerId) {
      return error(
        "provider_mismatch",
        "Event provider does not match webhook provider"
      );
    }

    const connection =
      connectionManager.getConnection(connectionId);

    if (!connection) {
      return error(
        "connection_not_found",
        "Connection does not exist"
      );
    }

    if (connection.providerId !== providerId) {
      return error(
        "connection_provider_mismatch",
        "Connection belongs to another provider"
      );
    }

    if (status !== "connected") {
      return error(
        "provider_not_connected",
        "Provider has not confirmed an active connection"
      );
    }

    const timestamp = Date.parse(confirmedAt);

    if (!Number.isFinite(timestamp)) {
      return error(
        "invalid_timestamp",
        "Provider event timestamp is invalid"
      );
    }

    if (timestamp > Date.now() + 5 * 60 * 1000) {
      return error(
        "future_timestamp",
        "Provider event timestamp is in the future"
      );
    }

    // Claim the event atomically in persistent storage.
    // The database must enforce UNIQUE(provider_id, event_id).
    let claimed;

    try {
      claimed = await eventStore.claimEvent(
        providerId,
        eventId,
        connectionId
      );
    } catch {
      return error(
        "event_store_error",
        "Could not reserve provider event"
      );
    }

    if (!claimed) {
      return {
        success: true,
        duplicate: true,
        message: "Provider event was already claimed or processed"
      };
    }

    const confirmation = {
      providerId,
      connectionId,
      status: "connected",
      confirmationSource: "live_provider",
      confirmedAt: new Date(timestamp).toISOString(),
      eventId,
      simulation: false
    };

    let result;

    try {
      result = connectionManager.confirmConnection(
        connectionId,
        confirmation,
        {
          signatureVerified: true,
          providerAccountVerified: true
        }
      );
    } catch {
      try {
        await eventStore.releaseEvent(providerId, eventId);
      } catch {
        // Keep the event reserved if release fails.
        // This avoids unsafe duplicate processing.
      }

      return error(
        "confirmation_error",
        "Connection confirmation could not be completed"
      );
    }

    if (!result || result.success !== true) {
      try {
        await eventStore.releaseEvent(providerId, eventId);
      } catch {
        // Fail closed. The event remains reserved.
      }

      return {
        success: false,
        code: "connection_confirmation_rejected",
        message:
          result && result.reason
            ? result.reason
            : "Connection confirmation was rejected"
      };
    }

    const processedResult = {
      providerId,
      connectionId,
      eventId,
      processedAt: new Date().toISOString()
    };

    try {
      await eventStore.markProcessed(
        providerId,
        eventId,
        processedResult
      );
    } catch {
      // Do not release this event. The connection may already
      // be confirmed, so allowing a retry could repeat processing.
      return error(
        "event_persistence_error",
        "Connection was confirmed but event completion could not be persisted"
      );
    }

    return {
      success: true,
      duplicate: false,
      providerId,
      connectionId,
      eventId,
      connection: result.connection
    };
  }

  return {
    processWebhook
  };
}

module.exports = {
  createProviderWebhookHandler
};
  
