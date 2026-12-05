
/**
 * NOVA CONNECT — WIILINE API CLIENT
 * Server-side integration scaffold.
 * No undocumented endpoints or authentication formats assumed.
 */

function inspectConfig() {
  const baseUrl = process.env.WIILINE_API_BASE_URL || "";
  const authHeader = process.env.WIILINE_AUTH_HEADER || "";
  const authValue = process.env.WIILINE_AUTH_VALUE || "";

  let parsedUrl = null;
  let baseUrlError = null;

  if (baseUrl) {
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
  }

  const authPairValid = Boolean(authHeader) === Boolean(authValue);
  const authHeaderValid =
    !authHeader || /^[A-Za-z0-9!#$%&'*+.^_|~-]+$/.test(authHeader);

  return {
    parsedUrl,
    authHeader,
    authValue,
    baseUrlConfigured: Boolean(baseUrl),
    baseUrlValid: Boolean(parsedUrl && !baseUrlError),
    baseUrlError,
    authPairValid,
    authHeaderValid,
    credentialsConfigured: Boolean(
      authHeader && authValue && authPairValid && authHeaderValid
    )
  };
}

function getConfig() {
  const config = inspectConfig();

  if (!config.baseUrlConfigured) {
    throw new Error("WIILINE_API_BASE_URL is not configured");
  }

  if (!config.baseUrlValid) {
    throw new Error("Invalid Wiiline API base URL: " + config.baseUrlError);
  }

  if (!config.authPairValid || !config.authHeaderValid) {
    throw new Error("Wiiline authentication configuration is invalid");
  }

  return {
    baseUrl: config.parsedUrl.toString().replace(/\/$/, ""),
    authHeader: config.authHeader,
    authValue: config.authValue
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
  const config = inspectConfig();
  let status = "missing_configuration";

  if (config.baseUrlConfigured && !config.baseUrlValid) {
    status = "invalid_base_url";
  } else if (
    config.baseUrlValid &&
    (!config.authPairValid || !config.authHeaderValid)
  ) {
    status = "invalid_auth_configuration";
  } else if (config.baseUrlValid && config.credentialsConfigured) {
    status = "configuration_ready";
  }

  return {
  providerId: "b2b-wiiline",
  configured: config.credentialsConfigured,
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
  getReadiness
};
    
