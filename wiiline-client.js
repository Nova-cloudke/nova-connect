
/**
 * NOVA CONNECT — WIILINE API CLIENT
 * Secure server-side integration scaffold.
 * No unverified endpoints or authentication formats assumed.
 */

function getConfig() {
  const baseUrl = process.env.WIILINE_API_BASE_URL;
  const authHeader = process.env.WIILINE_AUTH_HEADER;
  const authValue = process.env.WIILINE_AUTH_VALUE;

  if (!baseUrl) {
    throw new Error("WIILINE_API_BASE_URL is not configured");
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(baseUrl);
  } catch {
    throw new Error("Invalid Wiiline API base URL");
  }

  if (parsedUrl.protocol !== "https:") {
    throw new Error("Wiiline API must use HTTPS");
  }

  if ((authHeader && !authValue) || (!authHeader && authValue)) {
    throw new Error("Configure both authentication variables");
  }

  return {
    baseUrl: parsedUrl.toString().replace(/\/$/, ""),
    authHeader,
    authValue
  };
}

async function request(path, options = {}) {
  if (typeof path !== "string" || !path.trim()) {
    throw new Error("Documented API path is required");
  }

  if (/^https?:\/\//i.test(path)) {
    throw new Error("Pass an API path, not a full URL");
  }

  const config = getConfig();
  const url = new URL(path.replace(/^\/+/, ""), config.baseUrl + "/");

  if (url.origin !== new URL(config.baseUrl).origin) {
    throw new Error("Invalid API host");
  }

  const headers = {
    Accept: "application/json",
    ...(options.headers || {})
  };

  if (config.authHeader) {
    headers[config.authHeader] = config.authValue;
  }

  const fetchOptions = {
    method: String(options.method || "GET").toUpperCase(),
    headers,
    signal: AbortSignal.timeout(20000)
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    fetchOptions.body = JSON.stringify(options.body);
  }

  const response = await fetch(url, fetchOptions);
  const responseText = await response.text();

  let data = null;

  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { raw: responseText };
    }
  }

  if (!response.ok) {
    const error = new Error(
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

function getReadiness() {
  const configured =
    Boolean(process.env.WIILINE_API_BASE_URL) &&
    Boolean(process.env.WIILINE_AUTH_HEADER) &&
    Boolean(process.env.WIILINE_AUTH_VALUE);

  return {
    providerId: "b2b-wiiline",
    configured,
    mode: "integration_scaffold",
    liveAccessVerified: false
  };
}

module.exports = {
  request,
  getReadiness
};
