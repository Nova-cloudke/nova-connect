
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const {
  EVENT_MAP,
  verifySignature,
  normalizeEvent,
  createWebhookHandler
} = require("./wiiline-webhook");

const SECRET = "nova-test-webhook-secret";
const NOW = 1800000000000;
const TIMESTAMP = Math.floor(NOW / 1000);

function signedHeaders(rawBody, eventType = "esim.activated", eventId = "evt_001") {
  const signature = crypto
    .createHmac("sha256", SECRET)
    .update(TIMESTAMP + "." + rawBody, "utf8")
    .digest("hex");

  return {
    "X-Webhook-Id": eventId,
    "X-Webhook-Event": eventType,
    "X-Webhook-Signature": `t=${TIMESTAMP},v1=${signature}`
  };
}

async function run() {
  console.log("Testing Wiiline webhook handler...");

  const rawBody = JSON.stringify({
    event: "esim.activated",
    data: { iccid: "TEST-ICCID" }
  });

  assert.equal(EVENT_MAP["order.completed"], "order_completed");
  assert.equal(EVENT_MAP["esim.expired"], "provider_esim_expired");

  const valid = verifySignature({
    rawBody,
    signatureHeader: signedHeaders(rawBody)["X-Webhook-Signature"],
    secret: SECRET,
    now: NOW
  });
  assert.equal(valid.valid, true);

  const tampered = verifySignature({
    rawBody: rawBody + " ",
    signatureHeader: signedHeaders(rawBody)["X-Webhook-Signature"],
    secret: SECRET,
    now: NOW
  });
  assert.equal(tampered.valid, false);
  assert.equal(tampered.reason, "signature_mismatch");

  const stale = verifySignature({
    rawBody,
    signatureHeader: signedHeaders(rawBody)["X-Webhook-Signature"],
    secret: SECRET,
    now: NOW + 600000
  });
  assert.equal(stale.valid, false);
  assert.equal(stale.reason, "timestamp_outside_tolerance");

  const missingSecret = verifySignature({
    rawBody,
    signatureHeader: signedHeaders(rawBody)["X-Webhook-Signature"],
    secret: "",
    now: NOW
  });
  assert.equal(missingSecret.valid, false);
  assert.equal(missingSecret.reason, "missing_webhook_secret");

  const normalized = normalizeEvent("esim.activated", { data: {} }, "evt_norm");
  assert.equal(normalized.providerConfirmed, true);
  assert.equal(normalized.internetAccessGranted, false);

  const received = [];
  const handler = createWebhookHandler({
    secret: SECRET,
    now: () => NOW,
    onEvent: async event => received.push(event)
  });

  const headers = signedHeaders(rawBody);
  const first = await handler.handle({ rawBody, headers });

  assert.equal(first.statusCode, 200);
  assert.equal(first.accepted, true);
  assert.equal(first.duplicate, false);
  assert.equal(first.event.providerConfirmed, true);
  assert.equal(first.event.internetAccessGranted, false);

  const second = await handler.handle({ rawBody, headers });
  assert.equal(second.statusCode, 200);
  assert.equal(second.duplicate, true);
  assert.equal(received.length, 1);

  const rejected = await handler.handle({
    rawBody,
    headers: {
      ...headers,
      "X-Webhook-Signature": `t=${TIMESTAMP},v1=${"0".repeat(64)}`
    }
  });
  assert.equal(rejected.statusCode, 401);
  assert.equal(rejected.accepted, false);

  const invalidJson = "{invalid-json";
  const badJsonResult = await handler.handle({
    rawBody: invalidJson,
    headers: signedHeaders(invalidJson, "order.completed", "evt_bad_json")
  });
  assert.equal(badJsonResult.statusCode, 400);
  assert.equal(badJsonResult.reason, "invalid_json");

  const failingHandler = createWebhookHandler({
    secret: SECRET,
    now: () => NOW,
    onEvent: async () => {
      throw new Error("test processing failure");
    }
  });

  const processingFailure = await failingHandler.handle({
    rawBody,
    headers: signedHeaders(rawBody, "order.completed", "evt_processing_failure")
  });

  assert.equal(processingFailure.statusCode, 500);
  assert.equal(processingFailure.accepted, false);

  console.log("All Wiiline webhook tests passed.");
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
