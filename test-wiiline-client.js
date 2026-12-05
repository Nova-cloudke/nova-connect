
const assert = require("node:assert/strict");
const wiiline = require("./wiiline-client");

console.log("Testing Wiiline readiness checks...");

const names = [
  "WIILINE_API_BASE_URL",
  "WIILINE_AUTH_HEADER",
  "WIILINE_AUTH_VALUE"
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
  setEnv({});
  let result = wiiline.getReadiness();

  assert.equal(result.status, "missing_configuration");

  setEnv({
    WIILINE_API_BASE_URL: "not-a-url"
  });

  result = wiiline.getReadiness();
  assert.equal(result.status, "invalid_base_url");

  setEnv({
    WIILINE_API_BASE_URL: "http://api.example.test"
  });

  result = wiiline.getReadiness();
  assert.equal(result.status, "invalid_base_url");

  setEnv({
    WIILINE_API_BASE_URL: "https://api.example.test",
    WIILINE_AUTH_HEADER: "Authorization"
  });

  result = wiiline.getReadiness();
  assert.equal(result.status, "invalid_auth_configuration");

  setEnv({
    WIILINE_API_BASE_URL: "https://api.example.test",
    WIILINE_AUTH_HEADER: "Authorization",
    WIILINE_AUTH_VALUE: "placeholder-test-value"
  });

  result = wiiline.getReadiness();

  assert.equal(result.status, "configuration_ready");
  assert.equal(result.credentialsConfigured, true);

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
  
