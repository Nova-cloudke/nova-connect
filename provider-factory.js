
"use strict";

const registry = require("./provider-registry");
const adapter = require("./provider-adapter");
const contract = require("./provider-contract");
const {
  createOneGlobalClient
} = require("./oneglobal-client");

const ONEGLOBAL_PROVIDER_ID = "1global";

// Temporary compatibility with the old registry ID.
// Remove this alias when provider-registry.js is updated.
const LEGACY_PROVIDER_ID = "b2b-wiiline";

function createProvider(providerId) {
  const providerInfo = registry.getProvider(providerId);

  if (!providerInfo) {
    throw new Error("Unsupported provider: " + providerId);
  }

  const supportedTypes = [
    "mobile_operator",
    "satellite_d2d",
    "mvna_esim"
  ];

  if (!supportedTypes.includes(providerInfo.providerType)) {
    throw new Error(
      "Unsupported provider type: " + providerInfo.providerType
    );
  }

  const validation = contract.validateProvider(adapter);

  if (!validation.valid) {
    throw new Error(
      "Provider adapter does not satisfy contract: " +
      validation.missingMethods.join(", ")
    );
  }

  const isOneGlobal =
    providerInfo.id === ONEGLOBAL_PROVIDER_ID ||
    providerInfo.id === LEGACY_PROVIDER_ID;

  return {
    providerId: providerInfo.id,
    providerName: providerInfo.name,
    providerType: providerInfo.providerType,
    technology: providerInfo.technology,
    networkType: providerInfo.networkType,
    integration: providerInfo.integration,
    coverage: providerInfo.coverage,
    partnership: providerInfo.partnership,
    regulatory: providerInfo.regulatory,

    mode: adapter.MODE,

    provider: adapter,

    integrationClient: isOneGlobal
      ? createOneGlobalClient()
      : null,

    integrationReadiness: isOneGlobal
      ? {
          provider: "1GLOBAL",
          status: "credentials_required",
          authenticationVerified: false,
          connectionVerified: false,
          liveInternetVerified: false
        }
      : null
  };
}

function getSupportedProviders() {
  return registry.getAllProviders().map(provider => ({
    id: provider.id,
    name: provider.name,
    providerType: provider.providerType,
    technology: provider.technology,
    partnership: provider.partnership
  }));
}

module.exports = {
  createProvider,
  getSupportedProviders
};
    
