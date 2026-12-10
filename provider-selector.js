
"use strict";

const registry = require("./provider-registry");
const capabilities = require("./provider-capabilities");
const readiness = require("./provider-readiness");
const adapter = require("./provider-adapter");

/**
 * Provider selection is for discovery and integration review.
 * It does not authorize live customer activation.
 */

function evaluateProvider(providerId) {
  const provider = registry.getProvider(providerId);
  const details = capabilities.getCapabilities(providerId);
  const assessment = readiness.assessProvider(providerId);

  if (!provider || !details || !assessment) {
    return null;
  }

  const partnershipEstablished =
    provider.partnership === "established";

  const technicalRequirementsVerified =
    assessment.outstandingRequirements.length === 0;

  const integrationReviewEligible =
    partnershipEstablished && technicalRequirementsVerified;

  const simulatedMode = adapter.MODE === "simulation";

  // This selector cannot verify a real provisioning transaction.
  const liveProvisioningVerified = false;
  const customerConnectionConfirmed = false;

  // Never authorize activation without independently verified evidence.
  const liveActivationAllowed = false;

  const activationBlockers = [];

  if (!partnershipEstablished) {
    activationBlockers.push(
      "provider_partnership_not_established"
    );
  }

  if (!technicalRequirementsVerified) {
    activationBlockers.push(
      "provider_requirements_not_verified"
    );
  }

  if (simulatedMode) {
    activationBlockers.push(
      "provider_adapter_simulation_only"
    );
  }

  activationBlockers.push(
    "live_provisioning_not_verified",
    "customer_connection_not_confirmed"
  );

  return {
    providerId,
    providerName: provider.name,
    providerType: provider.providerType,
    technology: details.technology,
    partnership: provider.partnership,
    requirements: details.capabilities,

    totalRequirements: assessment.totalRequirements,
    confirmedRequirements: assessment.confirmedRequirements,
    outstandingRequirements: assessment.outstandingRequirements,

    partnershipEstablished,
    technicalRequirementsVerified,
    integrationReviewEligible,

    // Backward-compatible alias: review eligibility only.
    integrationReady: integrationReviewEligible,

    liveProvisioningVerified,
    customerConnectionConfirmed,
    liveActivationAllowed,
    activationBlockers,

    decision: integrationReviewEligible
      ? "eligible_for_integration_review"
      : "research_required",

    activationDecision: "live_activation_blocked"
  };
}

function compareProviders() {
  return registry.getAllProviders()
    .map(provider => evaluateProvider(provider.id))
    .filter(Boolean);
}

function getRecommendedProvider() {
  return compareProviders().find(
    provider => provider.integrationReviewEligible
  ) || null;
}

function selectProvider(assessment) {
  if (!assessment || !assessment.providerId) {
    return null;
  }

  const provider = evaluateProvider(assessment.providerId);

  // Selection is for integration review, never live activation.
  return provider && provider.integrationReviewEligible
    ? provider
    : null;
}

function getB2BProviders() {
  return compareProviders().filter(
    provider =>
      provider.providerType === "mobile_operator" ||
      provider.providerType === "mvna_esim"
  );
}

module.exports = {
  evaluateProvider,
  compareProviders,
  getRecommendedProvider,
  selectProvider,
  getB2BProviders
};
  
