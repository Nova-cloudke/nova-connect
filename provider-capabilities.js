
"use strict";

/**
 * NOVA CONNECT
 * Provider Capability Evidence Registry
 *
 * Capability statuses describe evidence, not assumptions.
 * "documented" does not mean Nova has access to the capability.
 * No provider is currently confirmed for live Nova activation.
 */

const capabilities = {
  safaricom: {
    providerId: "safaricom",
    providerName: "Safaricom",
    technology: "Mobile Network",
    capabilities: {
      kenyaCoverage: "unknown",
      wholesaleInternet: "unknown",
      compatiblePhoneList: "unknown",
      publicIntegrationAPI: "unverified",
      automaticActivation: "unverified",
      subscriberProvisioning: "unverified",
      usageTrackingAPI: "unverified",
      commercialPartnership: "not_established",
      kenyaRegulatoryApproval: "needs_verification",
      wholesalePricing: "unknown"
    }
  },

  airtel: {
    providerId: "airtel",
    providerName: "Airtel",
    technology: "Mobile Network",
    capabilities: {
      kenyaCoverage: "unknown",
      wholesaleInternet: "unknown",
      compatiblePhoneList: "unknown",
      publicIntegrationAPI: "unverified",
      automaticActivation: "unverified",
      subscriberProvisioning: "unverified",
      usageTrackingAPI: "unverified",
      commercialPartnership: "not_established",
      kenyaRegulatoryApproval: "needs_verification",
      wholesalePricing: "unknown"
    }
  },

  "1global": {
    providerId: "1global",
    providerName: "1GLOBAL",
    technology: "eSIM",
    capabilities: {
      kenyaCoverage: "unknown",
      wholesaleInternet: "unknown",
      compatiblePhoneList: "unknown",
      publicIntegrationAPI: "unverified",
      automaticActivation: "unverified",
      subscriberProvisioning: "unverified",
      usageTrackingAPI: "unverified",
      commercialPartnership: "not_established",
      kenyaRegulatoryApproval: "needs_verification",
      wholesalePricing: "unknown"
    }
  },

  "ast-spacemobile": {
    providerId: "ast-spacemobile",
    providerName: "AST SpaceMobile",
    technology: "Direct-to-Device Satellite",
    capabilities: {
      directToDevice: "documented",
      ordinaryPhoneConnection: "documented",
      kenyaCoverage: "unknown",
      wholesaleInternet: "unknown",
      compatiblePhoneList: "unknown",
      publicIntegrationAPI: "unverified",
      automaticActivation: "unverified",
      subscriberProvisioning: "unverified",
      usageTrackingAPI: "unverified",
      commercialPartnership: "not_established",
      kenyaRegulatoryApproval: "needs_verification",
      wholesalePricing: "unknown"
    }
  },

  "starlink-direct-to-cell": {
    providerId: "starlink-direct-to-cell",
    providerName: "Starlink Direct to Cell",
    technology: "Direct-to-Device Satellite",
    capabilities: {
      directToDevice: "documented",
      ordinaryPhoneConnection: "documented",
      kenyaCoverage: "unknown",
      wholesaleInternet: "unknown",
      compatiblePhoneList: "unknown",
      publicIntegrationAPI: "unverified",
      automaticActivation: "unverified",
      subscriberProvisioning: "unverified",
      usageTrackingAPI: "unverified",
      commercialPartnership: "not_established",
      kenyaRegulatoryApproval: "needs_verification",
      wholesalePricing: "unknown"
    }
  }
};

function getCapabilities(providerId) {
  return capabilities[providerId] || null;
}

function getAllCapabilities() {
  return Object.values(capabilities);
}

function getCapabilityStatus(providerId, capabilityName) {
  const provider = getCapabilities(providerId);

  if (!provider) {
    return null;
  }

  return provider.capabilities[capabilityName] || null;
}

module.exports = {
  getCapabilities,
  getAllCapabilities,
  getCapabilityStatus
};
        
