
const assert = require("node:assert/strict");
const wiiline = require("./wiiline-client");

console.log("Testing Wiiline readiness checks...");

const names = [
  "WIILINE_API_BASE_URL",
  "WIILINE_API_KEY"
];

const original = Object.fromEntries(
  names.map(name => [name, process.env[name]])
);

function setEnv(values) {
  for (const name of names) {
    if (Object.prototype.hasOwnProperty.call(values, name)) {
      process.env[name] = values[name];
    } else {
      delete process.env[name];
    }
  }
}

try {
  // 1. Missing API key
  setEnv({});

  let result = wiiline.getReadiness();

  assert.equal(result.status, "missing_credentials");
  assert.equal(result.credentialsConfigured, false);

  // 2. Invalid URL
  setEnv({
    WIILINE_API_BASE_URL: "not-a-url"
  });

  result = wiiline.getReadiness();
  assert.equal(result.status, "invalid_base_url");

  // 3. HTTP URL rejected
  setEnv({
    WIILINE_API_BASE_URL: "http://wiiesim.me"
  });

  result = wiiline.getReadiness();
  assert.equal(result.status, "invalid_base_url");

  // 4. Valid HTTPS URL but missing key
  setEnv({
    WIILINE_API_BASE_URL: "https://wiiesim.me"
  });

  result = wiiline.getReadiness();
  assert.equal(result.status, "missing_credentials");

  // 5. Configured key
  setEnv({
    WIILINE_API_BASE_URL: "https://wiiesim.me",
    WIILINE_API_KEY: "placeholder-test-key"
  });

  result = wiiline.getReadiness();

  assert.equal(result.status, "configuration_ready");
  assert.equal(result.credentialsConfigured, true);

  // Configuration does not prove live integration.
  assert.equal(result.authenticationVerified, false);
  assert.equal(result.connectionVerified, false);
  assert.equal(result.liveAccessVerified, false);

  console.log("Wiiline readiness tests passed.");
} finally {
  for (const name of names) {
    if (original[name] === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = original[name];
    }
  }
}
