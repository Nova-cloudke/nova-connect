
"use strict";

/**
 * NOVA CONNECT
 * 1GLOBAL Connect API Client
 *
 * Server-to-server integration.
 * Requires partner-issued credentials and environment URLs.
 *
 * No credentials or provider access are assumed.
 */

const crypto = require("crypto");

const PROVIDER_ID = "1global";

const ERROR_CODES = {
  CREDENTIALS_MISSING: "credentials_missing",
  CONFIGURATION_MISSING: "configuration_missing",
  AUTHENTICATION_FAILED: "authentication_failed",
  API_REQUEST_FAILED: "api_request_failed",
  INVALID_RESPONSE: "invalid_response"
};

class OneGlobalError extends Error {
  constructor(message, code, statusCode = null) {
    super(message);
    this.name = "OneGlobalError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

function credentialsStatus() {
  return {
    providerId: PROVIDER_ID,
    credentialsPresent: Boolean(
      process.env.ONEGLOBAL_CLIENT_ID &&
      process.env.ONEGLOBAL_CLIENT_SECRET
    ),
    apiUrlConfigured: Boolean(
      process.env.ONEGLOBAL_API_BASE_URL
    ),
    authUrlConfigured: Boolean(
      process.env.ONEGLOBAL_AUTH_URL
    )
  };
}

function validateConfiguration() {
  const status = credentialsStatus();

  if (!status.credentialsPresent) {
    throw new OneGlobalError(
      "1GLOBAL partner credentials are required.",
      ERROR_CODES.CREDENTIALS_MISSING
    );
  }

  if (
    !status.apiUrlConfigured ||
    !status.authUrlConfigured
  ) {
    throw new OneGlobalError(
      "Configure the 1GLOBAL API and authentication URLs supplied for your partner environment.",
      ERROR_CODES.CONFIGURATION_MISSING
    );
  }

  for (const value of [
    process.env.ONEGLOBAL_API_BASE_URL,
    process.env.ONEGLOBAL_AUTH_URL
  ]) {
    let parsed;

    try {
      parsed = new URL(value);
    } catch {
      throw new OneGlobalError(
        "Invalid 1GLOBAL endpoint configuration.",
        ERROR_CODES.CONFIGURATION_MISSING
      );
    }

    if (parsed.protocol !== "https:") {
      throw new OneGlobalError(
        "1GLOBAL endpoints must use HTTPS.",
        ERROR_CODES.CONFIGURATION_MISSING
      );
    }
  }

  return status;
}

function createOneGlobalClient() {
  let accessToken = null;
  let tokenExpiresAt = 0;

  function getBaseUrl() {
    return process.env.ONEGLOBAL_API_BASE_URL.replace(/\/+$/, "");
  }

  async function authenticate() {
    validateConfiguration();

    if (
      accessToken &&
      Date.now() < tokenExpiresAt - 60000
    ) {
      return {
        success: true,
        authenticated: true,
        providerId: PROVIDER_ID
      };
    }

    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: process.env.ONEGLOBAL_CLIENT_ID,
      client_secret: process.env.ONEGLOBAL_CLIENT_SECRET
    });

    const response = await fetch(
      process.env.ONEGLOBAL_AUTH_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body
      }
    );

    if (!response.ok) {
      throw new OneGlobalError(
        "1GLOBAL authentication was rejected.",
        ERROR_CODES.AUTHENTICATION_FAILED,
        response.status
      );
    }

    const data = await response.json();

    if (
      typeof data.access_token !== "string" ||
      !data.access_token
    ) {
      throw new OneGlobalError(
        "1GLOBAL did not return a valid access token.",
        ERROR_CODES.INVALID_RESPONSE
      );
    }

    accessToken = data.access_token;

    tokenExpiresAt =
      Date.now() +
      (Number(data.expires_in) || 300) * 1000;

    return {
      success: true,
      authenticated: true,
      providerId: PROVIDER_ID
    };
  }

  async function request(path, options = {}) {
    await authenticate();

    const headers = {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/hal+json,application/problem+json",
      "Correlation-Id":
        options.correlationId || crypto.randomUUID(),
      ...options.headers
    };

    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    if (options.idempotencyKey) {
      headers["Idempotency-Key"] =
        options.idempotencyKey;
    }

    const response = await fetch(
      `${getBaseUrl()}${path}`,
      {
        method: options.method || "GET",
        headers,
        body:
          options.body === undefined
            ? undefined
            : JSON.stringify(options.body)
      }
    );

    const responseText = await response.text();

    let data = {};

    if (responseText) {
      try {
        data = JSON.parse(responseText);
      } catch {
        throw new OneGlobalError(
          "1GLOBAL returned an invalid response.",
          ERROR_CODES.INVALID_RESPONSE,
          response.status
        );
      }
    }

    if (!response.ok) {
      throw new OneGlobalError(
        "1GLOBAL API request failed.",
        ERROR_CODES.API_REQUEST_FAILED,
        response.status
      );
    }

    return data;
  }

  function requireIdempotencyKey(key) {
    if (
      typeof key !== "string" ||
      !key.trim()
    ) {
      throw new Error(
        "A unique idempotency key is required."
      );
    }
  }

  async function getProductOfferings() {
    return request("/connect/product-offerings");
  }

  async function getProductOffering(offeringId) {
    if (!offeringId) {
      throw new Error("Product offering ID is required.");
    }

    return request(
      `/connect/product-offerings/${encodeURIComponent(offeringId)}`
    );
  }

  async function createAccount(payload, idempotencyKey) {
    requireIdempotencyKey(idempotencyKey);

    if (!payload || typeof payload !== "object") {
      throw new Error("Account payload is required.");
    }

    return request("/connect/accounts", {
      method: "POST",
      body: payload,
      idempotencyKey
    });
  }

  async function createSubscriber(payload, idempotencyKey) {
    requireIdempotencyKey(idempotencyKey);

    if (
      !payload ||
      typeof payload !== "object" ||
      !payload.account_id
    ) {
      throw new Error(
        "Subscriber payload with account_id is required."
      );
    }

    return request("/connect/subscribers", {
      method: "POST",
      body: payload,
      idempotencyKey
    });
  }

  async function createEsimOrder({
    subscriberId,
    productOfferingId,
    purchaseLocation,
    idempotencyKey
  } = {}) {
    requireIdempotencyKey(idempotencyKey);

    if (
      !subscriberId ||
      !productOfferingId ||
      !purchaseLocation
    ) {
      throw new Error(
        "Subscriber, product offering and purchase location are required."
      );
    }

    return request("/connect/orders", {
      method: "POST",
      idempotencyKey,
      body: {
        type: "activate_subscription",
        subscriber_id: subscriberId,
        purchase_location: purchaseLocation,
        sim_profile: {
          sim_type: "esim"
        },
        products: {
          plan: {
            product_offering_id: productOfferingId
          }
        }
      }
    });
  }

  async function getOrder(orderId) {
    if (!orderId) {
      throw new Error("Order ID is required.");
    }

    return request(
      `/connect/orders/${encodeURIComponent(orderId)}`
    );
  }

async function createTopupOrder({
  subscriberId,
  productOfferingId,
  productType = "addon",
  idempotencyKey
} = {}) {
  requireIdempotencyKey(idempotencyKey);

  if (!subscriberId || !productOfferingId) {
    throw new Error(
      "Existing subscriber and product offering are required."
    );
  }

  if (!["plan", "addon"].includes(productType)) {
    throw new Error("Invalid product type.");
  }

  const product = {
    product_offering_id: productOfferingId
  };

  const products = productType === "plan"
    ? { plan: product }
    : { addons: [product] };

  return request("/connect/orders", {
    method: "POST",
    idempotencyKey,
    body: {
      type: "topup_subscription",
      subscriber_id: subscriberId,
      products
    }
  });
            }
      
  
  function getReadiness() {
    const status = credentialsStatus();

    return {
      providerId: PROVIDER_ID,
      mode: "documented_api_client",
      credentialsPresent: status.credentialsPresent,
      apiUrlConfigured: status.apiUrlConfigured,
      authUrlConfigured: status.authUrlConfigured,
      authenticationVerified: Boolean(
        accessToken && Date.now() < tokenExpiresAt
      ),
      provisioningVerified: false,
      kenyaCoverageVerified: false,
      providerPartnershipVerified: false,
      customerConnectivityVerified: false,
      activationAllowed: false
    };
  }

  return {
    providerId: PROVIDER_ID,
    mode: "documented_api_client",
    credentialsStatus,
    authenticate,
    getProductOfferings,
    getProductOffering,
    createAccount,
    createSubscriber,
    createEsimOrder,
    getOrder,
    getReadiness
  };
}

module.exports = {
  createOneGlobalClient,
  credentialsStatus,
  OneGlobalError,
  ERROR_CODES
};
      
