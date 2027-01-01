const test = require("node:test");
const assert = require("node:assert");
const { getFunction } = require("@google-cloud/functions-framework/testing");

process.env.GOOGLE_CLOUD_PROJECT = "demo-project";
const { shouldDisable } = require("./index");

test("over budget disables", () => {
  assert.equal(shouldDisable({ costAmount: 5.01, budgetAmount: 5 }), true);
});

test("equal to budget does not disable", () => {
  assert.equal(shouldDisable({ costAmount: 5, budgetAmount: 5 }), false);
});

test("under budget does not disable", () => {
  assert.equal(shouldDisable({ costAmount: 0.01, budgetAmount: 5 }), false);
});

test("missing fields do not disable", () => {
  assert.equal(shouldDisable({}), false);
  assert.equal(shouldDisable({ costAmount: 9 }), false);
  assert.equal(shouldDisable({ budgetAmount: 5 }), false);
  assert.equal(shouldDisable(undefined), false);
});

test("strings do not disable", () => {
  assert.equal(shouldDisable({ costAmount: "9", budgetAmount: "5" }), false);
  assert.equal(shouldDisable({ costAmount: 9, budgetAmount: "5" }), false);
});

const BILLING_URL = "https://cloudbilling.googleapis.com/v1/projects/demo-project/billingInfo";
const TOKEN_URL =
  "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token";
const OVER = { costAmount: 6, budgetAmount: 5 };
const TOKEN = { method: "GET", url: TOKEN_URL, body: undefined };
const READ = { method: "GET", url: BILLING_URL, body: undefined };
const DETACH = { method: "PUT", url: BILLING_URL, body: '{"billingAccountName":""}' };

/** Runs the function with a fake Google, and gives the requests it made. */
async function stopBilling(t, payload, { read, put = () => Response.json({}) } = {}) {
  const requests = [];
  const answers = [() => Response.json({ access_token: "t" }), read, put];
  t.mock.method(globalThis, "fetch", async (url, { method = "GET", body } = {}) => {
    requests.push({ method, url, body });
    return answers[requests.length - 1]();
  });
  const data = Buffer.from(JSON.stringify(payload)).toString("base64");
  await getFunction("stopBilling")({ data: { message: { data } } });
  return requests;
}

test("over budget detaches billing", async (t) => {
  const requests = await stopBilling(t, OVER, {
    read: () => Response.json({ billingEnabled: true }),
  });
  assert.deepEqual(requests, [TOKEN, READ, DETACH]);
});

test("a read that is refused or fails does not stop the detaching", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const reads = [
    () => new Response("", { status: 403 }),
    () => Promise.reject(new TypeError("fetch failed")),
  ];
  for (const read of reads) {
    const requests = await stopBilling(t, OVER, { read });
    assert.deepEqual(requests, [TOKEN, READ, DETACH]);
  }
  assert.equal(warn.mock.callCount(), 2);
});

test("billing that is already off is left alone", async (t) => {
  const requests = await stopBilling(t, OVER, {
    read: () => Response.json({ billingEnabled: false }),
  });
  assert.deepEqual(requests, [TOKEN, READ]);
});

test("under budget or without numbers nothing is asked", async (t) => {
  for (const payload of [{ costAmount: 4, budgetAmount: 5 }, {}]) {
    const requests = await stopBilling(t, payload);
    assert.deepEqual(requests, []);
  }
});

test("a refused detaching is an error", async (t) => {
  const run = stopBilling(t, OVER, {
    read: () => Response.json({ billingEnabled: true }),
    put: () => new Response("no", { status: 403 }),
  });
  await assert.rejects(run, /Detaching billing failed: 403/);
});
