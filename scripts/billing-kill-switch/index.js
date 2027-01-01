const functions = require("@google-cloud/functions-framework");

// Set by setup.sh; Cloud Functions gen2 does not provide it.
const PROJECT = process.env.GOOGLE_CLOUD_PROJECT;
const BILLING_URL = `https://cloudbilling.googleapis.com/v1/projects/${PROJECT}/billingInfo`;
const TOKEN_URL =
  "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token";

function shouldDisable(payload) {
  const { costAmount, budgetAmount } = payload || {};
  return Number.isFinite(costAmount) && Number.isFinite(budgetAmount) && costAmount > budgetAmount;
}

async function accessToken() {
  const res = await fetch(TOKEN_URL, { headers: { "Metadata-Flavor": "Google" } });
  if (!res.ok) throw new Error(`Metadata token request failed: ${res.status}`);
  return (await res.json()).access_token;
}

functions.cloudEvent("stopBilling", async (cloudEvent) => {
  if (!PROJECT) throw new Error("GOOGLE_CLOUD_PROJECT is not set");
  const payload = JSON.parse(Buffer.from(cloudEvent.data.message.data, "base64").toString("utf8"));

  if (!shouldDisable(payload)) {
    console.log(
      `Under budget: ${payload.budgetDisplayName} spent ${payload.costAmount} of ${payload.budgetAmount} since ${payload.costIntervalStart}`,
    );
    return;
  }

  const auth = { Authorization: `Bearer ${await accessToken()}` };
  // The read only saves a second PUT, so a failed one must not keep billing on.
  const info = await fetch(BILLING_URL, { headers: auth }).catch((error) => error);
  if (!info.ok) console.warn(`Reading billingInfo failed: ${info.status ?? info}`);
  if (info.ok && !(await info.json()).billingEnabled) {
    console.log(`Billing already disabled on ${PROJECT}`);
    return;
  }

  const res = await fetch(BILLING_URL, {
    method: "PUT",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ billingAccountName: "" }),
  });
  if (!res.ok) throw new Error(`Detaching billing failed: ${res.status} ${await res.text()}`);

  console.log(
    `Billing disabled on ${PROJECT}: ${payload.budgetDisplayName} spent ${payload.costAmount} of ${payload.budgetAmount}`,
  );
});

module.exports.shouldDisable = shouldDisable;
