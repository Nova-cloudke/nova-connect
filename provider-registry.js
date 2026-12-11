
"use strict";

/**
 * NOVA CONNECT
 * Network Provider Registry
 *
 * Five registered providers.
 * Registration does not mean a live partnership or connection.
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
    coverage: { kenya: "not_assessed" },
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
    coverage: { kenya: "not_assessed" },
    partnership: "not_established",
    regulatory: "verification_required"
  },
  {
    id: "1global",
    name: "1GLOBAL",
    role: "primary_connectivity_candidate",
    providerType: "connectivity_provider",
    technology: "Internet Connectivity",
    networkType: "unverified",
    integration: {
      apiAvailable: "unverified",
      activationMethod: "unconfirmed",
      authentication: "unconfirmed",
      directInternetActivation: "unverified"
    },
    coverage: { kenya: "not_assessed" },
    partnership: "not_established",
    regulatory: "verification_required"
  },
  {
    id: "ast-spacemobile",
    name: "AST SpaceMobile",
    role: "research",
    providerType: "satellite_d2d",
    technology: "Direct-to-Device Satellite",
    networkType: "Satellite Cellular",
    integration: {
      apiAvailable: "unverified",
      activationMethod: "unconfirmed",
      authentication: "unconfirmed"
    },
    coverage: { kenya: "not_assessed" },
    partnership: "not_established",
    regulatory: "verification_required"
  },
  {
    id: "starlink-direct-to-cell",
    name: "Starlink Direct to Cell",
    role: "research",
    providerType: "satellite_d2d",
    technology: "Direct-to-Device Satellite",
    networkType: "Satellite Cellular",
    integration: {
      apiAvailable: "unverified",
      activationMethod: "unconfirmed",
      authentication: "unconfirmed"
    },
    coverage: { kenya: "not_assessed" },
    partnership: "not_established",
    regulatory: "verification_required"
  }
];

function getAllProviders() {
  return providers;
}

function getProvider(providerId) {
  return providers.find(provider => provider.id === providerId) || null;
}

function getProvidersByTechnology(technology) {
  return providers.filter(
    provider =>
      provider.technology.toLowerCase() === technology.toLowerCase()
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
    
