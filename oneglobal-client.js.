
"use strict";

const crypto = require("crypto");

const API_BASE_URL = (
  process.env.ONEGLOBAL_API_BASE_URL ||
  "https://api.1global.com/connect"
).replace(/\/+$/, "");

const AUTH_URL =
  "https://api.1global.com/auth/realms/1global-connect/protocol/openid-connect/token";

class OneGlobalError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = "OneGlobalError";
    this.status = status;
    this.details = details;
  }
}

function requiredEnv(name) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing environment variable: ${name}`);
  }

  return value;
}

function correlationId() {
  return crypto.randomUUID();
}

function idempotencyKey() {
  return crypto.randomUUID();
}

function verifyWebhook(rawBody, headers = {}) {
  const secret = requiredEnv("ONEGLOBAL_WEBHOOK_SECRET");

  const eventId =
    headers["webhook-id"] || headers["Webhook-ID"];

  const timestamp =
    headers["webhook-timestamp"] ||
    headers["Webhook-Timestamp"];

  const signatureHeader =
    headers["webhook-signature"] ||
    headers["Webhook-Signature"];

  if (!eventId || !timestamp || !signatureHeader) {
    throw new OneGlobalError(
      "Missing 1GLOBAL webhook security headers",
      401
    );
  }

  const timestampNumber = Number(timestamp);

  if (
    !Number.isFinite(timestampNumber) ||
    Math.abs(Date.now() / 1000 - timestampNumber) > 300
  ) {
    throw new OneGlobalError(
      "Webhook timestamp expired",
      401
    );
  }

  const body = Buffer.isBuffer(rawBody)
    ? rawBody.toString("utf8")
    : String(rawBody);

  const signedPayload =
    `${eventId}.${timestamp}.${body}`;

  const expected = crypto
    .createHmac("sha256", Buffer.from(secret, "base64"))
    .update(signedPayload)
    .digest();

  const signatures = signatureHeader.split(/\s+/);

  const valid = signatures.some((entry) => {
    const match = entry.match(/^v\d+,(.+)$/);

    if (!match) return false;

    try {
      const supplied = Buffer.from(match[1], "base64");

      return (
        supplied.length === expected.length &&
        crypto.timingSafeEqual(supplied, expected)
      );
    } catch {
      return false;
    }
  });

  if (!valid) {
    throw new OneGlobalError(
      "Invalid 1GLOBAL webhook signature",
      401
    );
  }

  try {
    return JSON.parse(body);
  } catch {
    throw new OneGlobalError(
      "Invalid webhook JSON",
      400
    );
  }
}

function createOneGlobalClient() {
  let accessToken = null;
  let tokenExpiresAt = 0;

  async function authenticate() {
    if (
      accessToken &&
      Date.now() < tokenExpiresAt - 60000
    ) {
      return accessToken;
    }

    const clientId = requiredEnv("ONEGLOBAL_CLIENT_ID");
    const clientSecret = requiredEnv("ONEGLOBAL_CLIENT_SECRET");

    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret
    });

    const response = await fetch(AUTH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.access_token) {
      throw new OneGlobalError(
        "1GLOBAL authentication failed",
        response.status,
        data
      );
    }

    accessToken = data.access_token;

    tokenExpiresAt =
      Date.now() + (Number(data.expires_in) || 300) * 1000;

    return accessToken;
  }

  async function request(path, options = {}) {
    const token = await authenticate();

    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: "application/hal+json,application/problem+json",
      "Correlation-Id": correlationId(),
      ...options.headers
    };

    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetch(
      `${API_BASE_URL}${path}`,
      {
        method: options.method || "GET",
        headers,
        body:
          options.body === undefined
            ? undefined
            : JSON.stringify(options.body),
        signal: AbortSignal.timeout(30000)
      }
    );

    const text = await response.text();

    let data = null;

    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }

    if (!response.ok) {
      throw new OneGlobalError(
        data?.detail ||
          data?.message ||
          `1GLOBAL API request failed: ${response.status}`,
        response.status,
        data
      );
    }

    return data;
  }

  return {
    authenticate,

    // Retrieve available connectivity plans.
    getProductOfferings() {
      return request("/product-offerings");
    },

    getProductOffering(id) {
      return request(
        `/product-offerings/${encodeURIComponent(id)}`
      );
    },

    // Create a customer account.
    createAccount(accountData) {
      return request("/accounts", {
        method: "POST",
        headers: {
          "Idempotency-Key": idempotencyKey()
        },
        body: accountData
      });
    },

    // Create an end-user subscriber.
    createSubscriber(subscriberData) {
      return request("/subscribers", {
        method: "POST",
        headers: {
          "Idempotency-Key": idempotencyKey()
        },
        body: subscriberData
      });
    },

    // Request an eSIM activation.
    createEsimOrder({
      subscriberId,
      productOfferingId,
      purchaseLocation = "KE"
    }) {
      if (!subscriberId || !productOfferingId) {
        throw new Error(
          "subscriberId and productOfferingId are required"
        );
      }

      return request("/orders", {
        method: "POST",
        headers: {
          "Idempotency-Key": idempotencyKey()
        },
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
    },

    // Check asynchronous provisioning progress.
    getOrder(orderId) {
      return request(
        `/orders/${encodeURIComponent(orderId)}`
      );
    },

    // Retrieve subscription details.
    getSubscription(subscriptionId) {
      return request(
        `/subscriptions/${encodeURIComponent(subscriptionId)}`
      );
    },

    // Temporarily suspend connectivity.
    deactivateSubscription(subscriptionId) {
      return request(
        `/subscriptions/${encodeURIComponent(subscriptionId)}/deactivate`,
        { method: "POST", body: {} }
      );
    },

    // Restore suspended connectivity.
    resumeSubscription(subscriptionId) {
      return request(
        `/subscriptions/${encodeURIComponent(subscriptionId)}/resume`,
        { method: "POST", body: {} }
      );
    }
  };
}

module.exports = {
  createOneGlobalClient,
  verifyWebhook,
  OneGlobalError
};
