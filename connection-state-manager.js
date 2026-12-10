
"use strict";

const confirmationGate = require("./provider-confirmation-gate");
const eventLog = require("./connection-event-log");

const connections = new Map();

const STATES = {
  AWAITING: "awaiting_provider_confirmation",
  CONFIRMED: "provider_confirmed",
  CONNECTING: "connecting",
  CONNECTED: "connected",
  DISCONNECTED: "disconnected",
  FAILED: "failed"
};

function createConnection(connectionId, providerId) {
  if (
    typeof connectionId !== "string" ||
    !connectionId.trim() ||
    typeof providerId !== "string" ||
    !providerId.trim()
  ) {
    throw new Error("Connection ID and provider ID are required");
  }

  if (connections.has(connectionId)) {
    throw new Error("Connection already exists");
  }

  const now = new Date().toISOString();

  const connection = {
    connectionId,
    providerId,
    state: STATES.AWAITING,
    createdAt: now,
    updatedAt: now
  };

  connections.set(connectionId, connection);

  eventLog.recordEvent(connectionId, "connection_created", {
    providerId
  });

  return { ...connection };
}

/**
 * IMPORTANT:
 * verification must come only from trusted webhook-processing code
 * after cryptographic signature and provider-account verification.
 *
 * Never pass verification flags supplied by an ordinary client request.
 */
function confirmConnection(
  connectionId,
  providerResponse,
  verification = {}
) {
  const connection = connections.get(connectionId);

  if (!connection) {
    throw new Error("Connection not found");
  }

  if (connection.state !== STATES.AWAITING) {
    return {
      success: false,
      connection: { ...connection },
      reason: "Connection is not awaiting provider confirmation"
    };
  }

  eventLog.recordEvent(
    connectionId,
    "provider_confirmation_received"
  );

  // The expected provider comes from our stored connection.
  // Incoming response data cannot choose its own trusted provider.
  const trustedVerification = {
    signatureVerified: verification.signatureVerified === true,
    providerAccountVerified:
      verification.providerAccountVerified === true,
    expectedProviderId: connection.providerId
  };

  const result = confirmationGate.verifyConfirmation(
    providerResponse,
    trustedVerification
  );

  if (
    !result.success ||
    result.connectionId !== connectionId ||
    result.providerId !== connection.providerId
  ) {
    connection.state = STATES.FAILED;
    connection.updatedAt = new Date().toISOString();

    const reason =
      result.reason || "Provider confirmation does not match";

    eventLog.recordEvent(connectionId, "connection_failed", {
      reason
    });

    return {
      success: false,
      connection: { ...connection },
      reason
    };
  }

  connection.state = STATES.CONFIRMED;
  connection.confirmedAt = result.confirmedAt;
  connection.updatedAt = new Date().toISOString();

  eventLog.recordEvent(connectionId, "provider_confirmed", {
    providerId: connection.providerId,
    eventId: result.eventId
  });

  return {
    success: true,
    connection: { ...connection }
  };
}

function startConnecting(connectionId) {
  const connection = connections.get(connectionId);

  if (!connection) {
    throw new Error("Connection not found");
  }

  if (connection.state !== STATES.CONFIRMED) {
    throw new Error(
      "Provider confirmation required before connecting"
    );
  }

  connection.state = STATES.CONNECTING;
  connection.updatedAt = new Date().toISOString();

  eventLog.recordEvent(connectionId, "connection_started");

  return { ...connection };
}

function markConnected(connectionId) {
  const connection = connections.get(connectionId);

  if (!connection) {
    throw new Error("Connection not found");
  }

  if (connection.state !== STATES.CONNECTING) {
    throw new Error("Connection must be connecting first");
  }

  connection.state = STATES.CONNECTED;
  connection.updatedAt = new Date().toISOString();

  eventLog.recordEvent(connectionId, "connection_established");

  return { ...connection };
}

function disconnect(connectionId) {
  const connection = connections.get(connectionId);

  if (!connection) {
    throw new Error("Connection not found");
  }

  connection.state = STATES.DISCONNECTED;
  connection.updatedAt = new Date().toISOString();

  eventLog.recordEvent(connectionId, "connection_disconnected");

  return { ...connection };
}

function getConnection(connectionId) {
  const connection = connections.get(connectionId);
  return connection ? { ...connection } : null;
}

function getAllConnections() {
  return Array.from(connections.values()).map(connection => ({
    ...connection
  }));
}

module.exports = {
  STATES,
  createConnection,
  confirmConnection,
  startConnecting,
  markConnected,
  disconnect,
  getConnection,
  getAllConnections
};
    
