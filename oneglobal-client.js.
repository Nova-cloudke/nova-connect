
/**
 * NOVA CONNECT — WIILINE API CLIENT
 * Server-side only. Never expose the API key in the frontend.
 *
 * API documentation source: Wiiline official Flutter SDK.
 */

const DEFAULT_BASE_URL = "https://wiiesim.me";
const TIMEOUT_MS = 30000;

function inspectConfig() {
  const baseUrl =
    process.env.WIILINE_API_BASE_URL || DEFAULT_BASE_URL;

  const apiKey = process.env.WIILINE_API_KEY || "";

  let parsedUrl = null;
  let baseUrlError = null;

  try {
    parsedUrl = new URL(baseUrl);

    if (parsedUrl.protocol !== "https:") {
      baseUrlError = "https_required";
    } else if (parsedUrl.username || parsedUrl.password) {
      baseUrlError = "embedded_credentials_not_allowed";
    }
  } catch {
    baseUrlError = "invalid_url";
  }

  return {
    baseUrl,
    parsedUrl,
    baseUrlConfigured: Boolean(baseUrl),
    baseUrlValid: Boolean(parsedUrl && !baseUrlError),
    baseUrlError,
    credentialsConfigured: Boolean(apiKey)
  };
}

function getConfig() {
  const config = inspectConfig();
  const apiKey = process.env.WIILINE_API_KEY || "";

  if (!config.baseUrlValid) {
    throw new Error(
      "Invalid Wiiline API base URL: " + config.baseUrlError
    );
  }

  if (!apiKey) {
    throw new Error("WIILINE_API_KEY is not configured");
  }

  return {
    baseUrl: config.parsedUrl.toString().replace(/\/+$/, ""),
    apiKey
  };
}

async function request(path, options = {}) {
  if (typeof path !== "string" || !path.trim()) {
    throw new Error("Documented Wiiline API path is required");
  }

  if (/^https?:\/\//i.test(path)) {
    throw new Error("Pass an API path, not a full URL");
  }

  const config = getConfig();
  const url = new URL(
    path.replace(/^\/+/, ""),
    config.baseUrl + "/"
  );

  if (url.origin !== new URL(config.baseUrl).origin) {
    throw new Error("Invalid Wiiline API host");
  }

  const headers = {
    Accept: "application/json",
    Authorization: "Bearer " + config.apiKey,
    ...(options.headers || {})
  };

  const fetchOptions = {
    method: String(options.method || "GET").toUpperCase(),
    headers,
    signal: AbortSignal.timeout(TIMEOUT_MS)
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    fetchOptions.body = JSON.stringify(options.body);
  }

  let response;

  try {
    response = await fetch(url, fetchOptions);
  } catch (error) {
    const networkError = new Error(
      "Wiiline network request failed: " + error.message
    );

    networkError.code = "network_error";
    throw networkError;
  }

  const responseText = await response.text();
  let data = null;

  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { raw: responseText };
    }
  }

  if (!response.ok || !data || data.success === false) {
    const error = new Error(
      data?.message ||
      data?.error ||
      "Wiiline API request failed: HTTP " + response.status
    );

    error.status = response.status;
    error.response = data;
    throw error;
  }

  return {
    success: true,
    status: response.status,
    data
  };
}

// List plans available to the authenticated account.
function listPlans(options = {}) {
  const query = new URLSearchParams();

  query.set("plan_type", options.planType || "country");

  if (options.filter) query.set("filter", options.filter);
  if (options.planId) query.set("plan_id", options.planId);

  return request("/api/plans?" + query.toString());
}

// Retrieve a specific plan.
function getPlan(planId) {
  if (!planId) throw new Error("Plan ID is required");

  return request(
    "/api/plans/" + encodeURIComponent(planId)
  );
}

// Issue an eSIM using a plan from Wiiline's catalogue.
function issueEsim({
  planId,
  count = 1,
  iccid,
  idempotencyKey
} = {}) {
  if (!planId) throw new Error("Plan ID is required");

  if (!Number.isInteger(count) || count < 1 || count > 10) {
    throw new Error("eSIM count must be between 1 and 10");
  }

  if (iccid && count !== 1) {
    throw new Error("Existing eSIM top-up requires count 1");
  }

  const headers = {};

  if (idempotencyKey) {
    headers["Idempotency-Key"] = idempotencyKey;
  }

  return request("/api/esim/issue", {
    method: "POST",
    headers,
    body: {
      plan_id: planId,
      count,
      ...(iccid ? { iccid } : {})
    }
  });
}

// Retrieve eSIM status, dates and usage.
function getEsimInfo(iccid) {
  if (!iccid) throw new Error("ICCID is required");

  return request(
    "/api/esim/info?iccid=" + encodeURIComponent(iccid)
  );
}

// Retrieve available top-up options.
function checkTopup(iccid) {
  if (!iccid) throw new Error("ICCID is required");

  return request(
    "/api/esim/topup-check?iccid=" + encodeURIComponent(iccid)
  );
}

// Renew an existing eSIM.
function renewEsim({ iccid, planId } = {}) {
  if (!iccid) throw new Error("ICCID is required");
  if (!planId) throw new Error("Plan ID is required");

  return request("/api/esim/renew", {
    method: "POST",
    body: {
      iccid,
      plan_id: planId
    }
  });
}

// Retrieve a previous order.
function getOrder(orderUuid) {
  if (!orderUuid) throw new Error("Order UUID is required");

  return request(
    "/api/esim/order/" + encodeURIComponent(orderUuid)
  );
}

function getReadiness() {
  const config = inspectConfig();

  let status = "missing_credentials";

  if (!config.baseUrlValid) {
    status = "invalid_base_url";
  } else if (config.credentialsConfigured) {
    status = "configuration_ready";
  }

  return {
    providerId: "b2b-wiiline",
    mode: "integration_scaffold",
    status,
    baseUrlConfigured: config.baseUrlConfigured,
    baseUrlValid: config.baseUrlValid,
    credentialsConfigured: config.credentialsConfigured,
    authenticationVerified: false,
    connectionVerified: false,
    liveAccessVerified: false
  };
}

module.exports = {
  request,
  listPlans,
  getPlan,
  issueEsim,
  getEsimInfo,
  checkTopup,
  renewEsim,
  getOrder,
  getReadiness
};
                               
