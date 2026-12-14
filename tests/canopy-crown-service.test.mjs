import { test } from "node:test";
import assert from "node:assert/strict";
import { createService } from "../scripts/canopy-crown/service.mjs";
import {
  initialState,
  transition,
  BUILD,
} from "../scripts/canopy-crown/domain.mjs";
import { createHash } from "node:crypto";
const origin = "https://tree-token.xyz",
  wallet = "0x" + "a".repeat(64),
  cap = "c".repeat(64),
  hash = createHash("sha256").update(cap).digest("hex"),
  now = Date.parse("2026-12-07T18:00:00Z");
function setup(capabilities = { payments: true, scoring: true, awards: true }) {
  let state = initialState();
  state.entries.push({ wallet, disqualified: false });
  state = transition(
    state,
    "start",
    { build: BUILD.engine },
    { wallet, now, id: "run1", eligible: true, capabilityHash: hash, origin },
  ).state;
  const deps = {
    origins: [origin],
    clock: () => now + 1000,
    capabilities,
    store: {
      read: async () => state,
      commit: async (old, s) => {
        state = s;
      },
    },
    authenticate: async () => {
      throw Error("session expired");
    },
    isOrganizer: async () => false,
    validateRun: async () => ({ valid: false, reason: "no-trusted-validator" }),
  };
  return {
    service: createService(deps),
    get state() {
      return state;
    },
  };
}
function req(action, b, headers = {}) {
  return new Request(origin + "/api/canopy-crown?action=" + action, {
    method: b ? "POST" : "GET",
    headers: { origin, "Content-Type": "application/json", ...headers },
    ...(b ? { body: JSON.stringify(b) } : {}),
  });
}
test("run-bound capability records evidence after session expiry without authorizing a new run", async () => {
  const h = setup();
  const r = await h.service(
    req(
      "evidence",
      { runId: "run1", capability: cap, evidence: { score: 500 } },
      { Authorization: "Bearer expired" },
    ),
  );
  assert.equal(r.status, 200);
  assert.equal(h.state.runs[0].review, "pending");
  assert.equal(h.state.runs[0].validation.valid, false);
  assert.equal(
    (await h.service(req("start", { build: BUILD.engine }))).status,
    401,
  );
  const repeat = await h.service(
    req("evidence", {
      runId: "run1",
      capability: cap,
      evidence: { score: 500 },
    }),
  );
  assert.equal(repeat.status, 200);
  assert.equal(h.state.version, 2);
  assert.equal(
    (
      await h.service(
        req("evidence", {
          runId: "run1",
          capability: cap,
          evidence: { score: 999 },
        }),
      )
    ).status,
    409,
  );
});
test("reject forged capabilities, injected trust fields and foreign origins; public response hides secrets", async () => {
  const h = setup();
  assert.equal(
    (
      await h.service(
        req("evidence", {
          runId: "run1",
          capability: "f".repeat(64),
          evidence: {},
        }),
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await h.service(
        req("evidence", {
          runId: "run1",
          capability: cap,
          evidence: {},
          validation: { valid: true },
        }),
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await h.service(
        req("status", undefined, { origin: "https://evil.example" }),
      )
    ).status,
    403,
  );
  const publicData = await (await h.service(req("status"))).text();
  assert(!publicData.includes(wallet));
  assert(!publicData.includes(hash));
});
test("production capability gates cannot be opened by client payload", async () => {
  const h = setup({ payments: false, scoring: false, awards: false });
  assert.equal(
    (
      await h.service(
        req("evidence", {
          runId: "run1",
          capability: cap,
          evidence: { score: 42 },
        }),
      )
    ).status,
    409,
  );
  assert.equal(h.state.runs[0].status, "started");
});
