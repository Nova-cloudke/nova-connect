
"use strict";

/**
 * NOVA CONNECT — PROVIDER ACTIVATION CONTRACT
 *
 * This layer standardizes how Nova requests internet activation.
 * It does not simulate successful activation.
 * A connection becomes active only after provider confirmation.
 */

function createProviderAdapter(provider) {
  if (!provider || typeof provider !== "object") {
    throw new Error("A provider configuration is required.");
  }

  if (!provider.id || !provider.name) {
    throw new Error("Provider ID and name are required.");
  }

  if (typeof provider.activate !== "function") {
    throw new Error("Provider activation function is required.");
  }

  return {
    id: provider.id,
    name: provider.name,

    async activate(request) {
      if (!request || !request.purchaseId) {
        throw new Error("A valid purchase ID is required.");
      }

      if (!request.phoneNumber) {
        throw new Error("Customer connection number is required.");
      }

      if (!request.packageCode) {
        throw new Error("Package code is required.");
      }

      const result = await provider.activate({
        purchaseId: request.purchaseId,
        phoneNumber: request.phoneNumber,
        packageCode: request.packageCode,
        durationSeconds: request.durationSeconds,
        idempotencyKey: request.idempotencyKey
      });

      if (!result || typeof result !== "object") {
        throw new Error("Invalid provider response.");
      }

      const confirmed =
        result.confirmed === true &&
        result.internetAccess === true;

      return {
        providerId: provider.id,
        providerName: provider.name,
        confirmed,
        internetAccess: confirmed,
        connectionId: result.connectionId || null,
        status: confirmed ? "active" : "activation_pending",
        message: confirmed
          ? "Provider confirmed internet access."
          : "Waiting for provider confirmation.",
        providerResponse: result
      };
    }
  };
}

module.exports = {
  createProviderAdapter
};
      
