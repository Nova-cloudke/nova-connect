
"use strict";

const factory = require("./provider-factory");

const providerServices = new Map();
const MODE = "simulation";
const ONEGLOBAL_PROVIDER_ID = "1global";

/**
 * Verify credentials against the real 1GLOBAL authentication service.
 * Authentication success does not authorize provisioning or activation.
 */
async function verifyProviderCredentials(providerId) {
  if (providerId !== ONEGLOBAL_PROVIDER_ID) {
    return {
      success: false,
      providerId,
      status: "unsupported_credential_check",
      authenticationVerified: false,
      activationAllowed: false
    };
  }

  if (
    !process.env.ONEGLOBAL_CLIENT_ID ||
    !process.env.ONEGLOBAL_CLIENT_SECRET
  ) {
    return {
      success: false,
      providerId,
      status: "credentials_missing",
      authenticationVerified: false,
      activationAllowed: false,
      message: "Configure the 1GLOBAL Client ID and Client Secret."
    };
  }

  try {
    const providerConfig = factory.createProvider(providerId);

    if (!providerConfig.integrationClient) {
      throw new Error("1GLOBAL integration client is unavailable");
    }

    await providerConfig.integrationClient.authenticate();

    return {
      success: true,
      providerId,
      status: "authentication_verified",
      authenticationVerified: true,
      provisioningVerified: false,
      providerConfirmed: false,
      connectivityVerified: false,
      activationAllowed: false,
      message:
        "1GLOBAL authentication succeeded. Provisioning and connectivity remain unverified."
    };
  } catch (error) {
    const missingCredentials =
      typeof error.message === "string" &&
      error.message.startsWith("Missing environment variable:");

    return {
      success: false,
      providerId,
      status: missingCredentials
        ? "credentials_missing"
        : "authentication_failed",
      authenticationVerified: false,
      activationAllowed: false,
      message: missingCredentials
        ? "Required 1GLOBAL credentials are missing."
        : "1GLOBAL authentication could not be verified."
    };
  }
}

function requestProviderConnection({
  providerId,
  customer,
  packageCode
} = {}) {
  if (!providerId) {
    throw new Error("Provider ID is required");
  }

  if (!customer || !customer.phone) {
    throw new Error("Customer phone number is required");
  }

  if (typeof packageCode !== "string" || !packageCode.trim()) {
    throw new Error("Package code is required");
  }

  const providerConfig = factory.createProvider(providerId);

  // Authentication alone is not sufficient to provision a customer.
  if (providerConfig.integrationClient) {
    const error = new Error(
      "1GLOBAL provisioning remains blocked until API operations, " +
      "provider confirmation and customer connectivity are verified."
    );

    error.code = "integration_not_ready";
    error.stage = "live_provisioning_blocked";

    error.readiness = {
      mode: "integration_scaffold",
      authenticationVerified: false,
      connectionVerified: false,
      liveAccessVerified: false,
      provisioningVerified: false,
      providerConfirmed: false,
      connectivityVerified: false,
      activationAllowed: false
    };

    throw error;
  }

  const adapter = providerConfig.provider;

  if (!adapter || typeof adapter.activate !== "function") {
    throw new Error(
      "Selected provider does not support activation requests"
    );
  }

  const result = adapter.activate(
    customer,
    packageCode.trim(),
    providerId
  );

  if (!result || !result.serviceId) {
    throw new Error("Provider adapter did not return a valid service");
  }

  const record = {
    serviceId: result.serviceId,
    providerId: providerConfig.providerId,
    providerName: providerConfig.providerName,
    providerType: providerConfig.providerType,
    connectionId: null,
    status: result.status,
    mode: MODE,
    providerConfirmed: false,
    internetAccess: false,
    activationAllowed: false,
    createdAt: new Date().toISOString(),
    message: result.message
  };

  providerServices.set(record.serviceId, record);

  return {
    success: true,
    mode: MODE,
    providerService: { ...record }
  };
}

function linkConnection(serviceId, connectionId) {
  const service = providerServices.get(serviceId);

  if (!service) {
    throw new Error("Provider service not found");
  }

  if (!connectionId) {
    throw new Error("Connection ID is required");
  }

  service.connectionId = connectionId;
  service.updatedAt = new Date().toISOString();

  return { ...service };
}

function getProviderConnection(serviceId) {
  const service = providerServices.get(serviceId);

  if (!service) {
    return null;
  }

  const providerConfig = factory.createProvider(service.providerId);
  const adapterService = providerConfig.provider.getStatus(serviceId);

  return {
    ...service,
    adapterService
  };
}

function disconnectProviderConnection(serviceId) {
  const service = providerServices.get(serviceId);

  if (!service) {
    return {
      success: false,
      reason: "Provider service not found"
    };
  }

  const providerConfig = factory.createProvider(service.providerId);
  const result = providerConfig.provider.deactivate(serviceId);

  if (result.success) {
    service.status = "simulated_deactivated";
    service.internetAccess = false;
    service.activationAllowed = false;
    service.updatedAt = new Date().toISOString();
    service.message = result.service.message;
  }

  return {
    success: result.success,
    mode: MODE,
    providerService: { ...service }
  };
}

module.exports = {
  MODE,
  verifyProviderCredentials,
  requestProviderConnection,
  linkConnection,
  getProviderConnection,
  disconnectProviderConnection
};
  
