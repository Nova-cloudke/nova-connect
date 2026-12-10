
"use strict";

/**
 * NOVA CONNECT
 * 1GLOBAL Integration Safety Client
 *
 * This is a protected integration scaffold.
 *
 * No 1GLOBAL API endpoint, request payload, provisioning flow,
 * webhook format or live activation permission is assumed.
 *
 * Credentials being present does not prove authentication.
 */

const crypto = require("crypto");

const PROVIDER_ID = "1global";

const ERROR_CODES = {
  CREDENTIALS_MISSING: "credentials_missing",
  AUTHENTICATION_UNVERIFIED: "authentication_not_verified",
  INTEGRATION_UNVERIFIED: "integration_not_verified",
  PROVISIONING_BLOCKED: "provisioning_blocked",
  WEBHOOK_UNVERIFIED: "webhook_not_verified"
};

class OneGlobalError extends Error {
  constructor(message, code, details = null) {
    super(message);
    this.name = "OneGlobalError";
    this.code = code;
    this.details = details;
  }
}

function credentialsStatus() {
  const clientId = process.env.ONEGLOBAL_CLIENT_ID;
  const clientSecret = process.env.ONEGLOBAL_CLIENT_SECRET;

  return {
    providerId: PROVIDER_ID,
    credentialsPresent: Boolean(clientId && clientSecret),
    clientIdPresent: Boolean(clientId),
    clientSecretPresent: Boolean(clientSecret)
  };
}

function requireCredentials() {
  const status = credentialsStatus();

  if (!status.credentialsPresent) {
    throw new OneGlobalError(
      "1GLOBAL Client ID and Client Secret are required.",
      ERROR_CODES.CREDENTIALS_MISSING,
      status
    );
  }

  return status;
}

function blockedOperation(operation) {
  throw new OneGlobalError(
    `1GLOBAL ${operation} is blocked because the official partner API documentation and integration permissions have not been verified.`,
    ERROR_CODES.INTEGRATION_UNVERIFIED,
    {
      providerId: PROVIDER_ID,
      operation,
      credentialsPresent: credentialsStatus().credentialsPresent,
      authenticationVerified: false,
      apiDocumentationVerified: false,
      provisioningVerified: false,
      providerConfirmed: false,
      customerConnectivityVerified: false,
      activationAllowed: false
    }
  );
}

function verifyWebhook() {
  blockedOperation("webhook verification");
}

function createOneGlobalClient() {
  /**
   * Credentials are checked, but no authentication request is sent.
   * The official authentication endpoint and protocol must first
   * be confirmed using 1GLOBAL partner documentation.
   */
  async function authenticate() {
    const status = requireCredentials();

    throw new OneGlobalError(
      "1GLOBAL credentials are present, but authentication cannot be verified until the official partner authentication documentation is confirmed.",
      ERROR_CODES.AUTHENTICATION_UNVERIFIED,
      {
        ...status,
        authenticationVerified: false,
        activationAllowed: false
      }
    );
  }

  async function getProductOfferings() {
    return blockedOperation("product offering lookup");
  }

  async function getProductOffering() {
    return blockedOperation("product offering lookup");
  }

  async function createAccount() {
    return blockedOperation("account creation");
  }

  async function createSubscriber() {
    return blockedOperation("subscriber creation");
  }

  async function createEsimOrder() {
    return blockedOperation("eSIM order creation");
  }

  async function getOrder() {
    return blockedOperation("order lookup");
  }

  async function getSubscription() {
    return blockedOperation("subscription lookup");
  }

  async function deactivateSubscription() {
    return blockedOperation("subscription deactivation");
  }

  async function resumeSubscription() {
    return blockedOperation("subscription resumption");
  }

  return {
    providerId: PROVIDER_ID,

    mode: "integration_scaffold",

    credentialsStatus,
    authenticate,

    getProductOfferings,
    getProductOffering,
    createAccount,
    createSubscriber,
    createEsimOrder,
    getOrder,
    getSubscription,
    deactivateSubscription,
    resumeSubscription,

    getReadiness() {
      return {
        providerId: PROVIDER_ID,
        status: "integration_not_verified",
        credentialsPresent: credentialsStatus().credentialsPresent,
        authenticationVerified: false,
        apiDocumentationVerified: false,
        provisioningVerified: false,
        providerConfirmed: false,
        customerConnectivityVerified: false,
        activationAllowed: false
      };
    }
  };
}

module.exports = {
  createOneGlobalClient,
  verifyWebhook,
  credentialsStatus,
  OneGlobalError,
  ERROR_CODES
};
        
