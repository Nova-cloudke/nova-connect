
/**
 * NOVA CONNECT
 * Multi-Network Provider Registry v2.1
 *
 * Registry only.
 * No real network connections or activations.
 */

const providers = [
  {
    id: "safaricom",
    name: "Safaricom",
    providerType: "mobile_operator",
    technology: "Mobile Network",
    networkType: "Terrestrial Cellular",
    integration: {
      apiAvailable: "unverified",
      activationMethod: "unconfirmed",
      authentication: "unconfirmed"
    },
    coverage: {
      kenya: "not_assessed"
    },
    partnership: "not_established",
    regulatory: "verification_required"
  },

  {
    id: "airtel",
    name: "Airtel",
    providerType: "mobile_operator",
    technology: "Mobile Network",
    networkType: "Terrestrial Cellular",
    integration: {
      apiAvailable: "unverified",
      activationMethod: "unconfirmed",
      authentication: "unconfirmed"
    },
    coverage: {
      kenya: "not_assessed"
    },
    partnership: "not_established",
    regulatory: "verification_required"
  },

  {
    id: "wiiline",
    name: "B2B Wiiline",
    providerType: "mvna_esim",
    technology: "eSIM",
    networkType: "Partner Mobile Networks",

    integration: {
      apiAvailable: "documented",
      authentication: "sandbox_credentials_required",
      activationMethod: "documented",
      sandbox: "pending_credentials",
      liveAccess: "not_verified"
    },

    capabilities: {
      planDiscovery: "documented",
      esimProvisioning: "documented",
      esimStatus: "documented",
      usageMonitoring: "documented",
      webhooks: "documented",
      suspension: "unverified",
      timeBasedExpiry: "unverified"
    },

    compatibility: {
      existingPhysicalSim: "not_supported_by_esim",
      esimRequired: true,
      compatibleDeviceRequired: true
    },

    coverage: {
      kenya: "unverified"
    },

    partnership: "not_established",
    regulatory: "verification_required",

    mode: "sandbox"
  },

  {
    id: "ast-spacemobile",
    name: "AST SpaceMobile",
    providerType: "satellite_d2d",
    technology: "Direct-to-Device",
    networkType: "Satellite Cellular",
    integration: {
      apiAvailable: "unverified",
      activationMethod: "unconfirmed",
      authentication: "unconfirmed"
    },
    compatibility: {
      existingSim: "requires_operator_confirmation",
      deviceRequirements: "provider_confirmation_required"
    },
    coverage: {
      kenya: "unconfirmed",
      global: "unconfirmed"
    },
    partnership: "not_established",
    regulatory: "verification_required"
  },

  {
    id: "starlink-direct-to-cell",
    name: "Starlink Direct to Cell",
    providerType: "satellite_d2d",
    technology: "Direct-to-Device",
    networkType: "Satellite Cellular",
    integration: {
      apiAvailable: "unverified",
      activationMethod: "unconfirmed",
      authentication: "unconfirmed"
    },
    compatibility: {
      existingSim: "requires_operator_confirmation",
      deviceRequirements: "provider_confirmation_required"
    },
    coverage: {
      kenya: "unconfirmed",
      global: "unconfirmed"
    },
    partnership: "not_established",
    regulatory: "verification_required"
  }
];

function getAllProviders() {
  return providers;
}

function getProvider(providerId) {
  return providers.find(
    provider => provider.id === providerId
  ) || null;
}

function getProvidersByTechnology(technology) {
  return providers.filter(
    provider =>
      provider.technology.toLowerCase() ===
      technology.toLowerCase()
  );
}

function getProvidersByType(providerType) {
  return providers.filter(
    provider => provider.providerType === providerType
  );
}

function getProviderCount() {
  return providers.length;
}

module.exports = {
  getAllProviders,
  getProvider,
  getProvidersByTechnology,
  getProvidersByType,
  getProviderCount
};
      
