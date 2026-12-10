
"use strict";

/**
 * NOVA CONNECT
 * Provider Confirmation Security Gate
 *
 * A confirmation is accepted only when trusted webhook-processing
 * code supplies verified signature and provider-account evidence.
 *
 * Fields in the provider response alone are never proof of authenticity.
 */

const REQUIRED_FIELDS = [
  "providerId",
  "connectionId",
  "status",
  "confirmationSource",
  "confirmedAt",
  "eventId"
];

function rejected(status, reason, extra = {}) {
  return {
    success: false,
    connected: false,
    status,
    reason,
    ...extra
  };
}

function verifyConfirmation(response, verification = {}) {
  if (!response || typeof response !== "object" || Array.isArray(response)) {
    return rejected(
      "awaiting_provider_confirmation",
      "No provider confirmation received"
    );
  }

  const missingFields = REQUIRED_FIELDS.filter(
    field =>
      typeof response[field] !== "string" ||
      !response[field].trim()
  );

  if (missingFields.length > 0) {
    return rejected(
      "awaiting_provider_confirmation",
      "Required confirmation fields are missing",
      { missingFields }
    );
  }

  if (response.simulation === true) {
    return rejected(
      "simulation_rejected",
      "Simulation cannot confirm a real connection"
    );
  }

  if (response.confirmationSource !== "live_provider") {
    return rejected(
      "unverified_confirmation",
      "Confirmation must originate from a live provider"
    );
  }

  if (verification.signatureVerified !== true) {
    return rejected(
      "signature_not_verified",
      "Provider webhook signature has not been verified"
    );
  }

  if (verification.providerAccountVerified !== true) {
    return rejected(
      "provider_account_not_verified",
      "Provider account identity has not been verified"
    );
  }

  if (
    typeof verification.expectedProviderId !== "string" ||
    verification.expectedProviderId !== response.providerId
  ) {
    return rejected(
      "provider_mismatch",
      "Confirmation does not match the expected provider"
    );
  }

  if (response.status !== "connected") {
    return rejected(
      "provider_not_connected",
      "Provider has not confirmed an active connection"
    );
  }

  const confirmedAt = Date.parse(response.confirmedAt);

  if (!Number.isFinite(confirmedAt)) {
    return rejected(
      "invalid_confirmation",
      "Invalid confirmation timestamp"
    );
  }

  if (confirmedAt > Date.now() + 5 * 60 * 1000) {
    return rejected(
      "invalid_confirmation",
      "Confirmation timestamp is in the future"
    );
  }

  return {
    success: true,
    connected: true,
    status: "provider_confirmed",
    providerId: response.providerId,
    connectionId: response.connectionId,
    eventId: response.eventId,
    confirmedAt: new Date(confirmedAt).toISOString()
  };
}

module.exports = {
  verifyConfirmation
};
    
