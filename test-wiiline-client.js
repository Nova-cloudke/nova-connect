
const assert = require("node:assert/strict");
const wiiline = require("./wiiline-client");

console.log("Testing Wiiline client and plan catalogue...");

const envNames = [
  "WIILINE_API_BASE_URL",
  "WIILINE_API_KEY"
];

const originalEnv = Object.fromEntries(
  envNames.map(name => [name, process.env[name]])
);

const originalFetch = global.fetch;

function setEnv(values) {
  for (const name of envNames) {
    if (Object.prototype.hasOwnProperty.call(values, name)) {
      process.env[name] = values[name];
    } else {
      delete process.env[name];
    }
  }
}

async function runTests() {
  // Readiness checks
  setEnv({});

  let readiness = wiiline.getReadiness();
  assert.equal(readiness.status, "missing_credentials");

  setEnv({
    WIILINE_API_BASE_URL: "not-a-url"
  });

  readiness = wiiline.getReadiness();
  assert.equal(readiness.status, "invalid_base_url");

  setEnv({
    WIILINE_API_BASE_URL: "https://wiiesim.me"
  });

  readiness = wiiline.getReadiness();
  assert.equal(readiness.status, "missing_credentials");

  setEnv({
    WIILINE_API_BASE_URL: "https://wiiesim.me",
    WIILINE_API_KEY: "placeholder-test-key"
  });

  readiness = wiiline.getReadiness();

  assert.equal(readiness.status, "configuration_ready");
  assert.equal(readiness.authenticationVerified, false);
  assert.equal(readiness.connectionVerified, false);
  assert.equal(readiness.liveAccessVerified, false);

  // Mock fetch: no real provider requests.
  const requests = [];

  global.fetch = async (url, options) => {
    requests.push({
      url: new URL(url),
      options
    });

    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({
          success: true,
          data: []
        });
      }
    };
  };

  // 1. Default plan catalogue request
  const plans = await wiiline.listPlans();

  assert.equal(plans.success, true);
  assert.equal(requests.length, 1);

  let call = requests[0];

  assert.equal(
    call.url.origin,
    "https://wiiesim.me"
  );

  assert.equal(
    call.url.pathname,
    "/api/plans"
  );

  assert.equal(
    call.url.searchParams.get("plan_type"),
    "country"
  );

  assert.equal(call.options.method, "GET");

  assert.equal(
    call.options.headers.Authorization,
    "Bearer placeholder-test-key"
  );

  // 2. Filtered plan catalogue request
  await wiiline.listPlans({
    planType: "region",
    filter: "Kenya",
    planId: "plan-123"
  });

  call = requests[1];

  assert.equal(
    call.url.searchParams.get("plan_type"),
    "region"
  );

  assert.equal(
    call.url.searchParams.get("filter"),
    "Kenya"
  );

  assert.equal(
    call.url.searchParams.get("plan_id"),
    "plan-123"
  );

  // 3. Retrieve a specific plan
  await wiiline.getPlan("plan-123");

  call = requests[2];

  assert.equal(
    call.url.pathname,
    "/api/plans/plan-123"
  );

  assert.equal(call.options.method, "GET");

  // 4. Validate missing plan ID
  assert.throws(
    () => wiiline.getPlan(""),
    /Plan ID is required/
  );

  // 5. No live access is claimed
  readiness = wiiline.getReadiness();

  assert.equal(readiness.authenticationVerified, false);
  assert.equal(readiness.connectionVerified, false);
  assert.equal(readiness.liveAccessVerified, false);

  console.log("Wiiline plan catalogue tests passed.");
}

runTests()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    global.fetch = originalFetch;

    for (const name of envNames) {
      if (originalEnv[name] === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = originalEnv[name];
      }
    }
  });
    
