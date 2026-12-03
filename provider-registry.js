
/**
 * NOVA CONNECT
 * Network Provider Registry
 *
 * Active providers:
 * 1. Safaricom - Primary
 * 2. Airtel - Backup
 *
 * Registry only. No live network activation.
 */

const providers = [
  {
    id: "safaricom",
    name: "Safaricom",
    role: "primary",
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
    role: "backup",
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
