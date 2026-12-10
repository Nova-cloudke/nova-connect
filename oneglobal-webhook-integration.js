
"use strict";

const {
  createOneGlobalWebhookHandler
} = require("./oneglobal-webhook-handler");

async function installOneGlobalWebhook({ app, pool }) {
  if (!app || !pool || typeof pool.query !== "function") {
    throw new Error("Express app and PostgreSQL pool are required.");
  }

  // Create an idempotent event ledger.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS oneglobal_webhook_events (
      id BIGSERIAL PRIMARY KEY,
      provider_id VARCHAR(40) NOT NULL DEFAULT '1global',
      event_id VARCHAR(150) NOT NULL,
      event_type VARCHAR(150) NOT NULL,
      lifecycle_stage VARCHAR(100) NOT NULL,
      event_created_at TIMESTAMPTZ NOT NULL,
      payload JSONB NOT NULL,
      received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (provider_id, event_id)
    )
  `);

  const webhook = createOneGlobalWebhookHandler({
    signingSecret: process.env.ONEGLOBAL_WEBHOOK_SECRET,

    persistEvent: async record => {
      const result = await pool.query(
        `
          INSERT INTO oneglobal_webhook_events (
            provider_id,
            event_id,
            event_type,
            lifecycle_stage,
            event_created_at,
            payload,
            received_at
          )
          VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
          ON CONFLICT (provider_id, event_id)
          DO NOTHING
          RETURNING event_id
        `,
        [
          record.providerId,
          record.eventId,
          record.eventType,
          record.lifecycleStage,
          record.eventCreatedAt,
          JSON.stringify(record.event),
          record.receivedAt
        ]
      );

      return {
        duplicate: result.rowCount === 0
      };
    }
  });

  app.post("/api/webhooks/1global", async (req, res) => {
    try {
      const result = await webhook.handleWebhook({
        rawBody: req.rawBody,
        headers: req.headers
      });

      return res
        .status(result.statusCode)
        .json(result.body);
    } catch (error) {
      console.error("1GLOBAL webhook route error:", error.message);

      return res.status(500).json({
        success: false,
        error: "webhook_processing_failed"
      });
    }
  });

  return {
    success: true,
    endpoint: "/api/webhooks/1global",
    storage: "postgresql",
    idempotency: true
  };
}

module.exports = {
  installOneGlobalWebhook
};
        
