
const assert = require("node:assert/strict");
const wiiline = require("./wiiline-client");

console.log("Testing Wiiline API client...");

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
  // 1. Readiness checks
  setEnv({});

  assert.equal(
    wiiline.getReadiness().status,
    "missing_credentials"
  );

  setEnv({
    WIILINE_API_BASE_URL: "not-a-url"
  });

  assert.equal(
    wiiline.getReadiness().status,
    "invalid_base_url"
  );

  setEnv({
    WIILINE_API_BASE_URL: "https://wiiesim.me"
  });

  assert.equal(
    wiiline.getReadiness().status,
    "missing_credentials"
  );

  setEnv({
    WIILINE_API_BASE_URL: "https://wiiesim.me",
    WIILINE_API_KEY: "placeholder-test-key"
  });

  let readiness = wiiline.getReadiness();

  assert.equal(readiness.status, "configuration_ready");
  assert.equal(readiness.authenticationVerified, false);
  assert.equal(readiness.connectionVerified, false);
  assert.equal(readiness.liveAccessVerified, false);

  // 2. Mock all provider requests.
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
          data: { test: true }
        });
      }
    };
  };

  // 3. List plans
  await wiiline.listPlans();

  let call = requests[0];

  assert.equal(call.url.pathname, "/api/plans");
  assert.equal(
    call.url.searchParams.get("plan_type"),
    "country"
  );
  assert.equal(call.options.method, "GET");

  assert.equal(
    call.options.headers.Authorization,
    "Bearer placeholder-test-key"
  );

  // 4. Filter plans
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

  // 5. Retrieve one plan
  await wiiline.getPlan("plan-123");

  call = requests[2];

  assert.equal(
    call.url.pathname,
    "/api/plans/plan-123"
  );

  // 6. Issue one eSIM
  await wiiline.issueEsim({
    planId: "plan-123",
    count: 1,
    idempotencyKey: "nova-test-order-001"
  });

  call = requests[3];

  assert.equal(call.url.pathname, "/api/esim/issue");
  assert.equal(call.options.method, "POST");

  assert.deepEqual(
    JSON.parse(call.options.body),
    {
      plan_id: "plan-123",
      count: 1
    }
  );

  assert.equal(
    call.options.headers["Idempotency-Key"],
    "nova-test-order-001"
  );

  // 7. Retrieve eSIM information
  await wiiline.getEsimInfo("TEST-ICCID-123");

  call = requests[4];

  assert.equal(call.url.pathname, "/api/esim/info");
  assert.equal(
    call.url.searchParams.get("iccid"),
    "TEST-ICCID-123"
  );

  // 8. Check top-up eligibility
  await wiiline.checkTopup("TEST-ICCID-123");

  call = requests[5];

  assert.equal(
    call.url.pathname,
    "/api/esim/topup-check"
  );

  assert.equal(
    call.url.searchParams.get("iccid"),
    "TEST-ICCID-123"
  );

  // 9. Renew an eSIM
  await wiiline.renewEsim({
    iccid: "TEST-ICCID-123",
    planId: "plan-456"
  });

  call = requests[6];

  assert.equal(call.url.pathname, "/api/esim/renew");
  assert.equal(call.options.method, "POST");

  assert.deepEqual(
    JSON.parse(call.options.body),
    {
      iccid: "TEST-ICCID-123",
      plan_id: "plan-456"
    }
  );

  // 10. Retrieve order status
  await wiiline.getOrder("order-uuid-123");

  call = requests[7];

  assert.equal(
    call.url.pathname,
    "/api/esim/order/order-uuid-123"
  );

  // 11. Input validation
  assert.throws(
    () => wiiline.getPlan(""),
    /Plan ID is required/
  );

  assert.throws(
    () => wiiline.issueEsim({ planId: "" }),
    /Plan ID is required/
  );

  assert.throws(
    () => wiiline.issueEsim({
      planId: "plan-123",
      count: 11
    }),
    /between 1 and 10/
  );

  assert.throws(
    () => wiiline.getEsimInfo(""),
    /ICCID is required/
  );

  assert.throws(
    () => wiiline.checkTopup(""),
    /ICCID is required/
  );

  assert.throws(
    () => wiiline.renewEsim({}),
    /ICCID is required/
  );

  assert.throws(
    () => wiiline.getOrder(""),
    /Order UUID is required/
  );

  // 12. No false live-connectivity claims
  readiness = wiiline.getReadiness();

  assert.equal(readiness.authenticationVerified, false);
  assert.equal(readiness.connectionVerified, false);
  assert.equal(readiness.liveAccessVerified, false);

  console.log("Wiiline API client tests passed.");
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
    
