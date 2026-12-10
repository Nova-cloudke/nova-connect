
"use strict";

const crypto = require("crypto");

const PROVIDER_ID = "1global";
const TOLERANCE_SECONDS = 300;

const EVENT_STAGES = Object.freeze({
  "order.completed": "provisioning_completed",
  "order.failed": "provisioning_failed",
  "order.canceled": "provisioning_canceled",
  "subscription.sim_profile.ready_for_installation":
    "esim_ready_for_installation",
  "subscription.sim_profile.installed": "esim_installed",
  "subscription.sim_profile.deleted": "esim_deleted",
  "sim_profile.enabled": "sim_enabled",
  "sim_profile.registration.completed": "network_registered",
  "subscription.active": "subscription_active",
  "subscription.deactivated": "subscription_deactivated",
  "subscription.canceled": "subscription_canceled"
});

function getHeader(headers, name) {
  const key = Object.keys(headers || {}).find(
    item => item.toLowerCase() === name.toLowerCase()
  );

  if (!key) return null;

  const value = headers[key];
  return Array.isArray(value) ? value[0] : value;
}

function verifyOneGlobalSignature({
  rawBody,
  headers,
  signingSecret,
  now = Date.now()
}) {
  if (!Buffer.isBuffer(rawBody)) {
    return { valid: false, code: "raw_body_required" };
  }

  const id = getHeader(headers, "Webhook-ID");
  const timestamp = getHeader(headers, "Webhook-Timestamp");
  const signatures = getHeader(headers, "Webhook-Signature");

  if (
    typeof id !== "string" ||
    !id ||
    typeof timestamp !== "string" ||
    !/^\d+$/.test(timestamp) ||
    typeof signatures !== "string"
  ) {
    return { valid: false, code: "missing_headers" };
  }

  const seconds = Number(timestamp);

  if (
    !Number.isSafeInteger(seconds) ||
    Math.abs(Math.floor(now / 1000) - seconds) >
      TOLERANCE_SECONDS
  ) {
    return { valid: false, code: "stale_timestamp" };
  }

  let secret;

  try {
    if (
      typeof signingSecret !== "string" ||
      !signingSecret.trim()
    ) {
      throw new Error("Missing secret");
    }

    secret = Buffer.from(signingSecret, "base64");

    if (
      !secret.length ||
      secret.toString("base64") !== signingSecret
    ) {
      throw new Error("Invalid secret");
    }
  } catch {
    return { valid: false, code: "invalid_secret" };
  }

  const message = Buffer.concat([
    Buffer.from(`${id}.${timestamp}.`, "utf8"),
    rawBody
  ]);

  const expected = crypto
    .createHmac("sha256", secret)
    .update(message)
    .digest();

  let verified = false;

  for (const entry of signatures.trim().split(/\s+/)) {
    const match = entry.match(
      /^v(\d+),([A-Za-z0-9+/]+={0,2})$/
    );

    if (!match) continue;

    const received = Buffer.from(match[2], "base64");

    if (
      received.toString("base64") === match[2] &&
      received.length === expected.length &&
      crypto.timingSafeEqual(expected, received)
    ) {
      verified = true;
      break;
    }
  }

  if (!verified) {
    return { valid: false, code: "invalid_signature" };
  }

  return {
    valid: true,
    webhookId: id,
    timestamp: seconds
  };
}

function parseEvent(rawBody, webhookId) {
  let event;

  try {
    event = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return { valid: false, code: "invalid_json" };
  }

  if (
    !event ||
    typeof event !== "object" ||
    Array.isArray(event) ||
    typeof event.id !== "string" ||
    typeof event.type !== "string" ||
    typeof event.created_at !== "string" ||
    !event.data ||
    typeof event.data !== "object" ||
    Array.isArray(event.data)
  ) {
    return { valid: false, code: "invalid_event" };
  }

  if (event.id !== webhookId) {
    return { valid: false, code: "webhook_id_mismatch" };
  }

  if (!Number.isFinite(Date.parse(event.created_at))) {
    return { valid: false, code: "invalid_event_timestamp" };
  }

  return {
    valid: true,
    event,
    lifecycleStage:
      EVENT_STAGES[event.type] || "unrecognized_event"
  };
}

function createOneGlobalWebhookHandler(options = {}) {
  const signingSecret =
    options.signingSecret ||
    process.env.ONEGLOBAL_WEBHOOK_SECRET;

  const persistEvent = options.persistEvent;

  async function handleWebhook(request) {
    if (
      !request ||
      !Buffer.isBuffer(request.rawBody) ||
      !request.headers
    ) {
      return {
        statusCode: 400,
        body: { success: false, error: "invalid_request" }
      };
    }

    const verification = verifyOneGlobalSignature({
      rawBody: request.rawBody,
      headers: request.headers,
      signingSecret
    });

    if (!verification.valid) {
      return {
        statusCode:
          verification.code === "invalid_secret" ? 503 : 401,
        body: {
          success: false,
          error: verification.code
        }
      };
    }

    const parsed = parseEvent(
      request.rawBody,
      verification.webhookId
    );

    if (!parsed.valid) {
      return {
        statusCode: 400,
        body: {
          success: false,
          error: parsed.code
        }
      };
    }

    if (typeof persistEvent !== "function") {
      return {
        statusCode: 503,
        body: {
          success: false,
          error: "persistent_storage_not_configured"
        }
      };
    }

    const record = {
      providerId: PROVIDER_ID,
      eventId: parsed.event.id,
      eventType: parsed.event.type,
      lifecycleStage: parsed.lifecycleStage,
      eventCreatedAt: parsed.event.created_at,
      event: parsed.event,
      receivedAt: new Date().toISOString(),

      providerConfirmed: true,
      esimInstalled:
        parsed.lifecycleStage === "esim_installed",
      networkRegistered:
        parsed.lifecycleStage === "network_registered",

      // Registration does not prove working internet.
      internetAccess: false,
      activationAllowed: false
    };

    try {
      const stored = await persistEvent(record);

      return {
        statusCode: 200,
        body: {
          success: true,
          duplicate: Boolean(stored?.duplicate),
          providerId: PROVIDER_ID,
          eventId: parsed.event.id,
          eventType: parsed.event.type,
          lifecycleStage: parsed.lifecycleStage,
          internetAccess: false,
          activationAllowed: false
        }
      };
    } catch (error) {
      console.error(
        "1GLOBAL webhook persistence failed:",
        error.message
      );

      return {
        statusCode: 500,
        body: {
          success: false,
          error: "event_persistence_failed"
        }
      };
    }
  }

  return { handleWebhook };
}

module.exports = {
  PROVIDER_ID,
  EVENT_STAGES,
  verifyOneGlobalSignature,
  parseEvent,
  createOneGlobalWebhookHandler
};

