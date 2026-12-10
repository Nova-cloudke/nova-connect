
"use strict";

/**
 * NOVA CONNECT
 * Provider Webhook Handler
 *
 * Responsibilities:
 * 1. Accept provider webhook requests.
 * 2. Require server-side signature verification.
 * 3. Require provider-account verification.
 * 4. Check provider and connection ownership.
 * 5. Reject duplicate events.
 * 6. Pass only verified confirmations to the state manager.
 *
 * IMPORTANT:
 * Provider-specific cryptographic verification must be implemented
 * using that provider's official documentation and credentials.
 *
 * Never trust verification flags supplied by an HTTP request.
 */

const connectionManager = require("./connection-state-manager");
const registry = require("./provider-registry");

const processedEvents = new Map();

const MAX_PROCESSED_EVENTS = 10000;

function createError(code, message) {
  return {
    success: false,
    code,
    message
  };
}

function isValidString(value) {
  return (
    typeof value === "string" &&
    value.trim().length > 0
  );
}

function createProviderWebhookHandler(options = {}) {
  const verifiers = options.verifiers || {};

  function getVerifier(providerId) {
    const verifier = verifiers[providerId];

    if (
      !verifier ||
      typeof verifier.verifyWebhook !== "function"
    ) {
      return null;
    }

    return verifier;
  }

  async function processWebhook(providerId, request) {
    // 1. Validate provider registration.
    const provider = registry.getProvider(providerId);

    if (!provider) {
      return createError(
        "unknown_provider",
        "Provider is not registered"
      );
    }

    // 2. Require a configured server-side verifier.
    const verifier = getVerifier(providerId);

    if (!verifier) {
      return createError(
        "verifier_not_configured",
        "Provider webhook verification is not configured"
      );
    }

    // 3. Require the original, unmodified request body.
    if (
      !request ||
      !request.rawBody ||
      !request.headers ||
      typeof request.headers !== "object"
    ) {
      return createError(
        "invalid_request",
        "Raw request body and headers are required"
      );
    }

    // 4. Verify the webhook using trusted server-side code.
    // The verifier must use the provider's official signature
    // method and verify the expected provider account.
    let verification;

    try {
      verification = await verifier.verifyWebhook({
        rawBody: request.rawBody,
        headers: request.headers
      });
    } catch (error) {
      return createError(
        "verification_error",
        "Provider webhook verification failed"
      );
    }

    if (
      !verification ||
      verification.signatureVerified !== true
    ) {
      return createError(
        "invalid_signature",
        "Provider signature verification failed"
      );
    }

    if (
      verification.providerAccountVerified !== true
    ) {
      return createError(
        "unverified_provider_account",
        "Provider account identity could not be verified"
      );
    }

    // 5. Only use the normalized event returned by the
    // trusted provider verifier. Never use client-supplied
    // verification flags.
    const event = verification.event;

    if (
      !event ||
      typeof event !== "object" ||
      Array.isArray(event)
    ) {
      return createError(
        "invalid_provider_event",
        "Verified provider event is missing"
      );
    }

    const {
      providerId: eventProviderId,
      connectionId,
      eventId,
      status,
      confirmedAt
    } = event;

    // 6. Validate normalized event fields.
    if (
      !isValidString(eventProviderId) ||
      !isValidString(connectionId) ||
      !isValidString(eventId) ||
      !isValidString(status) ||
      !isValidString(confirmedAt)
    ) {
      return createError(
        "missing_event_fields",
        "Required normalized event fields are missing"
      );
    }

    if (eventProviderId !== providerId) {
      return createError(
        "provider_mismatch",
        "Event provider does not match webhook provider"
      );
    }

    // 7. Check that this connection exists and belongs
    // to the provider that sent the event.
    const connection =
      connectionManager.getConnection(connectionId);

    if (!connection) {
      return createError(
        "connection_not_found",
        "Connection does not exist"
      );
    }

    if (connection.providerId !== providerId) {
      return createError(
        "connection_provider_mismatch",
        "Connection belongs to another provider"
      );
    }

    // 8. Validate event timestamp.
    const timestamp = Date.parse(confirmedAt);

    if (!Number.isFinite(timestamp)) {
      return createError(
        "invalid_timestamp",
        "Provider event timestamp is invalid"
      );
    }

    if (timestamp > Date.now() + 5 * 60 * 1000) {
      return createError(
        "future_timestamp",
        "Provider event timestamp is in the future"
      );
    }

    // 9. Reject duplicate provider events.
    const eventKey = `${providerId}:${eventId}`;

    if (processedEvents.has(eventKey)) {
      return {
        success: true,
        duplicate: true,
        message: "Provider event was already processed",
        result: processedEvents.get(eventKey)
      };
    }

    // 10. Only connected events can confirm a connection.
    if (status !== "connected") {
      return createError(
        "provider_not_connected",
        "Provider has not confirmed an active connection"
      );
    }

    // 11. Build a normalized confirmation.
    const confirmation = {
      providerId,
      connectionId,
      status: "connected",
      confirmationSource: "live_provider",
      confirmedAt: new Date(timestamp).toISOString(),
      eventId,
      simulation: false
    };

    // 12. Pass verification evidence created by the
    // trusted server-side verifier.
    const result = connectionManager.confirmConnection(
      connectionId,
      confirmation,
      {
        signatureVerified: true,
        providerAccountVerified: true
      }
    );

    if (!result || result.success !== true) {
      return {
        success: false,
        code: "connection_confirmation_rejected",
        message:
          result && result.reason
            ? result.reason
            : "Connection confirmation was rejected"
      };
    }

    // 13. Record successful processing.
    processedEvents.set(eventKey, {
      success: true,
      connectionId,
      providerId,
      eventId,
      processedAt: new Date().toISOString()
    });

    // Prevent unlimited in-memory growth.
    if (processedEvents.size > MAX_PROCESSED_EVENTS) {
      const oldestKey =
        processedEvents.keys().next().value;

      processedEvents.delete(oldestKey);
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
  
