/**
 * NOVA CONNECT — WIILINE WEBHOOK HANDLER
 * Server-side only. Requires the exact raw request body.
 */

const crypto = require("node:crypto");

const DEFAULT_TOLERANCE_SECONDS = 300;

const EVENT_MAP = {
  "order.completed": "order_completed",
  "order.failed": "order_failed",
  "renewal.completed": "renewal_completed",
  "esim.activated": "provider_esim_activated",
  "esim.expired": "provider_esim_expired"
};

function getHeader(headers, wanted) {
  if (!headers || typeof headers !== "object") return "";

  const key = Object.keys(headers).find(
    name => name.toLowerCase() === wanted.toLowerCase()
  );

  if (!key) return "";

  const value = headers[key];
  return Array.isArray(value) ? String(value[0] || "") : String(value || "");
}

function verifySignature({
  rawBody,
  signatureHeader,
  secret,
  now = Date.now(),
  toleranceSeconds = DEFAULT_TOLERANCE_SECONDS
}) {
  if (!secret) {
    return { valid: false, reason: "missing_webhook_secret" };
  }

  if (!Buffer.isBuffer(rawBody) && typeof rawBody !== "string") {
    return { valid: false, reason: "raw_body_required" };
  }

  if (!signatureHeader) {
    return { valid: false, reason: "missing_signature" };
  }

  const timestampMatch = signatureHeader.match(/(?:^|,)\s*t=(\d+)/);
  const signatureMatch = signatureHeader.match(/(?:^|,)\s*v1=([a-f0-9]{64})/i);

  if (!timestampMatch || !signatureMatch) {
    return { valid: false, reason: "invalid_signature_format" };
  }

  const timestamp = Number(timestampMatch[1]);
  const currentSeconds = Math.floor(now / 1000);

  if (
    !Number.isSafeInteger(timestamp) ||
    Math.abs(currentSeconds - timestamp) > toleranceSeconds
  ) {
    return { valid: false, reason: "timestamp_outside_tolerance" };
  }

  const body = Buffer.isBuffer(rawBody)
    ? rawBody.toString("utf8")
    : rawBody;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(timestamp + "." + body, "utf8")
    .digest("hex");

  const received = signatureMatch[1];

  const expectedBuffer = Buffer.from(expected, "hex");
  const receivedBuffer = Buffer.from(received, "hex");

  if (
    expectedBuffer.length !== receivedBuffer.length ||
    !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
  ) {
    return { valid: false, reason: "signature_mismatch" };
  }

  return { valid: true, timestamp };
}

function normalizeEvent(eventType, payload, eventId) {
  const action = EVENT_MAP[eventType];

  return {
    eventId: eventId || null,
    eventType,
    action: action || "ignored_unknown_event",
    providerConfirmed: eventType === "esim.activated",
    internetAccessGranted: false,
    payload
  };
}

function createWebhookHandler(options = {}) {
  const secret =
    options.secret || process.env.WIILINE_WEBHOOK_SECRET || "";

  const toleranceSeconds =
    options.toleranceSeconds || DEFAULT_TOLERANCE_SECONDS;

  const now = options.now || (() => Date.now());
  const onEvent = options.onEvent || (async () => {});
  const seenEventIds = new Set();

  return {
    async handle({ rawBody, headers = {} } = {}) {
      const verification = verifySignature({
        rawBody,
        signatureHeader: getHeader(
          headers,
          "X-Webhook-Signature"
        ),
        secret,
        now: now(),
        toleranceSeconds
      });

      if (!verification.valid) {
        return {
          statusCode: verification.reason === "missing_webhook_secret"
            ? 503
            : 401,
          accepted: false,
          reason: verification.reason
        };
      }

      let payload;

      try {
        payload = JSON.parse(
          Buffer.isBuffer(rawBody)
            ? rawBody.toString("utf8")
            : rawBody
        );
      } catch {
        return {
          statusCode: 400,
          accepted: false,
          reason: "invalid_json"
        };
      }

      const eventId = getHeader(headers, "X-Webhook-Id");

      const eventType =
        getHeader(headers, "X-Webhook-Event") ||
        payload.event ||
        payload.type ||
        "";

      if (eventId && seenEventIds.has(eventId)) {
        return {
          statusCode: 200,
          accepted: true,
          duplicate: true,
          eventId
        };
      }

      const event = normalizeEvent(
        eventType,
        payload,
        eventId
      );

      try {
        await onEvent(event);
      } catch {
        return {
          statusCode: 500,
          accepted: false,
          reason: "event_processing_failed"
        };
      }

      if (eventId) seenEventIds.add(eventId);

      return {
        statusCode: 200,
        accepted: true,
        duplicate: false,
        event
      };
    }
  };
}

module.exports = {
  EVENT_MAP,
  verifySignature,
  normalizeEvent,
  createWebhookHandler
};
