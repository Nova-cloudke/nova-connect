
"use strict";

const compatibility = require("./device-compatibility");
const policy = require("./connection-policy");
const selector = require("./provider-selector");
const connectionManager = require("./device-connection-manager");
const providerBridge = require("./provider-connection-bridge");

const stateManager = require("./connection-state-manager");
const healthMonitor = require("./connection-health-monitor");
const recoveryManager = require("./connection-recovery-manager");
const eventLog = require("./connection-event-log");

const MODE = "simulation";
const ONEGLOBAL_PROVIDER_ID = "1global";

const providerServiceLinks = new Map();

function requestConnection(device, options = {}) {
  if (!device || !device.type) {
    throw new Error("Device information is required");
  }

  const requestedProviderId =
    options.providerId || "ast-spacemobile";

  const assessment = compatibility.assessDevice(
    device,
    requestedProviderId
  );

  const providerDecision = selector.selectProvider(assessment);

  if (!providerDecision || !providerDecision.providerId) {
    return {
      success: false,
      status: "provider_unavailable",
      providerId: requestedProviderId,
      mode: MODE,
      providerConfirmed: false,
      internetAccess: false,
      activationAllowed: false,
      reason: "No verified provider is currently available"
    };
  }

  const providerId = providerDecision.providerId;

  // 1GLOBAL must receive customer and package details.
  // This does not mean live provisioning is authorized.
  if (
    providerId === ONEGLOBAL_PROVIDER_ID &&
    (!options.customer || !options.packageCode)
  ) {
    return {
      success: false,
      status: "provider_service_details_required",
      providerId,
      mode: MODE,
      providerConfirmed: false,
      internetAccess: false,
      activationAllowed: false,
      reason:
        "Customer details and package code are required before requesting a 1GLOBAL provider service."
    };
  }

  const connectionResult = connectionManager.requestConnection(
    device,
    providerId,
    options
  );

  if (
    !connectionResult ||
    !connectionResult.connection ||
    !connectionResult.connection.id
  ) {
    return {
      success: false,
      status: "connection_request_failed",
      providerId,
      mode: MODE,
      internetAccess: false,
      activationAllowed: false,
      reason:
        "Connection manager did not return a valid connection"
    };
  }

  const connectionId = connectionResult.connection.id;

  let providerService = null;

  // Request provider service when customer and package details exist.
  if (options.customer && options.packageCode) {
    try {
      const providerResult =
        providerBridge.requestProviderConnection({
          providerId,
          customer: options.customer,
          packageCode: options.packageCode
        });

      if (!providerResult || !providerResult.success) {
        throw new Error(
          "Provider service request was unsuccessful"
        );
      }

      providerService = providerResult.providerService;

      if (!providerService || !providerService.serviceId) {
        throw new Error(
          "Provider bridge did not return a valid provider service"
        );
      }

      providerBridge.linkConnection(
        providerService.serviceId,
        connectionId
      );

      providerServiceLinks.set(
        connectionId,
        providerService.serviceId
      );

    } catch (error) {
      // Roll back the simulated device connection.
      connectionManager.disconnect(connectionId);

      return {
        success: false,
        status:
          error.stage === "live_provisioning_blocked"
            ? "live_provisioning_blocked"
            : "provider_service_request_failed",
        mode: MODE,
        providerId,
        providerErrorCode: error.code || "provider_request_failed",
        providerStage: error.stage || null,
        providerReadiness: error.readiness || null,
        providerConfirmed: false,
        internetAccess: false,
        activationAllowed: false,
        reason: error.message
      };
    }
  }

  stateManager.createConnection(
    connectionId,
    providerId
  );

  healthMonitor.registerConnection(
    connectionId,
    providerId
  );

  recoveryManager.registerRecovery(
    connectionId,
    providerId
  );

  eventLog.recordEvent(
    connectionId,
    "connection_request_created",
    {
      providerId,
      providerServiceId: providerService
        ? providerService.serviceId
        : null,
      mode: MODE
    }
  );

  const state = stateManager.getConnection(connectionId);
  const health = healthMonitor.getConnectionHealth(connectionId);
  const recovery = recoveryManager.getRecovery(connectionId);

  return {
    success: true,
    status: "simulated_pending",
    mode: MODE,

    connectionId,
    providerId,

    providerServiceId: providerService
      ? providerService.serviceId
      : null,

    providerService,

    providerConfirmed: false,
    internetAccess: false,
    activationAllowed: false,

    connection: connectionResult.connection,
    state,
    health,
    recovery,

    policy: policy.selectConnectionMethod(
      assessment,
      options
    ),

    message: providerService
      ? "Device connection and provider service requests recorded in simulation mode. No live internet connection has been established."
      : "Device connection recorded in simulation mode. No live provider connection or internet access has been established."
  };
}

function getConnection(connectionId) {
  const connection = connectionManager.getConnection(connectionId);

  if (!connection) {
    return {
      success: false,
      status: "connection_not_found",
      internetAccess: false,
      activationAllowed: false
    };
  }

  const serviceId = providerServiceLinks.get(connectionId);

  const providerService = serviceId
    ? providerBridge.getProviderConnection(serviceId)
    : null;

  return {
    success: true,
    mode: MODE,

    connection,
    providerService,

    state: stateManager.getConnection(connectionId),
    health: healthMonitor.getConnectionHealth(connectionId),
    recovery: recoveryManager.getRecovery(connectionId),
    events: eventLog.getConnectionEvents(connectionId),

    providerConfirmed: false,
    internetAccess: false,
    activationAllowed: false,

    message:
      "Connection information is from simulation mode. Live internet access is not verified."
  };
}

function disconnect(connectionId) {
  const connection = connectionManager.getConnection(connectionId);

  if (!connection) {
    throw new Error("Connection not found");
  }

  const serviceId = providerServiceLinks.get(connectionId);

  let providerDisconnection = null;

  if (serviceId) {
    providerDisconnection =
      providerBridge.disconnectProviderConnection(serviceId);

    if (!providerDisconnection.success) {
      throw new Error(
        "Provider service disconnection failed: " +
        providerDisconnection.reason
      );
    }

    providerServiceLinks.delete(connectionId);
  }

  const disconnected = connectionManager.disconnect(connectionId);

  const state = stateManager.disconnect(connectionId);

  const health = healthMonitor.updateConnection(
    connectionId,
    "disconnected"
  );

  eventLog.recordEvent(
    connectionId,
    "connection_disconnected",
    {
      reason: "Orchestrator disconnect",
      providerServiceId: serviceId || null
    }
  );

  return {
    success: true,
    mode: MODE,
    status: "simulated_disconnected",
    internetAccess: false,
    activationAllowed: false,

    connection: disconnected.connection,
    providerDisconnection,

    state,
    health,

    message:
      "Simulation connection and associated provider service disconnected. No live provider service was changed."
  };
}

module.exports = {
  MODE,
  requestConnection,
  getConnection,
  disconnect
};
      
