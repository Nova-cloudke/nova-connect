
"use strict";

const registry = require("./provider-registry");
const capabilities = require("./provider-capabilities");

const requiredCapabilities = [
  "kenyaCoverage",
  "compatiblePhoneList",
  "publicIntegrationAPI",
  "automaticActivation",
  "subscriberProvisioning",
  "usageTrackingAPI",
  "commercialPartnership",
  "kenyaRegulatoryApproval",
  "wholesalePricing"
];

const CONFIRMED_STATUS = "confirmed";
const DOCUMENTED_STATUS = "documented";

function assessProvider(providerId) {
  const provider = registry.getProvider(providerId);
  const details = capabilities.getCapabilities(providerId);

  if (!provider || !details || !details.capabilities) {
    return null;
  }

  const checks = requiredCapabilities.map(name => ({
    name,
    status: details.capabilities[name] || "unknown"
  }));

  // Only explicit confirmation counts as verified.
  const confirmedRequirements = checks.filter(
    item => item.status === CONFIRMED_STATUS
  );

  // Published documentation is useful evidence,
  // but does not prove Nova has operational access.
  const documentedRequirements = checks.filter(
    item => item.status === DOCUMENTED_STATUS
  );

  // Everything except explicitly confirmed remains outstanding.
  const outstandingRequirements = checks.filter(
    item => item.status !== CONFIRMED_STATUS
  );

  const allRequirementsConfirmed =
    outstandingRequirements.length === 0;

  // This is an integration review assessment only.
  // It never grants permission for live customer activation.
  const connectionReady = allRequirementsConfirmed;

  return {
    providerId,
    providerName: provider.name,

    totalRequirements: checks.length,

    confirmedRequirements: confirmedRequirements.length,
    documentedRequirements: documentedRequirements.length,
    outstandingCount: outstandingRequirements.length,

    checks,
    outstandingRequirements,
    documentedCapabilities: documentedRequirements,

    allRequirementsConfirmed,
    connectionReady,

    liveProvisioningVerified: false,
    customerConnectionConfirmed: false,
    liveActivationAllowed: false,

    decision: allRequirementsConfirmed
      ? "ready_for_integration_review"
      : "not_ready",

    activationDecision: "live_activation_blocked"
  };
}

function assessAllProviders() {
  return registry.getAllProviders()
    .map(provider => assessProvider(provider.id))
    .filter(Boolean);
}

module.exports = {
  assessProvider,
  assessAllProviders
};
